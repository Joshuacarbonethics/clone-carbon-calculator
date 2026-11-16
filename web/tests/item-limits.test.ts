import { describe, expect, it, vi } from "vitest";
import {
  appendItemWithinLimit,
  canAddItem,
  isCompleteItemSet,
} from "@/src/features/calculator/components/itemLimits";
import { LIMITS } from "@/src/lib/schema";

describe("category item limits", () => {
  const max = LIMITS.itemsPerScope.max;

  it("allows item 50 but prevents an attempted item 51", () => {
    expect(canAddItem(max - 1, max)).toBe(true);
    expect(canAddItem(max, max)).toBe(false);

    const items = Array.from({ length: max }, (_, index) => index);
    const createItem = vi.fn(() => max);
    expect(appendItemWithinLimit(items, createItem, max)).toBe(items);
    expect(createItem).not.toHaveBeenCalled();
  });

  it("never treats an over-limit category as complete", () => {
    expect(isCompleteItemSet(max, max, max)).toBe(true);
    expect(isCompleteItemSet(max + 1, max + 1, max)).toBe(false);
  });
});
