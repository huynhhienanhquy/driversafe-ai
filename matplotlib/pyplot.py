"""Expose the plotting compatibility functions for MediaPipe."""

from ai_engine.matplotlib_stub import axes, figure, noop as close, noop as show, subplots

gca = axes
__all__ = ['axes', 'close', 'figure', 'gca', 'show', 'subplots']
