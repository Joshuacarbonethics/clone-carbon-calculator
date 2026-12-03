"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ToastState {
  id: number;
  message: string;
}

interface ToastContextValue {
  toast: ToastState | null;
  showToast: (message: string) => void;
  dismissToast: () => void;
}

const NOOP = () => {};

const ToastContext = createContext<ToastContextValue>({
  toast: null,
  showToast: NOOP,
  dismissToast: NOOP,
});

const TOAST_DURATION_MS = 3200;

/**
 * Pesan ringkas untuk toast validasi tanpa menduplikasi teks error inline di bawah field.
 */
export function incompleteMessage(errors: Record<string, string | undefined>): string {
  const count = Object.values(errors).filter((msg): msg is string => Boolean(msg)).length;
  return count <= 1
    ? "Please complete 1 required field"
    : `Please complete ${count} required fields`;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (message: string) => {
      if (!message.trim()) return;
      clearTimer();
      seqRef.current += 1;
      setToast({ id: seqRef.current, message });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, TOAST_DURATION_MS);
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  return (
    <ToastContext.Provider value={{ toast, showToast, dismissToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function ToastViewport({ resetKey }: { resetKey?: string }) {
  const { toast, dismissToast } = useToast();

  useEffect(() => {
    dismissToast();
  }, [resetKey, dismissToast]);

  if (!toast) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-[calc(6px_+_10_*_var(--hpx))] z-[60] flex justify-center px-[var(--f-shell-px)] micro-widget:top-[3px] micro-widget:px-[4px]"
    >
      <button
        key={toast.id}
        type="button"
        onClick={dismissToast}
        aria-label={`Dismiss notification: ${toast.message}`}
        className="toast-pop-enter pointer-events-auto flex max-w-[min(360px,calc(100%-8px))] cursor-pointer items-center gap-[calc(6px_+_2_*_var(--wpx))] rounded-[calc(8px_+_4_*_var(--tpx))] border border-[#f5c2bf] bg-[#fff5f5] px-[calc(8px_+_6_*_var(--wpx))] py-[calc(5px_+_4_*_var(--hpx))] text-left text-[length:var(--f-label-fs)] font-medium leading-[1.3] text-[#7a1c17] shadow-[0_8px_24px_rgba(10,62,109,0.16)] transition hover:bg-[#ffebeb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-700/40 micro-widget:max-w-[calc(100%-4px)] micro-widget:gap-[4px] micro-widget:rounded-[6px] micro-widget:px-[6px] micro-widget:py-[3px] micro-widget:text-[8.5px]"
      >
        <span
          aria-hidden="true"
          className="grid size-[calc(13px_+_3_*_var(--tpx))] flex-none place-items-center rounded-full bg-coral-700 text-[9px] font-bold leading-none text-white micro-widget:size-[10px] micro-widget:text-[7px]"
        >
          !
        </span>
        <span className="line-clamp-2 min-w-0">{toast.message}</span>
      </button>
    </div>
  );
}
