"""Minimal pyplot stub used only to satisfy MediaPipe drawing_utils imports."""


class _DummyAxes3D:
    def view_init(self, *args, **kwargs):
        return None

    def scatter3D(self, *args, **kwargs):
        return None

    def plot3D(self, *args, **kwargs):
        return None


class _DummyFigure:
    def add_subplot(self, *args, **kwargs):
        return _DummyAxes3D()


def figure(*args, **kwargs):
    return _DummyFigure()


def axes(*args, **kwargs):
    return _DummyAxes3D()


def subplots(*args, **kwargs):
    return _DummyFigure(), _DummyAxes3D()


def gca(*args, **kwargs):
    return _DummyAxes3D()


def show(*args, **kwargs):
    return None


def close(*args, **kwargs):
    return None
