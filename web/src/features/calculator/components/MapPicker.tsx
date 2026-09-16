"use client";

import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

// Ikon default Leaflet mengacu ke path relatif yang tidak lolos lewat bundler Next.js --
// tanpa ini pin marker tampil sebagai gambar patah. Ganti ke aset yang di-import langsung.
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

// Pusat kasar Indonesia -- form ini cuma buat trip darat, yang selalu domestik.
const INDONESIA_CENTER: [number, number] = [-2.5, 118];

function ClickCatcher({ onPoint }: { onPoint: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPoint(e.latlng.lat, e.latlng.lng) });
  return null;
}

// MapContainer diukur begitu dia mount di dalam modal yang baru saja muncul -- kalau layout
// belum settle saat itu, Leaflet bisa salah hitung ukuran pane dan render blank tanpa tile
// sama sekali. invalidateSize() sekali lagi setelah mount memperbaikinya.
function ResizeFix() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 0);
    return () => clearTimeout(t);
  }, [map]);
  return null;
}

export function MapPicker({ onPick, onClose }: Props) {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);

  return (
    <div role="dialog" aria-modal="true" aria-label="Pick location on map"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="font-semibold text-navy">Tap the map to set the location</span>
          <button type="button" onClick={onClose} aria-label="Close map" className="text-lg leading-none text-label">
            ✕
          </button>
        </div>
        <div className="h-80 w-full">
          <MapContainer center={INDONESIA_CENTER} zoom={5} className="h-full w-full">
            {/* Tile server resmi OSM -- gratis, tanpa API key, terverifikasi jalan (dicek langsung
                lewat curl). CARTO yang tadinya dipakai di sini ternyata sekarang minta API key
                buat basemap-nya (muncul watermark "API KEY REQUIRED"); mirror Wikimedia yang
                dicoba sebagai pengganti ternyata di-restrict cuma buat situs Wikimedia sendiri
                (403). OSM resmi punya kebijakan fair-use (jangan trafik berat/komersial besar) --
                cukup buat skala form ini (tamu isi sekali per registrasi), tapi kalau trafik naik
                signifikan pertimbangkan self-host tile server. */}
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
          <p className="text-[13px] text-muted">
            {point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : "No point selected yet"}
          </p>
          <button type="button" disabled={!point} onClick={() => point && onPick(point.lat, point.lng)}
            className="rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Use this location
          </button>
        </div>
      </div>
    </div>
  );
}
