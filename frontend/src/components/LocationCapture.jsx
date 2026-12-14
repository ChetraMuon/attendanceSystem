import React, { useEffect, useState } from 'react';
import Icon from './Icon';
import { TextInput } from './FormField';
import useGeolocation from '../hooks/useGeolocation';
import MiniMap from './MiniMap';

export default function LocationCapture({ value = {}, onChange, label = 'GPS location', compact = false }) {
  const { position, error, loading, request } = useGeolocation();
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (!position) return;
    const next = {
      ...value,
      latitude: position.latitude,
      longitude: position.longitude,
      accuracy: position.accuracy,
    };
    if (
      Number(value?.latitude) !== next.latitude ||
      Number(value?.longitude) !== next.longitude ||
      value?.accuracy !== next.accuracy
    ) {
      onChange?.(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position?.latitude, position?.longitude, position?.accuracy]);

  const hasCoordinates = value?.latitude !== undefined && value?.latitude !== null && value?.longitude !== undefined && value?.longitude !== null;

  return (
    <div className={`location-capture ${compact ? 'location-capture--compact' : ''}`.trim()}>
      <div className="location-capture__bar">
        <div className="location-capture__status">
          <span className={`location-capture__pin ${hasCoordinates ? 'is-ready' : ''}`.trim()}>
            <Icon name={hasCoordinates ? 'map-pin' : 'crosshair'} size={17} />
          </span>
          <div>
            <strong>{label}</strong>
            <span>
              {hasCoordinates
                ? `${Number(value.latitude).toFixed(5)}, ${Number(value.longitude).toFixed(5)}${
                    value.accuracy ? ` · ±${Math.round(value.accuracy)}m` : ''
                  }`
                : loading
                  ? 'Detecting your position…'
                  : 'Required for verification. Enable location access.'}
            </span>
          </div>
        </div>
        <div className="location-capture__actions">
          <button type="button" className="btn btn--outline btn--sm" onClick={request} disabled={loading}>
            <Icon name={loading ? 'refresh' : 'crosshair'} size={15} className={loading ? 'spin' : ''} />
            {hasCoordinates ? 'Refresh' : 'Use my location'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setManual((current) => !current)}>
            {manual ? 'Hide manual' : 'Enter manually'}
          </button>
        </div>
      </div>

      {error && (
        <div className="inline-alert inline-alert--warning">
          <Icon name="alert-triangle" size={16} />
          <span>{error}</span>
        </div>
      )}

      {manual && (
        <div className="location-capture__manual">
          <TextInput
            type="number"
            step="0.000001"
            min="-90"
            max="90"
            placeholder="Latitude"
            value={value?.latitude ?? ''}
            onChange={(event) =>
              onChange?.({
                ...value,
                latitude: event.target.value === '' ? '' : Number(event.target.value),
                accuracy: null,
              })
            }
          />
          <TextInput
            type="number"
            step="0.000001"
            min="-180"
            max="180"
            placeholder="Longitude"
            value={value?.longitude ?? ''}
            onChange={(event) =>
              onChange?.({
                ...value,
                longitude: event.target.value === '' ? '' : Number(event.target.value),
                accuracy: null,
              })
            }
          />
        </div>
      )}

      <TextInput
        type="text"
        icon="navigation"
        placeholder="Location description (optional)"
        value={value?.address ?? ''}
        maxLength={255}
        onChange={(event) => onChange?.({ ...value, address: event.target.value })}
      />

      {hasCoordinates && !compact && (
        <MiniMap
          latitude={value.latitude}
          longitude={value.longitude}
          label={value.address || 'Captured location'}
          height={190}
          className="location-capture__map"
        />
      )}
    </div>
  );
}
