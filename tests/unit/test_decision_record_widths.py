"""SQLite ignores VARCHAR lengths, so check here what Postgres would refuse."""

from astraea.praxis_decision import AstraeaDecision

from infrastructure.db.models.decision_record import DecisionRecord


def test_policy_version_fits_the_rule_version_column():
    width = DecisionRecord.__table__.c.rule_version.type.length
    policy_version = AstraeaDecision.policy_version
    assert len(policy_version) <= width
