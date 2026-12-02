from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from apps.api_gateway.deps import get_db
from apps.api_gateway.services.accuracy_service import AccuracyService
from apps.api_gateway.services.metrics_service import MetricsService
from infrastructure.logging.feedback_learner import FeedbackLearner

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter()


@router.get("/", include_in_schema=False)
@router.get("")
def get_metrics(db: Session = _GET_DB_DEPENDENCY):
    service = MetricsService(db)
    return service.get_queue_metrics()


@router.get("/accuracy")
def get_accuracy_metrics(
    db: Session = _GET_DB_DEPENDENCY,
    days: int = Query(default=7, ge=1, le=90),
):
    service = AccuracyService(db)
    return service.get_all_accuracy_metrics(days)


@router.get("/feedback/summary")
def get_feedback_summary(db: Session = _GET_DB_DEPENDENCY):
    learner = FeedbackLearner(db)
    return learner.get_pattern_summary()
