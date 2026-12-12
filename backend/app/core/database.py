from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.schema import CreateSchema

from backend.app.core.config import get_settings
from backend.app.core.security import get_password_hash

settings = get_settings()
database_url = make_url(settings.database_url)
is_sqlite = database_url.get_backend_name() == 'sqlite'
is_postgresql = database_url.get_backend_name() == 'postgresql'
database_schema = settings.database_schema if is_postgresql else ''

if is_postgresql and settings.database_password is not None:
    database_url = database_url.set(password=settings.database_password.get_secret_value())

engine = create_engine(
    database_url,
    connect_args={'check_same_thread': False} if is_sqlite else {},
    pool_pre_ping=is_postgresql,
    execution_options={'schema_translate_map': {None: database_schema}} if database_schema else {},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


class Base(DeclarativeBase):
    pass


def initialize_schema() -> None:
    with engine.begin() as connection:
        if database_schema:
            connection.execute(
                text('SELECT pg_advisory_xact_lock(hashtext(:schema), 0)'),
                {'schema': database_schema},
            )
            connection.execute(CreateSchema(database_schema, if_not_exists=True))
        Base.metadata.create_all(bind=connection)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def repair_sqlite_schema() -> None:
    if not is_sqlite:
        return

    with engine.begin() as connection:
        user_columns = {row[1] for row in connection.execute(text("PRAGMA table_info('users')"))}
        if 'session_version' not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1"))

        admin_columns = {row[1] for row in connection.execute(text("PRAGMA table_info('admins')"))}
        if 'session_version' not in admin_columns:
            connection.execute(text("ALTER TABLE admins ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1"))


def repair_demo_password_hashes() -> None:
    if not is_sqlite:
        return

    driver_hash = get_password_hash('Driver@123')
    admin_hash = get_password_hash('Admin@123')

    with engine.begin() as connection:
        connection.execute(
            text(
                """
                UPDATE users
                SET password_hash = :driver_hash
                WHERE email IN ('driver1@example.com', 'driver2@example.com')
                  AND password_hash = 'argon2-demo-hash'
                """
            ),
            {'driver_hash': driver_hash},
        )
        connection.execute(
            text(
                """
                UPDATE admins
                SET password_hash = :admin_hash
                WHERE email IN ('superadmin@driversafe.local', 'admin@driversafe.local')
                  AND password_hash = 'argon2-demo-hash'
                """
            ),
            {'admin_hash': admin_hash},
        )
