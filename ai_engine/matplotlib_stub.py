"""No-op plotting functions needed by MediaPipe drawing utilities."""


def noop(*args, **kwargs):
    return None


class _DummyAxes3D:
    view_init = noop
    scatter3D = noop
    plot3D = noop


class _DummyFigure:
    def add_subplot(self, *args, **kwargs):
        return _DummyAxes3D()


def figure(*args, **kwargs):
    return _DummyFigure()


def axes(*args, **kwargs):
    return _DummyAxes3D()


def subplots(*args, **kwargs):
    return _DummyFigure(), _DummyAxes3D()


PYPLOT_FUNCTIONS = {
    'figure': figure,
    'axes': axes,
    'gca': axes,
    'subplots': subplots,
    'show': noop,
    'close': noop,
}
