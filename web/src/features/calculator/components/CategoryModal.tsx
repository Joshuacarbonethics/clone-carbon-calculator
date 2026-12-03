import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Modes } from "../state";
import { useToast } from "./Toast";

const CATEGORY_OPTIONS = [
  { key: "ground", label: "Land Travel", icon: "/figma/car-16.svg" },
  { key: "flight", label: "Air Travel", icon: "/figma/plane-16.svg" },
  { key: "hotel", label: "Hotel Stays", icon: "/figma/bed-16.svg" },
] as const;

interface Props {
  value: Modes;
  onSave: (modes: Modes) => void;
  onClose: () => void;
}

export function CategoryModal({ value, onSave, onClose }: Props) {
  const [pending, setPending] = useState<Modes>(value);
  const [error, setError] = useState("");
  const { showToast, dismissToast } = useToast();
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
      showToast("Please select at least one category");
      return;
    }
    setError("");
    dismissToast();
    onSave(pending);
  }

  return (
    <div
      className="modal-backdrop-enter no-scrollbar absolute inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(52,64,84,0.6)] px-[var(--f-shell-px)] py-[calc(4px_+_20_*_var(--hpx))] micro-widget:py-[4px]"
      data-testid="category-modal-backdrop"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-modal-title"
        className="modal-panel-enter my-auto flex max-h-[calc(100dvh-6px-42*var(--hpx))] w-full max-w-[382px] flex-col overflow-hidden rounded-[var(--f-modal-r)] bg-[#0a3e6d] shadow-[0_20px_48px_rgba(10,62,109,0.28)] landscape-ui:max-w-[620px] nano-short:max-h-none micro-widget:max-w-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between rounded-t-[var(--f-modal-r)] bg-[#0a3e6d] px-[calc(10px_+_14_*_var(--wpx))] py-[calc(3px_+_17_*_var(--hpx))] text-[#fdfdfd] micro-widget:px-[8px] micro-widget:py-[3px]">
          <div className="flex max-w-[291px] flex-col gap-[4px] landscape-ui:max-w-none landscape-ui:pr-4">
            <h2 id="category-modal-title" className="text-[length:var(--f-modal-h2)] font-medium leading-[1.35] text-[#fdfdfd]">
              Choose category
            </h2>
            <p className="text-[length:var(--f-label-fs)] font-light leading-[var(--f-label-lh)] tracking-[0.36px] text-[#fdfdfd]/90 ultra-short:hidden">
              Choose the activity categories that apply to you to calculate your carbon footprint.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close category selection"
            onClick={onClose}
            className="relative -mr-[calc(4_*_var(--tpx))] inline-flex size-[var(--f-modal-close-btn)] shrink-0 cursor-pointer items-center justify-center rounded-full outline-none transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <Image src="/figma/modal-close.svg" alt="" width={24} height={24} unoptimized className="size-[var(--f-modal-close-svg)]" />
          </button>
        </div>

        <div className="custom-scrollbar flex min-h-0 w-full flex-1 flex-col items-end gap-[calc(4px_+_20_*_var(--hpx))] overflow-y-auto rounded-[var(--f-modal-r)] bg-white px-[calc(8px_+_16_*_var(--wpx))] py-[calc(4px_+_20_*_var(--hpx))] micro-widget:gap-[4px] micro-widget:px-[6px] micro-widget:py-[5px]">
          <fieldset className="grid w-full grid-cols-1 gap-[calc(3px_+_9_*_var(--hpx))] border-0 p-0 landscape-ui:grid-cols-3 landscape-ui:gap-[calc(6px_+_6_*_var(--wpx))] micro-widget:grid-cols-1 micro-widget:gap-[3px]">
            <legend className="sr-only">Travel categories</legend>
            {CATEGORY_OPTIONS.map((option) => (
              <label
                key={option.key}
                className={`flex w-full cursor-pointer items-center gap-[calc(8px_+_4_*_var(--tpx))] rounded-[calc(8px_+_2_*_var(--tpx))] border px-[calc(8px_+_8_*_var(--wpx))] py-[var(--f-modal-opt-p)] transition focus-within:border-[#0a3e6d] focus-within:ring-2 focus-within:ring-navy/15 landscape-ui:relative landscape-ui:flex-col landscape-ui:items-start landscape-ui:gap-[calc(6px_+_6_*_var(--hpx))] micro-widget:static micro-widget:flex-row micro-widget:items-center micro-widget:gap-[5px] micro-widget:px-[6px] ${
                  pending[option.key]
                    ? "border-[#0a3e6d] bg-[#f8fcff] shadow-[0_1px_3px_rgba(10,62,109,0.08)]"
                    : "border-[#e0e0e0] bg-white hover:border-[#0a3e6d]/45 hover:bg-[#f8fcff]/40"
                }`}
              >
                <span className="flex size-[var(--f-modal-opt-box)] flex-none items-center justify-center rounded-[calc(6px_+_2_*_var(--tpx))] bg-[#eaf6fd] p-[calc(4px_+_4_*_var(--tpx))] micro-widget:p-[2px]">
                  <Image src={option.icon} alt="" width={16} height={16} unoptimized className="size-[var(--f-modal-opt-svg)]" />
                </span>
                <span className="flex-1 text-[length:var(--f-modal-opt-fs)] font-medium leading-[1.4] text-[#403b3c] landscape-ui:flex-initial micro-widget:flex-1">
                  {option.label}
                </span>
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
                  className={`flex size-[calc(14px_+_2_*_var(--tpx))] flex-none items-center justify-center rounded-[4px] border transition-colors landscape-ui:absolute landscape-ui:right-[calc(8px_+_6_*_var(--wpx))] landscape-ui:top-[calc(8px_+_6_*_var(--hpx))] micro-widget:static ${
                    pending[option.key]
                      ? "border-[#0a3e6d] bg-[#eaf6fd]"
                      : "border-[#d0d5dd] bg-white"
                  }`}
                >
                  {pending[option.key] && (
                    <Image src="/figma/checkbox-check.svg" alt="" width={12} height={12} unoptimized className="size-[calc(10px_+_2_*_var(--tpx))]" />
                  )}
                </span>
              </label>
            ))}
          </fieldset>

          {error && <p role="alert" className="-mt-1.5 self-start text-[length:var(--f-label-fs)] font-semibold text-coral-700">{error}</p>}

          <button
            type="button"
            onClick={save}
            className="min-h-[var(--f-modal-save-h)] shrink-0 cursor-pointer rounded-[var(--f-cta-r)] bg-[#0a3e6d] px-[calc(14px_+_6_*_var(--wpx))] py-[calc(3px_+_5_*_var(--hpx))] text-[length:var(--f-add-fs)] font-semibold leading-[1.35] tracking-[0.2px] text-white transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 landscape-ui:min-w-[calc(84px_+_36_*_var(--wpx))] micro-widget:w-full micro-widget:min-w-0 micro-widget:py-[2px]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

