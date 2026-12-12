from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.deps import get_current_admin
from backend.app.models.admin import Admin
from backend.app.models.user import User
from backend.app.schemas.common import MessageResponse
from backend.app.schemas.user import AdminUserOut, AdminUserUpdate, UserOut
from backend.app.services.audit import AuditService
from backend.app.services.user_admin_sync import is_linked_admin, sync_admin_record
from backend.app.utils.mask import mask_cccd

router = APIRouter()


def _get_user(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail='Không tìm thấy người dùng')
    return user


def _admin_user_out(user: User) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        cccd_masked=mask_cccd(user.cccd),
        phone=user.phone,
        emergency_contact_name=user.emergency_contact_name,
        emergency_contact_phone=user.emergency_contact_phone,
        vehicle_info=user.vehicle_info,
        is_admin=user.is_admin,
        is_active=user.is_active,
        created_at=user.created_at,
    )


@router.get('', response_model=list[AdminUserOut])
def list_users(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [_admin_user_out(user) for user in users]


@router.get('/{user_id}', response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return _get_user(db, user_id)


@router.put('/{user_id}', response_model=AdminUserOut)
def update_user(user_id: int, payload: AdminUserUpdate, request: Request, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    user = _get_user(db, user_id)

    if payload.is_admin is True and not user.is_admin:
        existing = db.query(Admin).filter(Admin.email == user.email).first()
        if existing is not None and not is_linked_admin(existing, user):
            raise HTTPException(status_code=409, detail='Email này đã thuộc một tài khoản quản trị độc lập')

    old = {
        'full_name': user.full_name,
        'phone': user.phone,
        'emergency_contact_name': user.emergency_contact_name,
        'emergency_contact_phone': user.emergency_contact_phone,
        'vehicle_info': user.vehicle_info,
        'auto_send_enabled': user.auto_send_enabled,
        'is_admin': user.is_admin,
        'is_active': user.is_active,
    }

    changes = payload.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(user, field, value)

    sync_admin_record(db, user)
    db.commit()
    db.refresh(user)
    AuditService.log(
        db,
        admin.id,
        'update',
        'user',
        str(user.id),
        new_value=changes,
        old_value=old,
        ip_address=request.client.host if request.client else None,
    )
    return _admin_user_out(user)


@router.patch('/{user_id}/status', response_model=MessageResponse)
def update_status(user_id: int, is_active: bool, request: Request, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    user = _get_user(db, user_id)
    old = {'is_active': user.is_active}
    user.is_active = is_active
    sync_admin_record(db, user)
    db.commit()
    AuditService.log(db, admin.id, 'update_status', 'user', str(user.id), new_value={'is_active': user.is_active}, old_value=old, ip_address=request.client.host if request.client else None)
    return MessageResponse(message='Đã cập nhật trạng thái người dùng')
