import { useCallback, useEffect, useRef, useState } from 'react';

export default function useGeolocation({ auto = false, watch = false } = {}) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const watchId = useRef(null);

  const applyPosition = useCallback((coords) => {
    setPosition({
      latitude: Number(coords.latitude.toFixed(6)),
      longitude: Number(coords.longitude.toFixed(6)),
      accuracy: coords.accuracy ? Number(coords.accuracy.toFixed(1)) : null,
      altitude: coords.altitude,
      heading: coords.heading,
      speed: coords.speed,
      captured_at: new Date().toISOString(),
    });
  }, []);

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser.');
      return;
    }

    setLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (result) => {
        applyPosition(result.coords);
        setLoading(false);
      },
      (geoError) => {
        const messages = {
          1: 'Location permission was denied. Enable location access to continue.',
          2: 'Your location is currently unavailable. Move near a window or retry.',
          3: 'Getting your location timed out. Please try again.',
        };
        setError(messages[geoError.code] || 'Unable to determine your location.');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }
    );
  }, [applyPosition]);

  useEffect(() => {
    if (auto) request();
  }, [auto, request]);

  useEffect(() => {
    if (!watch || !('geolocation' in navigator)) return undefined;

    watchId.current = navigator.geolocation.watchPosition(
      (result) => applyPosition(result.coords),
      () => {},
      { enableHighAccuracy: true, maximumAge: 20000 }
    );

    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, [watch, applyPosition]);

  return { position, error, loading, request, setPosition, setError };
}
