export function canAddItem(itemCount: number, maxItems: number): boolean {
  return itemCount < maxItems;
}

export function appendItemWithinLimit<T>(
  items: T[],
  createItem: () => T,
  maxItems: number,
): T[] {
  return canAddItem(items.length, maxItems) ? [...items, createItem()] : items;
}

export function isCompleteItemSet(validItemCount: number, itemCount: number, maxItems: number): boolean {
  return itemCount > 0 && itemCount <= maxItems && validItemCount === itemCount;
}
