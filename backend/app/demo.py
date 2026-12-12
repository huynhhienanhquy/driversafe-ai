from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from secrets import token_urlsafe

from sqlalchemy import select, text

from backend.app.core.database import SessionLocal, database_schema, initialize_schema, settings
from backend.app.core.security import get_password_hash
from backend.app.models import Admin, Agency, DrowsinessEvent, User


def prepare_demo() -> None:
    if database_schema != 'driversafe_demo' or not settings.email_outbox_path:
        raise SystemExit('Start demo.ps1 to select the demo schema and the local email outbox.')

    initialize_schema()
    accounts_path = Path(settings.storage_path).parent / 'accounts.json'
    with SessionLocal.begin() as db:
        db.execute(text("SELECT pg_advisory_xact_lock(hashtext('driversafe_demo_accounts'), 0)"))
        if not accounts_path.exists():
            accounts = {
                role: {'email': f'dacn2-{role}@example.com', 'password': f'Demo1!{token_urlsafe(20)}'}
                for role in ('driver', 'admin')
            }
            accounts_path.write_text(json.dumps(accounts, indent=2) + '\n', encoding='utf-8')
        accounts = json.loads(accounts_path.read_text(encoding='utf-8'))

        admin = db.scalar(select(Admin).where(Admin.username == 'dacn2_demo_admin'))
        if admin is None:
            db.add(Admin(
                username='dacn2_demo_admin',
                full_name='Quản trị viên demo',
                email=accounts['admin']['email'],
                password_hash=get_password_hash(accounts['admin']['password']),
                role='super_admin',
            ))

        driver = db.scalar(select(User).where(User.email == accounts['driver']['email']))
        if driver is None:
            driver = User(
                full_name='Tài xế demo',
                email=accounts['driver']['email'],
                password_hash=get_password_hash(accounts['driver']['password']),
                cccd='000000000001',
                phone='0000000001',
                emergency_contact_name='Liên hệ demo',
                emergency_contact_phone='0000000002',
                vehicle_info='Xe trình diễn',
            )
            db.add(driver)
            db.flush()
            now = datetime.now(timezone.utc)
            db.add_all([
                DrowsinessEvent(
                    user_id=driver.id, event_time=now - timedelta(minutes=20),
                    ear_value=0.24, mar_value=0.68, head_value=6.0,
                    drowsiness_level=1, alert_triggered=True,
                    meta_json='{"source":"demo","reason":"yawn"}',
                ),
                DrowsinessEvent(
                    user_id=driver.id, event_time=now - timedelta(minutes=5),
                    ear_value=0.15, mar_value=0.72, head_value=18.0,
                    drowsiness_level=3, alert_triggered=True,
                    meta_json='{"source":"demo","reason":"multi_signal"}',
                ),
            ])

        if db.scalar(select(Agency).where(Agency.region_code == 'DEMO')) is None:
            db.add(Agency(
                region_code='DEMO',
                region_name='Khu vực trình diễn',
                agency_name='Trung tâm tiếp nhận SOS demo',
                email='dacn2-sos@example.com',
                phone='0000000003',
                is_default=True,
            ))


if __name__ == '__main__':
    prepare_demo()
