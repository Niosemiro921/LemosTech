import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface MapPoint { lat: number; lng: number; }
interface RealMapProps {
  value?: MapPoint | null;
  initialCenter?: MapPoint;
  compact?: boolean;
  onChange?: (point: MapPoint) => void;
  markerLabel?: string;
  interactive?: boolean;
  layer?: 'street' | 'satellite';
}

const LUANDA_CENTER: MapPoint = { lat: -8.8389, lng: 13.2894 };
const STREET_TILES = {
  primary: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  fallback: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
};
const SATELLITE_TILES = {
  primary: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  fallback: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
};

export function RealMap({ value, initialCenter, compact = false, onChange, markerLabel = 'Local selecionado', interactive = Boolean(onChange), layer = 'street' }: RealMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);
  const labelRef = useRef(markerLabel);
  const interactiveRef = useRef(interactive);
  onChangeRef.current = onChange;
  labelRef.current = markerLabel;
  interactiveRef.current = interactive;

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;

    const initial = value ?? initialCenter ?? LUANDA_CENTER;
    const hasValue = Boolean(value || initialCenter);
    const map = L.map(hostRef.current, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      dragging: true,
      worldCopyJump: true,
    }).setView([initial.lat, initial.lng], hasValue ? 15 : 13);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tileConfig = layer === 'satellite' ? SATELLITE_TILES : STREET_TILES;
    const primaryAttribution = layer === 'satellite' ? '&copy; Esri, Maxar, CNES/Spot, etc.' : '&copy; OpenStreetMap contributors';
    let tileLayer = L.tileLayer(tileConfig.primary, { maxZoom: 19, attribution: primaryAttribution }).addTo(map);
    let tileErrors = 0;
    let usingFallback = false;

    const handleTileError = () => {
      if (usingFallback) return;
      tileErrors += 1;
      if (tileErrors < 2) return;
      usingFallback = true;
      map.removeLayer(tileLayer);
      tileLayer = L.tileLayer(tileConfig.fallback, {
        maxZoom: 19,
        attribution: layer === 'satellite' ? '&copy; OpenStreetMap contributors' : '&copy; Esri, Maxar, Earthstar Geographics',
      }).addTo(map);
      tileLayer.on('tileerror', () => {
        if (tileErrors < 6) tileErrors += 1;
      });
    };
    tileLayer.on('tileerror', handleTileError);

    const marker = L.circleMarker([initial.lat, initial.lng], {
      radius: 9,
      weight: 4,
      color: '#ffffff',
      fillColor: '#e6532e',
      fillOpacity: hasValue ? 1 : 0.45,
    });
    if (hasValue) marker.addTo(map);
    marker.bindTooltip(labelRef.current, { direction: 'top', offset: [0, -8] });

    map.on('click', (event) => {
      if (!interactiveRef.current) return;
      const point = { lat: event.latlng.lat, lng: event.latlng.lng };
      marker.addTo(map);
      marker.setLatLng(event.latlng).setStyle({ fillOpacity: 1 });
      marker.setTooltipContent(labelRef.current);
      map.setView(event.latlng, Math.max(map.getZoom(), 15), { animate: true });
      onChangeRef.current?.(point);
    });

    mapRef.current = map;
    markerRef.current = marker;
    const timer = window.setTimeout(() => map.invalidateSize(), 80);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setTooltipContent(markerLabel);
    if (!value) {
      marker.remove();
      return;
    }
    const latLng = L.latLng(value.lat, value.lng);
    marker.addTo(map);
    marker.setLatLng(latLng).setStyle({ fillOpacity: 1 });
    if (!interactiveRef.current) map.setView(latLng, Math.max(map.getZoom(), 15), { animate: true });
  }, [value?.lat, value?.lng, markerLabel]);

  return <div ref={hostRef} className={`real-map ${compact ? 'compact' : ''}`} aria-label={interactive ? 'Mapa interativo' : 'Mapa operacional'} />;
}
