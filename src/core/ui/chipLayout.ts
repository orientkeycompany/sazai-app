/** Chip as the layout sees it: a key, and optionally the rest of the chip. */
export interface LayoutChip<K extends string = string> {
  key: K;
}

/** Space around the chips when the "more" button shows: start padding, gap before it, its width and end margin. */
const CHIP_GAP = 8;
const ROW_PADDING = 20 + 20;
const ROW_CHROME = 20 + 8 + 36 + 20;

/**
 * Picks the chips shown in the row. The selected chip always stays visible. With measured widths,
 * drops chips from the end until the row fits the available width.
 */
export function splitChips<C extends LayoutChip>(
  all: C[],
  value: C["key"],
  maxVisible: number | undefined,
  widths?: Partial<Record<C["key"], number>>,
  rowWidth?: number,
): { chips: C[]; overflow: C[] } {
  if (!maxVisible || all.length < 2) return { chips: all, overflow: [] };
  const selected = all.find((c) => c.key === value);
  const pick = (n: number) => {
    const head = all.slice(0, n);
    return selected && !head.includes(selected) ? [...head.slice(0, n - 1), selected] : head;
  };
  const split = (visible: C[]) => ({ chips: visible, overflow: all.filter((c) => !visible.includes(c)) });
  const width = (list: C[]) => list.reduce((sum, c) => sum + (widths?.[c.key as C["key"]] ?? 0), 0) + CHIP_GAP * (list.length - 1);
  const measured = Boolean(rowWidth) && all.every((c) => (widths?.[c.key as C["key"]] ?? 0) > 0);
  if (!measured) return all.length <= maxVisible + 1 ? split(all) : split(pick(maxVisible));
  // Everything fits without a "more" button: show it all.
  if (all.length <= maxVisible + 1 && width(all) <= rowWidth! - ROW_PADDING) return split(all);
  const budget = rowWidth! - ROW_CHROME;
  for (let n = Math.min(maxVisible, all.length - 1); n >= 1; n -= 1) {
    const visible = pick(n);
    if (width(visible) <= budget) return split(visible);
  }
  return split(pick(1));
}
