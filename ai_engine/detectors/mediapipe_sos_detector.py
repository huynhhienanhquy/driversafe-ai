from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from time import monotonic
from typing import Any

from ai_engine.mediapipe_hand_tracker import MediaPipeHandTracker

FINGER_JOINTS = ((8, 6), (12, 10), (16, 14), (20, 18))
STAGE_SIGNALS = {
    0: ('no_sos', 0.0),
    1: ('stage_1_all_fingers_open', 0.25),
    2: ('stage_2_thumb_folded', 0.5),
    3: ('stage_3_fingers_cover_thumb', 0.75),
}


@dataclass(slots=True)
class MediaPipeSosResult:
    label: str
    score: float
    elapsed_seconds: float
    bbox: tuple[float, float, float, float] | None
    stage: int
    sos_triggered: bool
    handedness: str = 'Unknown'


class MediaPipeSosDetector:
    def __init__(self, sequence_timeout_seconds: float = 3.0):
        self.sequence_timeout_seconds = sequence_timeout_seconds
        self.current_stage = 0
        self.sequence_started_at: float | None = None
        self.active_handedness: str | None = None
        self.tracker_error: str | None = None

        try:
            # MediaPipe handedness is most stable on selfie-style frames, which
            # matches the webcam usage pattern from the standalone detector samples.
            self.tracker = MediaPipeHandTracker(draw_landmarks=False, flip_for_selfie_view=True)
        except RuntimeError as exc:
            self.tracker = None
            self.tracker_error = str(exc)

    def _reset_sequence(self) -> None:
        self.current_stage = 0
        self.sequence_started_at = None
        self.active_handedness = None

    @staticmethod
    def _group_landmarks_by_hand(
        landmarks: list[dict[str, Any]],
    ) -> dict[int, list[dict[str, Any]]]:
        grouped: dict[int, list[dict[str, Any]]] = defaultdict(list)
        for point in landmarks:
            grouped[int(point['hand_index'])].append(point)
        return grouped

    @staticmethod
    def _handedness_map(handedness_items: list[dict[str, Any]]) -> dict[int, str]:
        return {
            int(item['hand_index']): str(item.get('label', 'Unknown'))
            for item in handedness_items
        }

    @staticmethod
    def _points_by_id(landmarks: list[dict[str, Any]]) -> dict[int, dict[str, Any]]:
        return {int(point['landmark_id']): point for point in landmarks}

    @staticmethod
    def _bbox_from_points(points: dict[int, dict[str, Any]]) -> tuple[float, float, float, float] | None:
        xs = [float(point['pixel_x']) for point in points.values()]
        ys = [float(point['pixel_y']) for point in points.values()]
        if not xs or not ys:
            return None
        return (min(xs), min(ys), max(xs), max(ys))
    @staticmethod
    def _thumb_matches(points: dict[int, dict[str, Any]], handedness: str, *, folded: bool) -> bool:
        tip, joint, base = (float(points[index]['x']) for index in (4, 3, 2))
        increasing = (handedness.lower() == 'left') == folded
        return tip < joint < base if increasing else tip > joint > base

    @staticmethod
    def _fingers_match(points: dict[int, dict[str, Any]], *, folded: bool) -> bool:
        for tip_index, joint_index in FINGER_JOINTS:
            tip = float(points[tip_index]['y'])
            joint = float(points[joint_index]['y'])
            if not (tip > joint if folded else tip < joint):
                return False
        return True

    def _build_result(
        self,
        *,
        bbox: tuple[float, float, float, float] | None,
        handedness: str,
        now: float,
    ) -> MediaPipeSosResult:
        elapsed_seconds = (
            max(0.0, now - self.sequence_started_at)
            if self.sequence_started_at is not None
            else 0.0
        )
        label, score = STAGE_SIGNALS.get(self.current_stage, STAGE_SIGNALS[0])
        return MediaPipeSosResult(
            label=label,
            score=score,
            elapsed_seconds=round(elapsed_seconds, 2),
            bbox=bbox,
            stage=self.current_stage,
            sos_triggered=False,
            handedness=handedness,
        )

    def detect_stage_signal(
        self,
        landmarks: list[dict[str, Any]],
        handedness: str,
        now: float | None = None,
    ) -> MediaPipeSosResult:
        now = monotonic() if now is None else now
        points = self._points_by_id(landmarks)
        bbox = self._bbox_from_points(points)

        if (
            self.sequence_started_at is not None
            and now - self.sequence_started_at > self.sequence_timeout_seconds
        ):
            self._reset_sequence()

        other_hand = self.current_stage > 0 and self.active_handedness and handedness != self.active_handedness
        if len(points) < 21 or other_hand:
            return self._build_result(bbox=bbox, handedness=handedness, now=now)

        thumb_folded = self.current_stage != 0
        fingers_folded = self.current_stage == 2
        if self._thumb_matches(points, handedness, folded=thumb_folded) and self._fingers_match(points, folded=fingers_folded):
            if self.current_stage == 3:
                started_at = self.sequence_started_at
                elapsed_seconds = now - started_at if started_at is not None else 99.0
                self._reset_sequence()
                if elapsed_seconds < self.sequence_timeout_seconds:
                    return MediaPipeSosResult(
                        label='sos_detection',
                        score=1.0,
                        elapsed_seconds=round(elapsed_seconds, 2),
                        bbox=bbox,
                        stage=4,
                        sos_triggered=True,
                        handedness=handedness,
                    )
            else:
                self.current_stage += 1
                if self.current_stage <= 2:
                    self.active_handedness = handedness
                if self.current_stage == 2:
                    self.sequence_started_at = now

        return self._build_result(bbox=bbox, handedness=handedness, now=now)

    def predict(self, frame) -> MediaPipeSosResult:
        if self.tracker is None:
            return MediaPipeSosResult(
                label='no_sos',
                score=0.0,
                elapsed_seconds=0.0,
                bbox=None,
                stage=0,
                sos_triggered=False,
                handedness='Unknown',
            )

        tracking_result = self.tracker.process_frame(frame, draw=False)
        grouped_landmarks = self._group_landmarks_by_hand(tracking_result.get('landmarks', []))
        now = monotonic()

        if not grouped_landmarks:
            return self.detect_stage_signal([], handedness='Unknown', now=now)

        handedness_map = self._handedness_map(tracking_result.get('handedness', []))
        preferred_hand_index = next((index for index, label in handedness_map.items() if label == 'Right'), None)
        if preferred_hand_index is None:
            preferred_hand_index = min(grouped_landmarks)

        landmarks = grouped_landmarks[preferred_hand_index]
        handedness = handedness_map.get(preferred_hand_index, 'Unknown')
        return self.detect_stage_signal(landmarks, handedness=handedness, now=now)
