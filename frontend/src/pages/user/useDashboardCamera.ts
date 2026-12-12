import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { apiClient } from '../../api/client';
import { getApiErrorMessage } from '../../utils/apiError';

interface AiState {
  ear: number;
  mar: number;
  head_pitch: number;
  drowsiness_level: number;
  reason: string;
  sos_score: number;
  face_detected?: boolean;
  sos_label?: string;
  sos_stable_seconds?: number;
  sos_source?: string;
  sos_bbox?: { x: number; y: number; width: number; height: number } | null;
  mediapipe_sos_label?: string;
  mediapipe_sos_stable_seconds?: number;
  mediapipe_sos_stage?: number;
  mediapipe_sos_triggered?: boolean;
}

const emptyAiState: AiState = {
  ear: 0,
  mar: 0,
  head_pitch: 0,
  drowsiness_level: 0,
  reason: 'Chưa có dữ liệu AI',
  sos_score: 0,
};

const inferIntervalMs = 250;

export function useDashboardCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<AbortController | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [aiState, setAiState] = useState(emptyAiState);
  const [aiError, setAiError] = useState<string | null>(null);

  function captureFrame(width?: number) {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video?.srcObject || !video.videoWidth || !video.videoHeight || !canvas) return null;
    const captureWidth = Math.min(width ?? video.videoWidth, video.videoWidth);
    canvas.width = captureWidth;
    canvas.height = Math.max(1, Math.round(video.videoHeight * captureWidth / video.videoWidth));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', width ? 0.7 : 0.85);
  }

  function stopCamera() {
    cameraRef.current?.abort();
    cameraRef.current = null;
    setCameraReady(false);
    setIsStartingCamera(false);
    setCameraError(null);
    setAiState(emptyAiState);
    setAiError(null);
  }

  async function startCamera() {
    if (cameraRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ camera hoặc trang cần chạy trên HTTPS.');
      return;
    }
    const camera = new AbortController();
    cameraRef.current = camera;
    setIsStartingCamera(true);
    setCameraError(null);
    const { signal } = camera;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const tracks = stream.getTracks();
      const video = videoRef.current;
      if (signal.aborted || !video) {
        tracks.forEach((track) => track.stop());
        return;
      }

      let timer: number | undefined;
      signal.addEventListener('abort', () => {
        window.clearTimeout(timer);
        tracks.forEach((track) => track.stop());
        if (video.srcObject === stream) video.srcObject = null;
      }, { once: true });
      for (const track of tracks) {
        track.addEventListener('ended', () => {
          stopCamera();
          setCameraError('Camera đã ngắt kết nối. Hãy bật lại để tiếp tục giám sát.');
        }, { signal });
      }

      video.srcObject = stream;
      await video.play();
      if (signal.aborted) return;
      setCameraReady(true);

      async function infer() {
        const startedAt = performance.now();
        try {
          const frameData = captureFrame(480);
          if (frameData) {
            const { data } = await apiClient.post<AiState>('/health/ai-infer', { frame_data_url: frameData }, { signal });
            if (signal.aborted) return;
            setAiState(data);
            setAiError(null);
          }
        } catch (error: unknown) {
          if (signal.aborted) return;
          setAiState(emptyAiState);
          setAiError(getApiErrorMessage(error, 'Không xử lý được dữ liệu AI từ webcam.'));
        } finally {
          if (!signal.aborted) {
            const elapsed = performance.now() - startedAt;
            timer = window.setTimeout(infer, Math.max(0, inferIntervalMs - elapsed));
          }
        }
      }

      void infer();
    } catch (error: unknown) {
      if (signal.aborted) return;
      stopCamera();
      const name = error instanceof Error ? error.name : '';
      setCameraError(name === 'NotAllowedError'
        ? 'Bạn đã từ chối quyền truy cập camera. Hãy cấp quyền trong trình duyệt rồi thử lại.'
        : name === 'NotFoundError'
          ? 'Không tìm thấy thiết bị camera trên máy này.'
          : 'Không mở được webcam. Kiểm tra quyền truy cập camera và thử lại.');
    } finally {
      if (!signal.aborted) setIsStartingCamera(false);
    }
  }

  const initialize = useEffectEvent(startCamera);
  useEffect(() => {
    const timer = window.setTimeout(() => void initialize(), 0);
    return () => {
      window.clearTimeout(timer);
      cameraRef.current?.abort();
      cameraRef.current = null;
    };
  }, []);

  return { videoRef, canvasRef, cameraReady, cameraError, aiState, aiError, isStartingCamera, startCamera, stopCamera, captureFrame };
}
