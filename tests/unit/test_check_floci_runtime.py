"""The Floci connectivity check reports an unavailable endpoint clearly and exits non-zero."""

import http.server
import importlib.util
import socket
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
    assert "skipped" in out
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
