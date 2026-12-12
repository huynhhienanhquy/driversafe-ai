from __future__ import annotations

import importlib
import sys
import types
from typing import Any

from ai_engine.matplotlib_stub import PYPLOT_FUNCTIONS, noop


def _install_matplotlib_stub() -> None:
    matplotlib_module = types.ModuleType('matplotlib')
    matplotlib_module.__file__ = __file__
    matplotlib_module.__package__ = 'matplotlib'
    matplotlib_module.__path__ = []
    matplotlib_module.__version__ = '0.0-stub'
    matplotlib_module.use = noop

    pyplot_module = types.ModuleType('matplotlib.pyplot')
    pyplot_module.__package__ = 'matplotlib'
    pyplot_module.__dict__.update(PYPLOT_FUNCTIONS)

    matplotlib_module.pyplot = pyplot_module

    sys.modules['matplotlib'] = matplotlib_module
    sys.modules['matplotlib.pyplot'] = pyplot_module


def _clear_modules(prefixes: tuple[str, ...]) -> None:
    for module_name in list(sys.modules):
        if any(module_name == prefix or module_name.startswith(prefix + '.') for prefix in prefixes):
            sys.modules.pop(module_name, None)


def _looks_like_blocked_matplotlib_import(exc: BaseException) -> bool:
    message = str(exc).lower()
    return (
        '_c_internal_utils' in message
        or 'application control policy' in message
        or ('matplotlib' in message and 'dll load failed' in message)
    )


def load_mediapipe() -> tuple[Any | None, Exception | None, str | None]:
    try:
        return importlib.import_module('mediapipe'), None, None
    except Exception as exc:  # noqa: BLE001
        if not _looks_like_blocked_matplotlib_import(exc):
            return None, exc, None
        original_error = exc

    _clear_modules(('mediapipe', 'matplotlib'))
    _install_matplotlib_stub()

    try:
        module = importlib.import_module('mediapipe')
        note = (
            'MediaPipe dang duoc nap qua matplotlib stub vi Windows block DLL native '
            'cua matplotlib trong nhanh drawing_utils.'
        )
        return module, None, note
    except Exception as exc:  # noqa: BLE001
        return None, exc, str(original_error)
