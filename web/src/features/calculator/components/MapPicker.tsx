"use client";

import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useEffect, useRef, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

type IconDefaultPrototype = L.Icon.Default & { _getIconUrl?: unknown };
delete (L.Icon.Default.prototype as IconDefaultPrototype)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: (markerIcon2x as unknown as { src: string }).src ?? markerIcon2x,
  iconUrl: (markerIcon as unknown as { src: string }).src ?? markerIcon,
  shadowUrl: (markerShadow as unknown as { src: string }).src ?? markerShadow,
});

interface Props {
  onPick: (lat: number, lng: number) => void;
  onClose: () => void;
}

const INDONESIA_CENTER: [number, number] = [-2.5, 118];

function ClickCatcher({ onPoint }: { onPoint: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (event) => onPoint(event.latlng.lat, event.latlng.lng) });
  return null;
}

function ResizeFix() {
  const map = useMap();
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 0);
    return () => window.clearTimeout(timer);
  }, [map]);
  return null;
}

export function MapPicker({ onPick, onClose }: Props) {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pick location on map"
      className="fixed inset-y-0 left-1/2 z-50 flex w-full max-w-[430px] -translate-x-1/2 items-center justify-center bg-black/40 p-4"
    >
      <div className="flex w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="text-sm font-semibold text-navy">Tap the map to set the location</span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close map"
            className="grid h-7 w-7 place-items-center rounded-full bg-frost-50 text-sm leading-none text-label"
          >
            ✕
          </button>
        </div>

        <div className="h-80 w-full">
          <MapContainer center={INDONESIA_CENTER} zoom={5} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <ResizeFix />
            <ClickCatcher onPoint={(lat, lng) => setPoint({ lat, lng })} />
            {point && <Marker position={[point.lat, point.lng]} />}
          </MapContainer>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
          <p className="text-[11px] text-muted">
            {point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : "No point selected yet"}
          </p>
          <button
            type="button"
            disabled={!point}
            onClick={() => point && onPick(point.lat, point.lng)}
            className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Use this location
          </button>
        </div>
      </div>
    </div>
  );
}
