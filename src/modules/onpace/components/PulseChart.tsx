import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Polyline } from 'react-native-svg';

import { tokens, useTheme } from '@/core/theme';
import { type PulseSeries } from '@/modules/onpace/utils/pulseUtils';
import { AppText } from '@/shared/ui';

export interface PulseChartProps {
  series: PulseSeries;
  /** Exact width of the days grid (1..D) so each point centers directly over its matrix column. */
  gridWidth: number;
  height?: number;
}

export const PULSE_CHART_HEIGHT = 120;
const PADDING_TOP = 14;
const PADDING_BOTTOM = 12;

function getYAxisLevels(maxVal: number): number[] {
  const safeMax = Math.max(maxVal, 1);
  if (safeMax <= 6) {
    return Array.from({ length: safeMax + 1 }, (_, i) => i);
  }
  const mid = Math.round(safeMax / 2);
  return [0, mid, safeMax];
}

function levelToY(val: number, maxVal: number, height: number): number {
  const safeMax = Math.max(maxVal, 1);
  const usableHeight = Math.max(24, height - PADDING_TOP - PADDING_BOTTOM);
  return PADDING_TOP + usableHeight - (val / safeMax) * usableHeight;
}

/**
 * Absolute-count daily pulse chart (0..N) drawn with react-native-svg,
 * aligned pixel-for-pixel to the HabitMatrix columns below.
 * Includes integer guide lines, soft area fill (0.12 opacity), and circular nodes.
 */
export function PulseChart({ series, gridWidth, height = PULSE_CHART_HEIGHT }: PulseChartProps) {
  const { colors } = useTheme();
  const daysCount = series.points.length;

  if (gridWidth <= 0 || daysCount === 0) {
    return <View style={{ height }} />;
  }

  const colWidth = gridWidth / daysCount;
  const maxVal = Math.max(series.maxCount, 1);
  const toY = (val: number) => levelToY(val, maxVal, height);

  const guideLevels = getYAxisLevels(maxVal);
  const activePoints = series.points.filter((p) => !p.isFuture);
  const coords = activePoints.map((p) => ({
    x: (p.dayIndex + 0.5) * colWidth,
    y: toY(p.count),
    dayNumber: p.dayNumber,
    count: p.count,
  }));

  const polylineStr = coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const baseY = toY(0);
  const areaPolygonStr =
    coords.length >= 2
      ? `${coords[0].x.toFixed(1)},${baseY.toFixed(1)} ${polylineStr} ${coords[coords.length - 1].x.toFixed(1)},${baseY.toFixed(1)}`
      : '';

  // Subtle step path showing each day's real active-habit ceiling only when it varies mid-month.
  const ceilingStepPath = series.hasVariableCeiling
    ? series.points
        .map((pt, index) => {
          const xLeft = index * colWidth;
          const xRight = (index + 1) * colWidth;
          const y = toY(pt.activeHabitsCount);
          if (index === 0) {
            return `M ${xLeft.toFixed(1)} ${y.toFixed(1)} L ${xRight.toFixed(1)} ${y.toFixed(1)}`;
          }
          return `L ${xLeft.toFixed(1)} ${y.toFixed(1)} L ${xRight.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ')
    : '';

  return (
    <View style={[styles.container, { width: gridWidth, height }]}>
      <Svg width={gridWidth} height={height}>
        {/* Horizontal subtle reference lines aligned with integer levels */}
        {guideLevels.map((level) => {
          const y = toY(level);
          const isZero = level === 0;
          return (
            <Line
              key={level}
              x1={0}
              y1={y}
              x2={gridWidth}
              y2={y}
              stroke={colors['border-subtle']}
              strokeWidth={1}
              strokeOpacity={isZero ? 0.9 : 0.55}
              strokeDasharray={isZero ? undefined : '3,3'}
            />
          );
        })}

        {/* Subtle stepped ceiling line when daily active-habit count varies across the month */}
        {ceilingStepPath ? (
          <Path
            d={ceilingStepPath}
            fill="none"
            stroke={colors['border-strong']}
            strokeWidth={1.25}
            strokeOpacity={0.55}
            strokeDasharray="4,3"
          />
        ) : null}

        {/* Soft area fill under the pulse line */}
        {areaPolygonStr ? (
          <Polygon points={areaPolygonStr} fill={colors.brand} fillOpacity={0.12} />
        ) : null}

        {/* Continuous pulse line */}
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

        {/* Circular nodes centered over each day column */}
        {coords.map((pt) => (
          <Circle
            key={pt.dayNumber}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill={pt.count > 0 ? colors.brand : colors.surface}
            stroke={pt.count > 0 ? colors.brand : colors['border-strong']}
            strokeWidth={pt.count > 0 ? 0 : 1.5}
          />
        ))}
      </Svg>
    </View>
  );
}

/** Fixed left Y-axis column accompanying PulseChart with integer labels aligned to guide lines. */
export function PulseChartYAxis({
  maxCount,
  width,
  height = PULSE_CHART_HEIGHT,
}: {
  maxCount: number;
  width: number;
  height?: number;
}) {
  const safeMax = Math.max(maxCount, 1);
  const levels = getYAxisLevels(safeMax);

  return (
    <View style={[styles.yAxis, { width, height }]}>
      <View style={styles.yTitleWrap}>
        <AppText variant="caption" tone="tertiary">
          PULSO
        </AppText>
      </View>
      {levels.map((level) => {
        const y = levelToY(level, safeMax, height);
        return (
          <View key={level} style={[styles.yTick, { top: y - 7 }]}>
            <AppText variant="caption" tone="tertiary" style={styles.yTickText}>
              {level}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  yAxis: {
    position: 'relative',
    paddingRight: tokens.space['2'],
  },
  yTitleWrap: {
    position: 'absolute',
    left: 0,
    top: 2,
  },
  yTick: {
    position: 'absolute',
    right: tokens.space['2'],
    height: 14,
    justifyContent: 'center',
  },
  yTickText: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'right',
  },
});
