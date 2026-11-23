"use client";

import { useEffect, useState } from "react";

const LOCAL_IFRAME_SRC = "http://localhost:3000/embed?event=Carbon%20Digital%20Conference%202026";
const INITIAL_SIZE = { width: 800, height: 430 };
const MIN_WIDTH = 300;
const MAX_WIDTH = 1200;
const MIN_HEIGHT = 360;
const MAX_HEIGHT = 1000;

interface Size {
  width: number;
  height: number;
}

type DragAxis = "x" | "y" | "xy";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function IframePreview() {
  const [size, setSize] = useState<Size>(INITIAL_SIZE);
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const [heightDraft, setHeightDraft] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{
    axis: DragAxis;
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  } | null>(null);

  useEffect(() => {
    if (!dragging) return;
    const active = dragging;

    function handlePointerMove(event: PointerEvent) {
      const dx = event.clientX - active.startX;
      const dy = event.clientY - active.startY;
      setSize({
        width: active.axis === "y" ? active.startWidth : clamp(active.startWidth + dx, MIN_WIDTH, MAX_WIDTH),
        height: active.axis === "x" ? active.startHeight : clamp(active.startHeight + dy, MIN_HEIGHT, MAX_HEIGHT),
      });
    }

    function handlePointerUp() {
      setDragging(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [dragging]);

  function startDrag(axis: DragAxis, event: React.PointerEvent) {
    event.preventDefault();
    setDragging({
      axis,
      startX: event.clientX,
      startY: event.clientY,
      startWidth: size.width,
      startHeight: size.height,
    });
  }

  const isChanged = size.width !== INITIAL_SIZE.width || size.height !== INITIAL_SIZE.height;

  function commitDimension(axis: "width" | "height", raw: string | null) {
    if (raw === null) return;
    const parsed = Number(raw.trim());
    if (Number.isFinite(parsed) && raw.trim() !== "") {
      setSize((current) => ({
        width: axis === "width" ? clamp(parsed, MIN_WIDTH, MAX_WIDTH) : current.width,
        height: axis === "height" ? clamp(parsed, MIN_HEIGHT, MAX_HEIGHT) : current.height,
      }));
    }
    if (axis === "width") setWidthDraft(null);
    else setHeightDraft(null);
  }

  return (
    <div className="custom-scrollbar flex min-h-0 flex-1 overflow-auto bg-white px-6 pb-12 pt-14">
      {dragging && (
        <div
          aria-hidden
          className={`fixed inset-0 z-50 ${
            dragging.axis === "x"
              ? "cursor-ew-resize"
              : dragging.axis === "y"
                ? "cursor-ns-resize"
                : "cursor-nwse-resize"
          }`}
        />
      )}

      <div className="mx-auto flex w-fit flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#0a3e6d]">
            <input
              type="number"
              aria-label="Iframe width (px)"
              min={MIN_WIDTH}
              max={MAX_WIDTH}
              value={widthDraft ?? String(size.width)}
              onFocus={() => setWidthDraft(String(size.width))}
              onChange={(e) => {
                const raw = e.target.value;
                setWidthDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= MIN_WIDTH && parsed <= MAX_WIDTH) {
                  setSize((current) => ({ ...current, width: Math.round(parsed) }));
                }
              }}
              onBlur={() => commitDimension("width", widthDraft)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  commitDimension("width", widthDraft);
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  setWidthDraft(null);
                  e.currentTarget.blur();
                }
              }}
              className="w-[52px] [appearance:textfield] rounded-md border border-[#bcdeed] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold text-[#0a3e6d] outline-none transition focus:border-[#0a3e6d] focus:ring-2 focus:ring-[#0a3e6d]/20 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span aria-hidden>×</span>
            <input
              type="number"
              aria-label="Iframe height (px)"
              min={MIN_HEIGHT}
              max={MAX_HEIGHT}
              value={heightDraft ?? String(size.height)}
              onFocus={() => setHeightDraft(String(size.height))}
              onChange={(e) => {
                const raw = e.target.value;
                setHeightDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= MIN_HEIGHT && parsed <= MAX_HEIGHT) {
                  setSize((current) => ({ ...current, height: Math.round(parsed) }));
                }
              }}
              onBlur={() => commitDimension("height", heightDraft)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  commitDimension("height", heightDraft);
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  setHeightDraft(null);
                  e.currentTarget.blur();
                }
              }}
              className="w-[52px] [appearance:textfield] rounded-md border border-[#bcdeed] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold text-[#0a3e6d] outline-none transition focus:border-[#0a3e6d] focus:ring-2 focus:ring-[#0a3e6d]/20 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span>px</span>
          </div>
          {isChanged && (
            <button
              type="button"
              onClick={() => {
                setWidthDraft(null);
                setHeightDraft(null);
                setSize(INITIAL_SIZE);
              }}
              className="cursor-pointer text-[11px] font-medium text-[#0a3e6d] underline underline-offset-2"
            >
              Reset
            </button>
          )}
        </div>

        <div className="inline-grid grid-cols-[auto_26px] grid-rows-[24px_auto] gap-2">
          {/* Horizontal width ruler */}
          <div
            aria-label={`Width ruler ${size.width} px`}
            className="relative flex h-[24px] items-end overflow-hidden rounded-t-[6px] border-b border-[#94a3b8]/60 bg-white/85 select-none"
            style={{
              width: `${size.width}px`,
              backgroundImage:
                "repeating-linear-gradient(to right, rgba(10,62,109,0.45) 0 1px, transparent 1px 10px), repeating-linear-gradient(to right, rgba(10,62,109,0.75) 0 1px, transparent 1px 50px)",
              backgroundSize: "100% 5px, 100% 10px",
              backgroundPosition: "left bottom, left bottom",
              backgroundRepeat: "no-repeat",
            }}
          >
            <span className="mx-auto mb-[5px] rounded bg-white/95 px-1.5 font-mono text-[10px] font-semibold leading-none text-[#0a3e6d]">
              {size.width} px
            </span>
          </div>

          <div />

          {/* Iframe + horizontal/vertical/corner drag handles */}
          <div className="relative">
            <iframe
              src={LOCAL_IFRAME_SRC}
              title="Carbon Footprint Calculator"
              width={size.width}
              height={size.height}
              style={{
                width: `${size.width}px`,
                height: `${size.height}px`,
                border: 0,
                borderRadius: "16px",
                overflow: "hidden",
                background: "#fff",
                boxShadow: "0 8px 24px rgba(10, 62, 109, 0.1)",
              }}
              className={dragging ? "pointer-events-none select-none" : ""}
              loading="lazy"
              allow="clipboard-write"
            />

            {/* Right edge drag handle (horizontal / width) */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Drag to resize width"
              onPointerDown={(e) => startDrag("x", e)}
              title="Drag horizontal untuk ubah lebar"
              className="group absolute inset-y-4 -right-2.5 z-30 flex w-4 cursor-ew-resize touch-none items-center justify-center"
            >
              <span className="h-12 w-1.5 rounded-full bg-[#0a3e6d]/40 transition group-hover:bg-[#0a3e6d]" />
            </div>

            {/* Bottom edge drag handle (vertical / height) */}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Drag to resize height"
              onPointerDown={(e) => startDrag("y", e)}
              title="Drag vertikal untuk ubah tinggi"
              className="group absolute inset-x-4 -bottom-2.5 z-30 flex h-4 cursor-ns-resize touch-none items-center justify-center"
            >
              <span className="h-1.5 w-12 rounded-full bg-[#0a3e6d]/40 transition group-hover:bg-[#0a3e6d]" />
            </div>

            {/* Bottom-right corner drag handle (width + height) */}
            <div
              role="separator"
              aria-label="Drag to resize width and height"
              onPointerDown={(e) => startDrag("xy", e)}
              title="Drag untuk ubah lebar & tinggi"
              className="group absolute -bottom-2.5 -right-2.5 z-40 flex size-5 cursor-nwse-resize touch-none items-center justify-center rounded-full bg-[#0a3e6d] text-white shadow"
            >
              <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <path d="M9 4 4 9M9 7.5 7.5 9" />
              </svg>
            </div>
          </div>

          {/* Vertical height ruler */}
          <div
            aria-label={`Height ruler ${size.height} px`}
            className="relative flex w-[26px] items-center justify-center overflow-hidden rounded-r-[6px] border-l border-[#94a3b8]/60 bg-white/85 select-none"
            style={{
              height: `${size.height}px`,
              backgroundImage:
                "repeating-linear-gradient(to bottom, rgba(10,62,109,0.45) 0 1px, transparent 1px 10px), repeating-linear-gradient(to bottom, rgba(10,62,109,0.75) 0 1px, transparent 1px 50px)",
              backgroundSize: "5px 100%, 10px 100%",
              backgroundPosition: "left top, left top",
              backgroundRepeat: "no-repeat",
            }}
          >
            <span className="whitespace-nowrap rounded bg-white/95 px-1 py-0.5 font-mono text-[10px] font-semibold leading-none text-[#0a3e6d] [writing-mode:vertical-rl]">
              {size.height} px
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
