"""Production must not start on the secret key this repository publishes."""
import re
import secrets
from pathlib import Path

import pytest
from pydantic import ValidationError

from apps.api_gateway.config import Settings

ENV_EXAMPLE = Path(__file__).resolve().parents[2] / ".env.example"


def production_settings(secret_key: str) -> Settings:
    return Settings(
        _env_file=None,
        ENV="production",
        DEBUG=False,
        ALLOWED_ORIGINS="https://praxis.example.com",
        SECRET_KEY=secret_key,
    )


def test_refuses_the_secret_key_from_env_example():
    """Read from the file, so a reworded placeholder cannot slip past the check."""
    text = ENV_EXAMPLE.read_text(encoding="utf-8")
    placeholder = re.search(r"^SECRET_KEY=(.+)$", text, re.MULTILINE).group(1)
    with pytest.raises(ValidationError, match="SECRET_KEY must be overridden"):
        production_settings(placeholder)


def test_accepts_a_generated_secret_key():
    key = secrets.token_urlsafe(32)
    assert production_settings(key).SECRET_KEY == key
