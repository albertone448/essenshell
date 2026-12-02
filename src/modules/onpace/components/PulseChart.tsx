import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { tokens, useTheme } from '@/core/theme';
import { type PulseSeries } from '@/modules/onpace/utils/pulseUtils';
import { AppText } from '@/shared/ui';

export interface PulseChartProps {
  series: PulseSeries;
  /** Exact width of the days grid (1..D) so each point centers directly over its matrix column. */
  gridWidth: number;
  height?: number;
}

const PADDING_Y = 12;

/**
 * Absolute-count daily pulse chart (0..N) drawn with react-native-svg,
 * aligned pixel-for-pixel to the HabitMatrix columns below.
 */
export function PulseChart({ series, gridWidth, height = 108 }: PulseChartProps) {
  const { colors } = useTheme();
  const daysCount = series.points.length;

  if (gridWidth <= 0 || daysCount === 0) {
    return <View style={{ height }} />;
  }

  const colWidth = gridWidth / daysCount;
  const usableHeight = Math.max(24, height - PADDING_Y * 2);
  const maxVal = Math.max(series.maxCount, 1);

  const toY = (val: number) => PADDING_Y + usableHeight - (val / maxVal) * usableHeight;

  const activePoints = series.points.filter((p) => !p.isFuture);
  const coords = activePoints.map((p) => ({
    x: (p.dayIndex + 0.5) * colWidth,
    y: toY(p.count),
    dayNumber: p.dayNumber,
    count: p.count,
  }));

  const polylineStr = coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const midVal = Math.round(maxVal / 2);

  return (
    <View style={[styles.container, { width: gridWidth, height }]}>
      <Svg width={gridWidth} height={height}>
        {/* Horizontal subtle reference lines: max, mid, 0 */}
        <Line
          x1={0}
          y1={toY(maxVal)}
          x2={gridWidth}
          y2={toY(maxVal)}
          stroke={colors['border-subtle']}
          strokeWidth={1}
          strokeDasharray="3,3"
        />
        {midVal > 0 && midVal < maxVal ? (
          <Line
            x1={0}
            y1={toY(midVal)}
            x2={gridWidth}
            y2={toY(midVal)}
            stroke={colors['border-subtle']}
            strokeWidth={1}
            strokeOpacity={0.5}
          />
        ) : null}
        <Line
          x1={0}
          y1={toY(0)}
          x2={gridWidth}
          y2={toY(0)}
          stroke={colors['border-subtle']}
          strokeWidth={1}
        />

        {coords.length >= 2 ? (
          <Polyline
            points={polylineStr}
            fill="none"
            stroke={colors.brand}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}

        {coords.map((pt) => (
          <Circle
            key={pt.dayNumber}
            cx={pt.x}
            cy={pt.y}
            r={pt.count > 0 ? 3.5 : 2}
            fill={pt.count > 0 ? colors.brand : colors['border-strong']}
          />
        ))}
      </Svg>
    </View>
  );
}

/** Fixed left Y-axis column accompanying PulseChart (shows max, mid, 0). */
export function PulseChartYAxis({
  maxCount,
  width,
  height = 108,
}: {
  maxCount: number;
  width: number;
  height?: number;
}) {
  const safeMax = Math.max(maxCount, 1);
  return (
    <View style={[styles.yAxis, { width, height }]}>
      <AppText variant="caption" tone="tertiary">
        Pulso ({safeMax})
      </AppText>
      <AppText variant="caption" tone="tertiary">
        0
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  yAxis: {
    justifyContent: 'space-between',
    paddingVertical: tokens.space['2'],
    paddingRight: tokens.space['2'],
  },
});
