"""The Floci connectivity check reports an unavailable endpoint clearly and exits non-zero."""

import http.server
import json
import os
import shutil
import importlib.util
import socket
import subprocess
import sys
import threading
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "check_floci_runtime.py"


def _load():
    spec = importlib.util.spec_from_file_location("check_floci_runtime", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _closed_port_url() -> str:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    return f"http://127.0.0.1:{port}"  # nothing listens here once the socket is closed


def test_unavailable_endpoint_fails_fast(capsys):
    mod = _load()
    assert mod.check_health(_closed_port_url()) is False
    code = mod.main(["--endpoint", _closed_port_url()])
    out = capsys.readouterr().out
    assert code == 1
    assert "[FAIL] Floci health endpoint" in out
    assert "not reachable" in out
    assert "[SKIP] S3, SQS, DynamoDB" in out
    assert "[FAIL] S3" not in out
    assert "make praxis-fieldlab-up" in out


def test_endpoint_comes_from_environment(monkeypatch, capsys):
    url = _closed_port_url()
    monkeypatch.setenv("FLOCI_URL", url)
    mod = _load()
    assert mod.FLOCI_URL == url
    assert mod.main([]) == 1
    assert url in capsys.readouterr().out


def test_health_endpoint_returning_200_is_healthy():
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200 if self.path == "/_floci/health" else 404)
            self.end_headers()

        def log_message(self, *args):
            pass

    server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        assert _load().check_health(f"http://127.0.0.1:{server.server_port}") is True
    finally:
        server.shutdown()
        server.server_close()


def test_empty_environment_uses_default(monkeypatch):
    monkeypatch.setenv("FLOCI_URL", "  ")
    mod = _load()
    assert mod.FLOCI_URL == mod.DEFAULT_FLOCI_URL


def test_cli_endpoint_overrides_environment(monkeypatch):
    monkeypatch.setenv("FLOCI_URL", "http://env.invalid")
    mod = _load()
    calls = []

    def check(url):
        calls.append(url)
        return True, "ok"

    monkeypatch.setattr(mod, "check_health", lambda url: calls.append(url) or True)
    for name in ("check_s3", "check_sqs", "check_dynamodb"):
        monkeypatch.setattr(mod, name, check)
    assert mod.main(["--endpoint", "http://cli.invalid"]) == 0
    assert calls == ["http://cli.invalid"] * 4


def test_sdk_probes_use_timeouts_without_retries(monkeypatch):
    import boto3

    mod = _load()
    calls = []

    class Client:
        def __getattr__(self, operation):
            return lambda: calls.append(operation)

    def client(service, **kwargs):
        config = kwargs["config"]
        assert kwargs["endpoint_url"] == "http://example.invalid"
        assert config.connect_timeout == config.read_timeout == mod.PROBE_TIMEOUT_SECONDS
        assert config.retries == {"total_max_attempts": 1}
        calls.append(service)
        return Client()

    monkeypatch.setattr(boto3, "client", client)
    for check in (mod.check_s3, mod.check_sqs, mod.check_dynamodb):
        assert check("http://example.invalid") == (True, "ok")
    assert calls == ["s3", "list_buckets", "sqs", "list_queues", "dynamodb", "list_tables"]


def test_make_proof_reports_failed_preflight_without_running_later_stages(tmp_path):
    root = SCRIPT.parents[1]
    scripts = tmp_path / "scripts"
    scripts.mkdir()
    shutil.copy(root / "Makefile", tmp_path)
    shutil.copy(root / "scripts" / "fieldlab_proof.sh", scripts)
    shutil.copy(SCRIPT, scripts)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{sock.getsockname()[1]}"
        result = subprocess.run(
            ["make", "proof"],
            cwd=tmp_path,
            env={**os.environ, "PYTHON": sys.executable, "FLOCI_URL": url},
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )

    assert result.returncode != 0
    assert url in result.stdout
    assert "[SKIP]" in result.stdout
    assert "can't open file" not in result.stderr
    verdict = json.loads((tmp_path / "artifacts/latest/fieldlab-verdict.json").read_text())
    assert verdict["verdict"] == "FAIL"
    assert verdict["stage"] == "preflight"
    assert verdict["exit_code"] == 1
