import { memo, useState } from "react";
import { Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { useThemeColors } from "@/features/settings/theme";

const HEIGHT = 140;

export interface Series {
  label: string;
  color: string;
  values: number[];
}

function useWidth() {
  const [width, setWidth] = useState(0);
  return [width, (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))] as const;
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <View className="flex-row flex-wrap gap-3">
      {items.map((s) => (
        <View key={s.label} className="flex-row items-center gap-1.5">
          <View style={{ backgroundColor: s.color }} className="h-2.5 w-2.5 rounded-full" />
          <Text className="font-sans text-[12px] text-muted">{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

function Axis({ labels }: { labels: string[] }) {
  if (labels.length === 0) return null;
  // First, middle and last label keep the axis legible at any range.
  const picks = labels.length < 3 ? labels : [labels[0], labels[Math.floor(labels.length / 2)], labels[labels.length - 1]];
  return (
    // The plot always runs oldest to newest left to right, so the labels must not flip in right-to-left languages.
    <View className="flex-row justify-between" style={{ direction: "ltr" }}>
      {picks.map((l, i) => (
        <Text key={`${l}-${i}`} className="font-sans text-[12px] leading-[18px] text-muted">
          {l}
        </Text>
      ))}
    </View>
  );
}

/** Multi-series line chart scaled to the largest value. */
export const LineChart = memo(function LineChart({ series, labels, summary }: { series: Series[]; labels: string[]; summary: string }) {
  const colors = useThemeColors();
  const [width, onLayout] = useWidth();
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = Math.max(1, ...series.map((s) => s.values.length));
  const x = (i: number) => (n === 1 ? width / 2 : 4 + (i / (n - 1)) * (width - 8));
  const y = (v: number) => HEIGHT - 4 - (v / max) * (HEIGHT - 12);
  const path = (values: number[]) => values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <View className="gap-2" accessible accessibilityLabel={summary}>
      <View onLayout={onLayout} style={{ height: HEIGHT }}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line key={f} x1={0} x2={width} y1={HEIGHT * f} y2={HEIGHT * f} stroke={colors.border} strokeWidth={1} />
            ))}
            {series[0] && n > 1 ? (
              <>
                <Defs>
                  <LinearGradient id="lineArea" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={series[0].color} stopOpacity={0.22} />
                    <Stop offset="1" stopColor={series[0].color} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={`${path(series[0].values)} L${x(n - 1).toFixed(1)},${HEIGHT} L0,${HEIGHT} Z`} fill="url(#lineArea)" />
              </>
            ) : null}
            {series.map((s) => (
              <Path key={s.label} d={path(s.values)} stroke={s.color} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {series.map((s) =>
              s.values.length ? (
                <Circle key={`${s.label}-end`} cx={x(s.values.length - 1)} cy={y(s.values[s.values.length - 1])} r={3.5} fill={colors.surface} stroke={s.color} strokeWidth={2} />
              ) : null,
            )}
          </Svg>
        ) : null}
      </View>
      <Axis labels={labels} />
      <Legend items={series} />
    </View>
  );
});

/** Stacked bars: one column per label, series stacked bottom-up. */
export const BarChart = memo(function BarChart({ series, labels, summary }: { series: Series[]; labels: string[]; summary: string }) {
  const [width, onLayout] = useWidth();
  const n = labels.length || 1;
  const max = Math.max(1, ...labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0)));
  const slot = width / n;
  const bar = Math.max(2, slot * 0.62);

  const rects = labels.flatMap((_, i) => {
    let base = HEIGHT;
    return series.map((s) => {
      const h = ((s.values[i] ?? 0) / max) * (HEIGHT - 6);
      base -= h;
      return h > 0 ? <Rect key={`${s.label}-${i}`} x={i * slot + (slot - bar) / 2} y={base} width={bar} height={h} rx={Math.min(3, bar / 2)} fill={s.color} /> : null;
    });
  });

  return (
    <View className="gap-2" accessible accessibilityLabel={summary}>
      <View onLayout={onLayout} style={{ height: HEIGHT }}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {rects}
          </Svg>
        ) : null}
      </View>
      <Axis labels={labels} />
      {series.length > 1 ? <Legend items={series} /> : null}
    </View>
  );
});

/** Horizontal share bar, e.g. the sentiment split. */
export function ShareBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <View className="gap-2">
      <View className="h-3 flex-row overflow-hidden rounded-full bg-field">
        {total > 0 ? parts.map(({ label, value: flex, color }) => <View key={label} style={{ flex, backgroundColor: color }} />) : null}
      </View>
      <Legend items={parts.map((p) => ({ label: `${p.label} ${total ? Math.round((p.value / total) * 100) : 0}%`, color: p.color }))} />
    </View>
  );
}
