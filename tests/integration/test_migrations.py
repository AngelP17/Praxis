"""The migrations must really run, on new and existing databases, more than once."""

import logging
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text

from infrastructure.db.base import Base
from infrastructure.db.session import _import_models

INI = Path(__file__).parents[2] / "infrastructure/db/migrations/alembic.ini"


@pytest.fixture
def engine(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'migrations.db'}")
    _import_models()
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


def upgrade(engine) -> str:
    config = Config(str(INI))
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    with engine.connect() as connection:
        return connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()


def test_upgrade_reaches_head_and_can_run_again(engine):
    head = ScriptDirectory.from_config(Config(str(INI))).get_current_head()
    assert upgrade(engine) == head
    assert upgrade(engine) == head


def test_upgrade_adds_missing_columns_and_keeps_rows(engine):
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE outbox_messages"))
        connection.execute(
            text("CREATE TABLE outbox_messages (id INTEGER PRIMARY KEY, topic VARCHAR(200), payload JSON, status VARCHAR(30))")
        )
        connection.execute(text("INSERT INTO outbox_messages (topic, status) VALUES ('old', 'pending')"))
    upgrade(engine)
    columns = {column["name"] for column in inspect(engine).get_columns("outbox_messages")}
    assert {"attempt_count", "idempotency_key", "last_error", "dead_lettered_at"} <= columns
    with engine.connect() as connection:
        assert connection.execute(text("SELECT topic, attempt_count FROM outbox_messages")).all() == [("old", 0)]


def test_upgrade_from_the_api_leaves_its_loggers_on(engine):
    logger = logging.getLogger("apps.api_gateway.test_migrations")
    upgrade(engine)
    assert not logger.disabled


def test_downgrade_keeps_tables_the_api_made(engine):
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO outbox_messages (topic, payload, status, attempt_count) VALUES ('old', '{}', 'pending', 0)"))
    tables = set(inspect(engine).get_table_names())
    head = upgrade(engine)
    config = Config(str(INI))
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.downgrade(config, "base")
    assert tables <= set(inspect(engine).get_table_names())
    assert upgrade(engine) == head
    with engine.connect() as connection:
        assert connection.execute(text("SELECT topic FROM outbox_messages")).all() == [("old",)]
