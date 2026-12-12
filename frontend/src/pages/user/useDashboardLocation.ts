import { useEffect, useEffectEvent, useRef, useState } from 'react';

const POSITION_TIMEOUT_MS = 7_000;
const GEOCODE_TIMEOUT_MS = 2_000;
const LOCATION_MAX_AGE_MS = 15_000;

interface LocationResult {
  latitude: number | null;
  longitude: number | null;
  address: string;
}

function fallbackCoordinateLabel(latitude: number, longitude: number) {
  return `Vĩ độ ${latitude.toFixed(5)}, Kinh độ ${longitude.toFixed(5)}`;
}

function formatAddressFromParts(parts: Record<string, string | undefined>) {
  const ordered = [
    parts.road,
    parts.pedestrian,
    parts.cycleway,
    parts.footway,
    parts.residential,
    parts.neighbourhood,
    parts.suburb,
    parts.quarter,
    parts.city_district,
    parts.district,
    parts.city,
    parts.town,
    parts.state,
  ].filter((part): part is string => Boolean(part));

  return [...new Set(ordered)].join(', ');
}

async function reverseGeocode(latitude: number, longitude: number) {
  const fallback = fallbackCoordinateLabel(latitude, longitude);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=vi`,
      {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as {
      address?: Record<string, string | undefined>;
      display_name?: string;
    };
    const formatted = formatAddressFromParts(data.address ?? {});
    if (formatted) {
      return formatted;
    }

    if (typeof data.display_name === 'string' && data.display_name.trim()) {
      return data.display_name;
    }

    return fallback;
  } catch {
    return fallback;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function locate(): Promise<LocationResult> {
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    return { latitude: 16.0544, longitude: 108.2022, address: 'Đà Nẵng (vị trí demo)' };
  }
  const position = await new Promise<GeolocationPosition | null>((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    const timeout = window.setTimeout(() => resolve(null), POSITION_TIMEOUT_MS);
    function finish(value: GeolocationPosition | null) {
      window.clearTimeout(timeout);
      resolve(value);
    }

    navigator.geolocation.getCurrentPosition(
      finish,
      () => finish(null),
      { enableHighAccuracy: true, timeout: POSITION_TIMEOUT_MS },
    );
  });
  if (!position) {
    return {
      latitude: null,
      longitude: null,
      address: 'Không lấy được vị trí, hệ thống sẽ dùng thông tin dự phòng',
    };
  }
  const { latitude, longitude } = position.coords;
  return { latitude, longitude, address: await reverseGeocode(latitude, longitude) };
}

export function useDashboardLocation() {
  const pending = useRef<Promise<LocationResult> | null>(null);
  const lastLocation = useRef<{ value: LocationResult; receivedAt: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState('Chưa lấy vị trí');
  const [isLocating, setIsLocating] = useState(false);

  function requestLocation() {
    if (pending.current) return pending.current;
    setIsLocating(true);
    setLocationLabel('Đang tra cứu vị trí…');
    const request = locate().catch((): LocationResult => ({
      latitude: null, longitude: null, address: 'Không lấy được vị trí',
    })).then((location) => {
      lastLocation.current = { value: location, receivedAt: Date.now() };
      setLocationLabel(location.address);
      return location;
    }).finally(() => {
      pending.current = null;
      setIsLocating(false);
    });
    pending.current = request;
    return request;
  }

  function getRecentLocation() {
    const cached = lastLocation.current;
    if (cached && cached.value.latitude !== null && Date.now() - cached.receivedAt <= LOCATION_MAX_AGE_MS) {
      return cached.value;
    }
    return null;
  }

  const initializeLocation = useEffectEvent(requestLocation);
  useEffect(() => {
    const timer = window.setTimeout(() => void initializeLocation(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  return { locationLabel, isLocating, requestLocation, getRecentLocation };
}
