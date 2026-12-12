from collections.abc import Mapping

from sqlalchemy.orm import Session

from backend.app.models.setting import Setting
from backend.app.schemas.setting import SettingUpdate


def _system_values(setting: Setting) -> dict[str, bool | int | float]:
    return {'version': setting.version, **{field: getattr(setting, field) for field in SettingUpdate.model_fields}}


def _apply_values(setting: Setting, values: Mapping[str, bool | int | float | None]) -> None:
    for field, value in values.items():
        setattr(setting, field, value)


class SettingsService:
    @staticmethod
    def get_system_settings(db: Session) -> Setting:
        settings = db.query(Setting).filter(Setting.scope == 'system').first()
        if settings is None:
            settings = Setting(scope='system')
            db.add(settings)
            db.commit()
            db.refresh(settings)
            return settings

        # Migrate the exact legacy defaults used before realtime webcam tracking.
        if (
            settings.eye_closed_frames_threshold == 12
            and settings.yawn_frames_threshold == 6
            and settings.head_nod_frames_threshold == 8
        ):
            settings.eye_closed_frames_threshold = 3
            settings.yawn_frames_threshold = 2
            settings.head_nod_frames_threshold = 3
            settings.version += 1
            db.commit()
            db.refresh(settings)
        return settings

    @staticmethod
    def get_or_create_user_settings(db: Session, user_id: int) -> Setting:
        setting = db.query(Setting).filter(Setting.user_id == user_id).first()
        system_settings = SettingsService.get_system_settings(db)
        if setting is not None and setting.version >= system_settings.version:
            return setting

        values = _system_values(system_settings)
        if setting is None:
            setting = Setting(user_id=user_id, scope='user', **values)
            db.add(setting)
        else:
            _apply_values(setting, values)
        db.commit()
        db.refresh(setting)
        return setting

    @staticmethod
    def update_settings(db: Session, setting: Setting, payload: SettingUpdate) -> Setting:
        _apply_values(setting, payload.model_dump(exclude_unset=True))
        setting.version += 1

        if setting.scope == 'system':
            values = _system_values(setting)
            user_settings = db.query(Setting).filter(Setting.scope == 'user').all()
            for user_setting in user_settings:
                _apply_values(user_setting, values)

        db.commit()
        db.refresh(setting)
        return setting
