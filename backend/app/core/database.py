from collections.abc import Iterator

from sqlalchemy import bindparam, create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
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


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db


def repair_sqlite_schema() -> None:
    if not is_sqlite:
        return

    with engine.begin() as connection:
        for table in ('users', 'admins'):
            columns = {row[1] for row in connection.execute(text(f'PRAGMA table_info({table})'))}
            if 'session_version' not in columns:
                connection.execute(text(f'ALTER TABLE {table} ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1'))


def repair_demo_password_hashes() -> None:
    if not is_sqlite:
        return

    demo_accounts = (
        ('users', ('driver1@example.com', 'driver2@example.com'), 'Driver@123'),
        ('admins', ('superadmin@driversafe.local', 'admin@driversafe.local'), 'Admin@123'),
    )
    with engine.begin() as connection:
        for table, emails, password in demo_accounts:
            condition = "WHERE email IN :emails AND password_hash = 'argon2-demo-hash'"
            email_list = bindparam('emails', expanding=True)
            exists = text(f'SELECT 1 FROM {table} {condition} LIMIT 1').bindparams(email_list)
            if connection.scalar(exists, {'emails': emails}):
                repair = text(f'UPDATE {table} SET password_hash = :password_hash {condition}').bindparams(email_list)
                connection.execute(repair, {'emails': emails, 'password_hash': get_password_hash(password)})
