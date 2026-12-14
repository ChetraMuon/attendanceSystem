import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import Icon from './Icon';

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = import.meta.env.VITE_MAP_ATTRIBUTION || '&copy; OpenStreetMap contributors';

export default function MiniMap({ latitude, longitude, label, height = 220, zoom = 15, className = '' }) {
  const containerRef = useRef(null);
  const lat = Number(latitude);
  const lng = Number(longitude);
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  useEffect(() => {
    if (!valid || !containerRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    L.circleMarker([lat, lng], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#0c8442',
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(label || 'Captured location')
      .openPopup();

    L.circle([lat, lng], {
      radius: 40,
      color: '#0c8442',
      weight: 1,
      fillColor: '#01a4df',
      fillOpacity: 0.08,
    }).addTo(map);

    const timer = setTimeout(() => map.invalidateSize(), 120);

    return () => {
      clearTimeout(timer);
      map.remove();
    };
  }, [valid, lat, lng, zoom, label]);

  if (!valid) {
    return (
      <div className={`mini-map mini-map--empty ${className}`.trim()} style={{ height }}>
        <Icon name="map" size={26} />
        <span>No GPS coordinates captured</span>
      </div>
    );
  }

  return (
    <div className={`mini-map ${className}`.trim()} style={{ height }}>
      <div ref={containerRef} className="mini-map__canvas" />
      <span className="mini-map__coords">
        <Icon name="map-pin" size={12} />
        {lat.toFixed(5)}, {lng.toFixed(5)}
      </span>
    </div>
  );
}
