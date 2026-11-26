"use client";

import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  onPick: (lat: number, lng: number) => void | Promise<void>;
  onClose: () => void;
}

const INDONESIA_CENTER: [number, number] = [-2.5, 118];
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION?.trim()
  || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// MapContainer diukur begitu dia mount di dalam modal yang baru saja muncul -- kalau layout
// belum settle saat itu, Leaflet bisa salah hitung ukuran pane dan render blank tanpa tile
// sama sekali. invalidateSize() sekali lagi setelah mount memperbaikinya.
function ResizeFix() {
  const map = useMap();
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 0);
    const onResize = () => map.invalidateSize();
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [map]);
  return null;
}

function MapInteractions({
  onPoint,
  onCenter,
}: {
  onPoint: (lat: number, lng: number) => void;
  onCenter: (lat: number, lng: number) => void;
}) {
  const map = useMap();
  useMapEvents({
    click: (event) => onPoint(event.latlng.lat, event.latlng.lng),
    moveend: () => {
      const center = map.getCenter();
      onCenter(center.lat, center.lng);
    },
  });
  return null;
}

export function MapPicker({ onPick, onClose }: Props) {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [pointLabel, setPointLabel] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: INDONESIA_CENTER[0],
    lng: INDONESIA_CENTER[1],
  });
  const [submitting, setSubmitting] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])",
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      lookupAbortRef.current?.abort();
      document.removeEventListener("keydown", handleKeyDown);
      if (openerRef.current?.isConnected) openerRef.current.focus();
    };
  }, [onClose]);

  function selectPoint(lat: number, lng: number) {
    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    setPoint({ lat, lng });
    setLookingUp(true);
    setPointLabel(null);

    if (typeof fetch !== "function") {
      setLookingUp(false);
      setPointLabel("Selected location");
      return;
    }

    fetch("/api/geocode", {
      method: "POST",
      body: JSON.stringify({ lat, lng }),
      signal: controller.signal,
    })
      .then((res) => res.json().catch(() => ({})))
      .then((data: { candidate?: { label?: string } | null }) => {
        if (!controller.signal.aborted) {
          setPointLabel(data.candidate?.label || "Selected location");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setPointLabel("Selected location");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLookingUp(false);
      });
  }

  async function confirm() {
    if (!point || submitting) return;
    setSubmitting(true);
    try {
      await onPick(point.lat, point.lng);
    } finally {
      setSubmitting(false);
    }
  }

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pick location on map"
      onClick={onClose}
      className="modal-backdrop-enter fixed inset-y-0 left-1/2 z-50 flex w-full max-w-[430px] -translate-x-1/2 items-center justify-center overflow-y-auto bg-[rgba(52,64,84,0.6)] p-4 landscape-ui:inset-0 landscape-ui:left-0 landscape-ui:max-w-none landscape-ui:translate-x-0 landscape-ui:p-[24px] landscape-short:p-3"
    >
      <div
        ref={panelRef}
        onClick={(event) => event.stopPropagation()}
        className="modal-panel-enter my-auto flex max-h-[calc(100dvh-24px)] w-full max-w-[382px] flex-col overflow-hidden rounded-[20px] bg-white shadow-2xl landscape-ui:max-w-[680px]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 landscape-ui:px-5 landscape-ui:py-3.5 landscape-short:py-2">
          <div>
            <h2 className="text-[15px] font-semibold leading-[20px] text-navy">Choose location</h2>
            <p id="map-picker-help" className="mt-0.5 text-[12px] leading-[16px] text-[#564e50]">Tap the map, or pan it and use the map center.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close map"
            className="grid size-[32px] shrink-0 cursor-pointer place-items-center rounded-full bg-frost-50 text-sm leading-none text-label transition hover:bg-frost-200 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
          >
            ✕
          </button>
        </div>

        <div className="h-[min(19rem,46dvh)] landscape-ui:h-[min(24rem,54dvh)] landscape-short:h-[min(13.5rem,44dvh)] w-full shrink-0">
          <MapContainer center={INDONESIA_CENTER} zoom={5} keyboard className="h-full w-full" aria-describedby="map-picker-help">
            <TileLayer
              attribution={TILE_ATTRIBUTION}
              url={TILE_URL}
            />
            <ResizeFix />
            <MapInteractions
              onPoint={(lat, lng) => selectPoint(lat, lng)}
              onCenter={(lat, lng) => setCenter({ lat, lng })}
            />
            {point && <Marker position={[point.lat, point.lng]} />}
          </MapContainer>
        </div>

        <div className="flex flex-col items-stretch gap-2.5 border-t border-line px-4 py-3 landscape-ui:flex-row landscape-ui:items-center landscape-ui:justify-between landscape-ui:gap-3 landscape-ui:px-5 landscape-short:py-2">
          <p className={`min-w-0 truncate text-[12px] leading-[16px] ${point ? "font-medium text-[#2a2728]" : "text-[#564e50]"}`}>
            {!point
              ? "No point selected yet"
              : lookingUp
                ? "Finding location…"
                : (pointLabel ?? "Selected location")}
          </p>
          <div className="flex shrink-0 items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => selectPoint(center.lat, center.lng)}
              className="cursor-pointer rounded-[6px] px-1.5 py-1.5 text-[12px] font-medium leading-[16px] text-navy underline underline-offset-2 transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Use map center
            </button>
            <button
              type="button"
              disabled={!point || submitting}
              onClick={() => void confirm()}
              className="min-h-[36px] cursor-pointer rounded-[10px] bg-navy px-3.5 py-2 text-[12px] font-semibold leading-[16px] text-white transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Choosing…" : "Use this location"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
