import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { View } from "react-native";

import { GlassSurface } from "@/components/ui/GlassSurface";
import { cn } from "@/core/utils/cn";

/** Rows in display order: fragments are opened, empty slots (`cond ? <Row/> : null`) are skipped. */
export function flattenRows(children: ReactNode): ReactElement[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement(child)) return [];
    if (child.type === Fragment) return flattenRows((child.props as { children?: ReactNode }).children);
    return [child];
  });
}

/**
 * Card of rows split by hairline dividers. The card's border is painted behind its content, so rows
 * are clipped one pixel inside it: an opaque row (a swipe row) can never hide the border, and a plain
 * row never shows stray edge lines.
 */
export function GroupCard({ children, inset = true }: { children: ReactNode; inset?: boolean }) {
  const rows = flattenRows(children);
  return (
    <GlassSurface variant="card">
      <View style={{ margin: 1, borderRadius: 21, borderCurve: "circular", overflow: "hidden" }}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 ? <View className={cn("h-px bg-divider", inset && "mx-4")} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </GlassSurface>
  );
}
