import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

export interface MapMarkerPoint {
  id: string;
  title: string;
  subtitle?: string;
  lat: number;
  lng: number;
  tone?: 'primary' | 'accent' | 'muted';
}

export function LeafletMap({
  center,
  zoom = 12,
  markers,
  heightClass = 'h-72',
  ariaLabel = 'Interactive destination map',
}: {
  center: { lat: number; lng: number };
  zoom?: number;
  markers: MapMarkerPoint[];
  heightClass?: string;
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const bounds: [number, number][] = [];

    markers.forEach((m, index) => {
      const fill =
        m.tone === 'accent'
          ? '#EA580C'
          : m.tone === 'muted'
            ? '#854D32'
            : '#9A3412';

      const icon = L.divIcon({
        className: 'sushachaar-map-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${fill};color:#ffffff;font-weight:700;font-size:11px;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(67,20,7,0.32);">${index + 1}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([m.lat, m.lng], { icon }).addTo(map);
      const popupHtml = `<div style="min-width:160px;font-family:sans-serif;"><strong style="color:#431407;font-size:13px;">${escapeHtml(m.title)}</strong>${
        m.subtitle ? `<div style="font-size:11px;color:#6B3B22;margin-top:3px;">${escapeHtml(m.subtitle)}</div>` : ''
      }</div>`;
      marker.bindPopup(popupHtml);
      bounds.push([m.lat, m.lng]);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [center.lat, center.lng, zoom, markers]);

  return (
    <div className="rounded-xl overflow-hidden border border-[#E9CEBA] bg-[#FBECE0]">
      <div
        ref={containerRef}
        className={`w-full ${heightClass}`}
        role="region"
        aria-label={ariaLabel}
      />
      <div className="px-3 py-2 bg-[#FBECE0] border-t border-[#E9CEBA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B3B22]">
        <span>OpenStreetMap · {markers.length} mapped stop(s)</span>
        <span>Coordinates are sample estimates for orientation</span>
      </div>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
