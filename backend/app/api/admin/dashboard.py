from fastapi import APIRouter, Depends
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.deps import get_current_admin
from backend.app.models.admin import Admin
from backend.app.models.drowsiness_event import DrowsinessEvent
from backend.app.models.email_log import EmailLog
from backend.app.models.sos_event import SosEvent
from backend.app.models.system_log import SystemLog
from backend.app.models.user import User
from backend.app.schemas.dashboard import AdminDashboardSummary, ChartPoint

router = APIRouter()


@router.get('/summary', response_model=AdminDashboardSummary)
def summary(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    counts = db.execute(select(
        select(func.count(User.id)).scalar_subquery().label('users'),
        select(func.count(Admin.id)).scalar_subquery().label('admins'),
        select(func.count(DrowsinessEvent.id)).scalar_subquery().label('drowsiness'),
        select(func.count(SosEvent.id)).scalar_subquery().label('sos'),
        select(func.count(SystemLog.id))
        .where(SystemLog.log_level.in_(['ERROR', 'CRITICAL']))
        .scalar_subquery()
        .label('errors'),
        func.count(EmailLog.id).label('emails'),
        func.count(case((EmailLog.status == 'sent', 1))).label('sent'),
    )).one()
    return AdminDashboardSummary(
        total_users=counts.users,
        total_admins=counts.admins,
        total_drowsiness_events=counts.drowsiness,
        total_sos_events=counts.sos,
        email_success_rate=(counts.sent / counts.emails * 100.0) if counts.emails else 0.0,
        system_error_count=counts.errors,
    )


@router.get('/charts')
def charts(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    drowsiness_levels = db.query(DrowsinessEvent.drowsiness_level, func.count(DrowsinessEvent.id)).group_by(DrowsinessEvent.drowsiness_level).all()
    return {
        'drowsiness_levels': [ChartPoint(label=f'Level {level}', value=count).model_dump() for level, count in drowsiness_levels],
        'sos_status': [
            ChartPoint(label=status, value=count).model_dump()
            for status, count in db.query(SosEvent.status, func.count(SosEvent.id)).group_by(SosEvent.status).all()
        ],
    }
