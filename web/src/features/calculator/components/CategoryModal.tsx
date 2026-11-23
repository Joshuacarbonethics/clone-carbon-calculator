import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Modes } from "../state";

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
      className="modal-backdrop-enter absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[rgba(52,64,84,0.6)] px-[24px] py-6 landscape-ui:px-[32px] landscape-short:py-3"
      data-testid="category-modal-backdrop"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-modal-title"
        className="modal-panel-enter my-auto w-full max-w-[382px] rounded-[20px] bg-[#0a3e6d] landscape-ui:max-w-[620px]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between rounded-t-[20px] bg-[#0a3e6d] p-[24px] text-[#fdfdfd] landscape-ui:px-[24px] landscape-ui:py-[18px] landscape-short:py-[14px]">
          <div className="flex max-w-[291px] flex-col gap-[4px] landscape-ui:max-w-none landscape-ui:pr-4">
            <h2 id="category-modal-title" className="text-[16px] font-medium leading-[24px] text-[#fdfdfd]">
              Choose category
            </h2>
            <p className="text-[12px] font-light leading-[16px] tracking-[0.36px] text-[#fdfdfd]">
              Choose the activity categories that apply to you to calculate your carbon footprint.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close category selection"
            onClick={onClose}
            className="relative size-[24px] shrink-0 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <Image src="/figma/modal-close.svg" alt="" width={24} height={24} unoptimized className="size-[24px]" />
          </button>
        </div>

        <div className="flex w-full flex-col items-end gap-[30px] rounded-[20px] bg-white p-[24px] landscape-ui:gap-[20px] landscape-short:gap-[14px] landscape-short:p-[18px]">
          <fieldset className="grid w-full grid-cols-1 gap-[16px] border-0 p-0 landscape-ui:grid-cols-3 landscape-ui:gap-[12px]">
            <legend className="sr-only">Travel categories</legend>
            {CATEGORY_OPTIONS.map((option) => (
              <label
                key={option.key}
                className={`flex w-full cursor-pointer items-center gap-[12px] rounded-[10px] border p-[16px] transition focus-within:border-[#0a3e6d] focus-within:ring-2 focus-within:ring-navy/15 landscape-ui:relative landscape-ui:flex-col landscape-ui:items-start landscape-ui:gap-[12px] landscape-short:p-[12px] ${
                  pending[option.key]
                    ? "border-[#e0e0e0] bg-white landscape-ui:border-[#0a3e6d] landscape-ui:bg-[#f8fcff]"
                    : "border-[#e0e0e0] bg-white"
                }`}
              >
                <span className="flex size-[32px] flex-none items-center justify-center rounded-[8px] bg-[#eaf6fd] p-[8px]">
                  <Image src={option.icon} alt="" width={16} height={16} unoptimized className="size-[16px]" />
                </span>
                <span className="flex-1 text-[14px] font-medium leading-[22px] text-[#403b3c] landscape-ui:flex-initial">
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
                  className={`flex size-[16px] flex-none items-center justify-center rounded-[4px] border transition-colors landscape-ui:absolute landscape-ui:right-[14px] landscape-ui:top-[14px] landscape-short:right-[12px] landscape-short:top-[12px] ${
                    pending[option.key]
                      ? "border-[#0a3e6d] bg-[#eaf6fd]"
                      : "border-[#d0d5dd] bg-white"
                  }`}
                >
                  {pending[option.key] && (
                    <Image src="/figma/checkbox-check.svg" alt="" width={12} height={12} unoptimized className="size-[12px]" />
                  )}
                </span>
              </label>
            ))}
          </fieldset>

          {error && <p role="alert" className="-mt-4 self-start text-[12px] font-semibold text-coral-700 landscape-ui:-mt-2">{error}</p>}

          <button
            type="button"
            onClick={save}
            className="cursor-pointer rounded-[10px] bg-[#0a3e6d] px-[15px] py-[8px] text-[12px] font-semibold leading-[16px] tracking-[0.36px] text-white transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/30 landscape-ui:min-w-[110px]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

