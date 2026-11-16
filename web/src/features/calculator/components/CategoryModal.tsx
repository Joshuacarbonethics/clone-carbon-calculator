import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Modes } from "../state";

const CATEGORY_OPTIONS = [
  { key: "ground", label: "Land Travel", icon: "/5. Iconography/Map icon Blue.png" },
  { key: "flight", label: "Air Travel", icon: "/5. Iconography/Business Travel – Flights_Blue.png" },
  { key: "hotel", label: "Hotel Stays", icon: "/5. Iconography/Accomodation_Blue.png" },
] as const;

interface Props {
  value: Modes;
  onSave: (modes: Modes) => void;
  onClose: () => void;
}

export function CategoryModal({ value, onSave, onClose }: Props) {
  const [pending, setPending] = useState<Modes>(value);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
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
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function save() {
    if (!pending.ground && !pending.flight && !pending.hotel) {
      setError("Select at least one category");
      return;
    }
    setError("");
    onSave(pending);
  }

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-[#173b5d]/50 px-[18px] py-6"
      data-testid="category-modal-backdrop"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-modal-title"
        className="w-full max-w-[370px] overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex min-h-16 items-center justify-between bg-navy px-5 py-4 text-white">
          <h2 id="category-modal-title" className="text-sm font-medium">Add category</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close category selection"
            onClick={onClose}
            className="grid h-6 w-6 place-items-center rounded-full bg-white text-lg font-semibold leading-none text-navy outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <span aria-hidden>×</span>
          </button>
        </div>

        <div className="px-5 pb-6 pt-5">
          <fieldset className="space-y-3 border-0 p-0">
            <legend className="sr-only">Travel categories</legend>
            {CATEGORY_OPTIONS.map((option) => (
              <label
                key={option.key}
                className="flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border border-line bg-white px-3 py-2.5 transition focus-within:border-navy focus-within:ring-2 focus-within:ring-navy/15"
              >
                <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-frost-100">
                  <Image src={option.icon} alt="" width={19} height={19} className="h-[19px] w-[19px] object-contain" />
                </span>
                <span className="flex-1 text-sm text-label">{option.label}</span>
                <input
                  type="checkbox"
                  aria-label={option.label}
                  checked={pending[option.key]}
                  onChange={() => {
                    setPending((current) => ({ ...current, [option.key]: !current[option.key] }));
                    setError("");
                  }}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-[4px] border-[1.5px] transition-colors ${
                    pending[option.key] ? "border-navy bg-frost-100 text-navy" : "border-frost-400 bg-white text-transparent"
                  }`}
                >
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3.5 8 2.8 2.8 6.2-6.2" />
                  </svg>
                </span>
              </label>
            ))}
          </fieldset>

          {error && <p role="alert" className="mt-3 text-xs font-semibold text-coral-700">{error}</p>}

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={save}
              className="rounded-lg bg-navy px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
