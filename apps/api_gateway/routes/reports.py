import logging
from datetime import datetime
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from apps.api_gateway.deps import get_db
from apps.api_gateway.services.report_service import ReportService

logger = logging.getLogger(__name__)

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter()


@router.get("/excel")
def get_excel_report(
    report_type: str = Query("operational"),
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    incident_id: str | None = Query(None),
    db: Session = _GET_DB_DEPENDENCY,
):
    try:
        service = ReportService(db)
        wb = service.generate_workbook(report_type, date_from, date_to, incident_id)
        output = BytesIO()
        wb.save(output)
        output.seek(0)

        now = datetime.now()
        filename = now.strftime("praxis_report_%Y%m%d_%H%M%S.xlsx")

        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename={filename}",
                "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
                "Pragma": "no-cache",
                "Expires": "0",
            },
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as e:
        logger.exception("Failed to generate report")
        raise HTTPException(status_code=500, detail="Failed to generate report") from e
