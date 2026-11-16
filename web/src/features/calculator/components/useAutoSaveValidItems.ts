import { useEffect, useMemo, useRef } from "react";
import { isCompleteItemSet } from "./itemLimits";

/**
 * Keep the persisted category value aligned with the form's live validity.
 * Incomplete local drafts stay inside their mounted screen, while only a fully
 * valid category is exposed to the wizard and receives a completion check.
 */
export function useAutoSaveValidItems<T>(
  initialValue: readonly T[],
  validItems: readonly T[],
  itemCount: number,
  maxItems: number,
  onChange: (value: T[]) => void,
) {
  const complete = isCompleteItemSet(validItems.length, itemCount, maxItems);
  const payload = useMemo(() => complete ? validItems : [], [complete, validItems]);
  const payloadKey = JSON.stringify(payload);
  const lastSavedKey = useRef(JSON.stringify(initialValue));

  useEffect(() => {
    if (lastSavedKey.current === payloadKey) return;
    lastSavedKey.current = payloadKey;
    onChange([...payload]);
  }, [onChange, payload, payloadKey]);
}
