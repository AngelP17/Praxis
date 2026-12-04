"""Local checks for proof delivery validation; real routing is verified in strict FieldLab."""

import json
from unittest.mock import Mock

import pytest
from pipelines.fieldlab.floci_delivery_proof import prove_completion_delivery

RUN_ID = "fixture-run"
PACK_ID = "fixture-pack"
PROOF_HASH = "sha256:" + "a" * 64


@pytest.fixture
def bus():
    bus = Mock()
    bus.event_bus = "test-bus"
    bus.run_completed.return_value = {"event_id": "completion-1"}
    bus.client.sqs.create_queue.return_value = {"QueueUrl": "local-test-queue"}
    bus.client.sqs.get_queue_attributes.return_value = {
        "Attributes": {"QueueArn": "arn:aws:sqs:us-east-1:000000000000:proof"}
    }
    bus.client.events.put_rule.return_value = {"RuleArn": "test-rule-arn"}
    bus.client.events.put_targets.return_value = {"FailedEntryCount": 0}
    return bus


@pytest.mark.parametrize("matches", [True, False])
def test_proof_requires_matching_delivery_and_cleans_up(bus, matches):
    def receive(**_kwargs):
        marker = bus.run_completed.call_args.kwargs["delivery_proof_id"]
        return {
            "Messages": [
                {
                    "ReceiptHandle": "receipt",
                    "Body": json.dumps(
                        {
                            "id": "completion-1",
                            "source": "praxis.fieldlab",
                            "detail-type": "FieldLabRunCompleted",
                            "detail": {
                                "run_id": RUN_ID,
                                "pack_id": PACK_ID,
                                "proof_hash": PROOF_HASH if matches else "unrelated-proof",
                                "delivery_proof_id": marker,
                            },
                        }
                    ),
                }
            ]
        }

    bus.client.sqs.receive_message.side_effect = receive
    if matches:
        evidence = prove_completion_delivery(bus, RUN_ID, PACK_ID, PROOF_HASH)
        assert evidence["status"] == "delivered"
        assert evidence["event_id"] == "completion-1"
        bus.client.sqs.delete_message.assert_called_once_with(
            QueueUrl="local-test-queue", ReceiptHandle="receipt"
        )
    else:
        with pytest.raises(RuntimeError, match="did not match"):
            prove_completion_delivery(bus, RUN_ID, PACK_ID, PROOF_HASH)
        bus.client.sqs.delete_message.assert_not_called()

    assert bus.client.events.remove_targets.call_count == 1
    assert bus.client.events.delete_rule.call_count == 1
    bus.client.sqs.delete_queue.assert_called_once_with(QueueUrl="local-test-queue")


def test_publish_acknowledgement_is_not_delivery(bus):
    with pytest.raises(RuntimeError, match="Timed out"):
        prove_completion_delivery(bus, RUN_ID, PACK_ID, PROOF_HASH, timeout=0)
    bus.run_completed.assert_called_once()
    bus.client.sqs.delete_queue.assert_called_once_with(QueueUrl="local-test-queue")


def test_target_setup_failure_never_publishes(bus):
    bus.client.events.put_targets.return_value = {"FailedEntryCount": 1}
    with pytest.raises(RuntimeError, match="Could not attach"):
        prove_completion_delivery(bus, RUN_ID, PACK_ID, PROOF_HASH)
    bus.run_completed.assert_not_called()
    bus.client.sqs.delete_queue.assert_called_once_with(QueueUrl="local-test-queue")
