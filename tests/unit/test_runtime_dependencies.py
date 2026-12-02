"""Regression tests for production driver resolution and signed JWT decoding."""
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from sqlalchemy import create_engine


def test_postgres_url_resolves_installed_driver():
    # Constructing an engine imports the DBAPI without opening a socket.
    engine = create_engine("postgresql://demo:demo@localhost:5432/demo")
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.dbapi is not None
    finally:
        engine.dispose()


@pytest.mark.parametrize("algorithm", ["HS256"])
def test_signed_token_expiry_and_signature(algorithm):
    secret = "test-only-key-long-enough-for-hmac-signature"
    payload = {"sub": "operator", "exp": datetime.now(UTC) + timedelta(minutes=1)}
    token = jwt.encode(payload, secret, algorithm=algorithm)
    assert jwt.decode(token, secret, algorithms=[algorithm])["sub"] == "operator"
    with pytest.raises(jwt.InvalidTokenError):
        jwt.decode(token, secret + "-wrong", algorithms=[algorithm])
    payload["exp"] = datetime.now(UTC) - timedelta(minutes=1)
    expired = jwt.encode(payload, secret, algorithm=algorithm)
    with pytest.raises(jwt.ExpiredSignatureError):
        jwt.decode(expired, secret, algorithms=[algorithm])
