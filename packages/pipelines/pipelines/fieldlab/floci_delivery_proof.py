"""Verify downstream delivery of a strict FieldLab completion in local Floci."""

import json
import time
import uuid
from contextlib import ExitStack

from .floci_workflow_bus import FlociWorkflowBus

SOURCE = "praxis.fieldlab"
DETAIL_TYPE = "FieldLabRunCompleted"
TARGET_ID = "fieldlab-proof-queue"


def prove_completion_delivery(
    bus: FlociWorkflowBus,
    run_id: str,
    pack_id: str,
    proof_hash: str,
    *,
    timeout: float = 15,
) -> dict[str, str]:
    """Observe a matching EventBridge envelope on a new, run-isolated SQS queue."""
    client = bus.client
    nonce = uuid.uuid4().hex
    name = f"praxis-completion-{nonce}"
    event_bus = bus.event_bus

    with ExitStack() as cleanup:
        queue_url = client.sqs.create_queue(QueueName=name)["QueueUrl"]
        cleanup.callback(client.sqs.delete_queue, QueueUrl=queue_url)
        queue_arn = client.sqs.get_queue_attributes(
            QueueUrl=queue_url, AttributeNames=["QueueArn"]
        )["Attributes"]["QueueArn"]
        detail = {
            "run_id": run_id,
            "pack_id": pack_id,
            "proof_hash": proof_hash,
            "delivery_proof_id": nonce,
        }
        rule_arn = client.events.put_rule(
            Name=name,
            EventBusName=event_bus,
            EventPattern=json.dumps(
                {
                    "source": [SOURCE],
                    "detail-type": [DETAIL_TYPE],
                    "detail": {"delivery_proof_id": [nonce]},
                }
            ),
        )["RuleArn"]
        cleanup.callback(client.events.delete_rule, Name=name, EventBusName=event_bus)
        client.sqs.set_queue_attributes(
            QueueUrl=queue_url,
            Attributes={
                "Policy": json.dumps(
                    {
                        "Version": "2012-10-17",
                        "Statement": [
                            {
                                "Effect": "Allow",
                                "Principal": {"Service": "events.amazonaws.com"},
                                "Action": "sqs:SendMessage",
                                "Resource": queue_arn,
                                "Condition": {"ArnEquals": {"aws:SourceArn": rule_arn}},
                            }
                        ],
                    }
                )
            },
        )
        cleanup.callback(
            client.events.remove_targets, Rule=name, EventBusName=event_bus, Ids=[TARGET_ID]
        )
        attached = client.events.put_targets(
            Rule=name, EventBusName=event_bus, Targets=[{"Id": TARGET_ID, "Arn": queue_arn}]
        )
        if attached.get("FailedEntryCount") != 0:
            raise RuntimeError(f"Could not attach the FieldLab delivery target: {attached}")

        published = bus.run_completed(run_id, pack_id, proof_hash, delivery_proof_id=nonce)
        event_id = published["event_id"]
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            response = client.sqs.receive_message(
                QueueUrl=queue_url,
                MaxNumberOfMessages=1,
                WaitTimeSeconds=1,
            )
            for message in response.get("Messages", []):
                event = json.loads(message["Body"])
                observed_detail = event.get("detail")
                if (
                    event.get("id") != event_id
                    or event.get("source") != SOURCE
                    or event.get("detail-type") != DETAIL_TYPE
                    or not isinstance(observed_detail, dict)
                    or any(observed_detail.get(key) != value for key, value in detail.items())
                ):
                    raise RuntimeError("Downstream FieldLab completion evidence did not match")
                client.sqs.delete_message(
                    QueueUrl=queue_url, ReceiptHandle=message["ReceiptHandle"]
                )
                return {
                    "status": "delivered",
                    "source": SOURCE,
                    "detail_type": DETAIL_TYPE,
                    "event_id": event_id,
                    "target": "isolated_sqs",
                }
        raise RuntimeError("Timed out waiting for EventBridge completion on downstream SQS")
