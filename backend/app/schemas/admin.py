from datetime import datetime

from pydantic import BaseModel, EmailStr


class AdminOut(BaseModel):
    id: int
    username: str
    full_name: str
    email: EmailStr
    role: str
    is_active: bool
    last_login_at: datetime | None = None

    model_config = {'from_attributes': True}
