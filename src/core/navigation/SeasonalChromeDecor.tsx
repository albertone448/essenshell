import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { useSeason, useTheme } from '@/core/theme';

export interface SeasonalChromeDecorProps {
  surface:
    | 'sidebar-top'
    | 'sidebar-divider'
    | 'sidebar-bottom'
    | 'rail-top'
    | 'rail-bottom'
    | 'home-header';
}

/**
 * Subtle geometric vector ambient ornaments for the navigation chrome and Home header.
 * Always non-interactive (`pointerEvents="none"`), clean strokes (1.5–1.75), low opacity.
 */
export function SeasonalChromeDecor({ surface }: SeasonalChromeDecorProps) {
  const { season } = useSeason();
  const { colors, isDark } = useTheme();

  if (season === 'default') {
    return null;
  }

  const baseOpacity = isDark ? 0.34 : 0.26;
  const strokeColor = colors.brand;

  if (surface === 'sidebar-top') {
    switch (season) {
      case 'christmas':
        return (
          <View pointerEvents="none" style={styles.topRightCorner}>
            <Svg width={72} height={64} viewBox="0 0 72 64">
              {/* Geometric 6-point snowflake 1 */}
              <Line
                x1={50}
                y1={8}
                x2={50}
                y2={30}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
              <Line
                x1={40.5}
                y1={13.5}
                x2={59.5}
                y2={24.5}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
              <Line
                x1={59.5}
                y1={13.5}
                x2={40.5}
                y2={24.5}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
              <Circle cx={50} cy={19} r={2.2} fill={strokeColor} fillOpacity={baseOpacity} />
              {/* Smaller snowflake 2 */}
              <Line
                x1={26}
                y1={36}
                x2={26}
                y2={48}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
                strokeLinecap="round"
              />
              <Line
                x1={20.8}
                y1={39}
                x2={31.2}
                y2={45}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
                strokeLinecap="round"
              />
              <Line
                x1={31.2}
                y1={39}
                x2={20.8}
                y2={45}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
                strokeLinecap="round"
              />
              {/* Warm red accent dot */}
              <Circle cx={61} cy={42} r={2} fill="#C4553F" fillOpacity={baseOpacity + 0.08} />
            </Svg>
          </View>
        );
      case 'halloween':
        return (
          <View pointerEvents="none" style={styles.topRightCorner}>
            <Svg width={78} height={70} viewBox="0 0 78 70">
              {/* Minimalist geometric corner cobweb */}
              <Line
                x1={78}
                y1={0}
                x2={14}
                y2={0}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Line
                x1={78}
                y1={0}
                x2={24}
                y2={28}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Line
                x1={78}
                y1={0}
                x2={46}
                y2={54}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Line
                x1={78}
                y1={0}
                x2={78}
                y2={64}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Path
                d="M54 0 Q57 12 64 18 Q71 23 78 24"
                fill="none"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.9}
              />
              <Path
                d="M34 0 Q40 20 53 31 Q64 40 78 42"
                fill="none"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.75}
              />
              {/* Tiny geometric bat silhouette */}
              <Path
                d="M16 50 L21 47 L24 49 L27 47 L32 50 L27 52 L24 54 L21 52 Z"
                fill="#D2691E"
                fillOpacity={baseOpacity + 0.08}
              />
            </Svg>
          </View>
        );
      case 'costarica':
        return (
          <>
            {/* Clean thin Costa Rica tricolor top strip */}
            <View pointerEvents="none" style={styles.topTricolorBar}>
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
              <View style={[styles.tricolorBand, { flex: 2, backgroundColor: '#DC2626' }]} />
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
            </View>
            {/* Minimal geometric farol (lantern) line-art */}
            <View pointerEvents="none" style={styles.topRightCornerFarol}>
              <Svg width={36} height={44} viewBox="0 0 36 44">
                <Line
                  x1={18}
                  y1={2}
                  x2={18}
                  y2={9}
                  stroke={strokeColor}
                  strokeWidth={1.5}
                  strokeOpacity={baseOpacity}
                  strokeLinecap="round"
                />
                <Path
                  d="M10 15 L18 9 L26 15 L24 32 L12 32 Z"
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={1.5}
                  strokeOpacity={baseOpacity}
                  strokeLinejoin="round"
                />
                <Line
                  x1={11}
                  y1={21}
                  x2={25}
                  y2={21}
                  stroke="#DC2626"
                  strokeWidth={1.5}
                  strokeOpacity={baseOpacity + 0.06}
                />
                <Circle cx={18} cy={26} r={2} fill="#C0902F" fillOpacity={baseOpacity + 0.1} />
              </Svg>
            </View>
          </>
        );
      case 'newyear':
        return (
          <View pointerEvents="none" style={styles.topRightCorner}>
            <Svg width={68} height={58} viewBox="0 0 68 58">
              <Path
                d="M48 8 Q50.5 16.5 59 19 Q50.5 21.5 48 30 Q45.5 21.5 37 19 Q45.5 16.5 48 8 Z"
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.12}
              />
              <Path
                d="M27 28 Q28.8 34.2 35 36 Q28.8 37.8 27 44 Q25.2 37.8 19 36 Q25.2 34.2 27 28 Z"
                fill={strokeColor}
                fillOpacity={baseOpacity}
              />
              <Path
                d="M56 38 Q57.2 42.2 61 43.4 Q57.2 44.6 56 48.8 Q54.8 44.6 51 43.4 Q54.8 42.2 56 38 Z"
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.05}
              />
            </Svg>
          </View>
        );
      case 'birthday':
        return (
          <View pointerEvents="none" style={styles.topRightCorner}>
            <Svg width={70} height={58} viewBox="0 0 70 58">
              <Rect
                x={46}
                y={10}
                width={6}
                height={6}
                rx={1}
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.1}
                transform="rotate(25 49 13)"
              />
              <Rect
                x={28}
                y={22}
                width={5}
                height={5}
                rx={1}
                fill="#D65A4A"
                fillOpacity={baseOpacity + 0.08}
                transform="rotate(-18 30 24)"
              />
              <Circle cx={58} cy={28} r={2.5} fill="#3B82F6" fillOpacity={baseOpacity + 0.08} />
              <Rect
                x={42}
                y={36}
                width={5}
                height={5}
                rx={1}
                fill={strokeColor}
                fillOpacity={baseOpacity}
                transform="rotate(40 44 38)"
              />
              <Circle cx={22} cy={42} r={2} fill="#C0902F" fillOpacity={baseOpacity + 0.06} />
            </Svg>
          </View>
        );
      default:
        return null;
    }
  }

  if (surface === 'sidebar-divider') {
    switch (season) {
      case 'christmas':
        return (
          <View pointerEvents="none" style={styles.dividerRight}>
            <Svg width={28} height={24} viewBox="0 0 28 24">
              {/* Subtle hanging sphere + mini gift accent */}
              <Line
                x1={14}
                y1={0}
                x2={14}
                y2={6}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Circle
                cx={14}
                cy={13}
                r={6}
                fill="none"
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.12}
              />
              <Line
                x1={9}
                y1={13}
                x2={19}
                y2={13}
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.05}
              />
            </Svg>
          </View>
        );
      case 'halloween':
        return (
          <View pointerEvents="none" style={styles.dividerRight}>
            <Svg width={26} height={22} viewBox="0 0 26 22">
              {/* Minimal geometric pumpkin outline */}
              <Path
                d="M13 4 L14.5 7"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
              <Circle
                cx={13}
                cy={13}
                r={6}
                fill="none"
                stroke="#D2691E"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.12}
              />
              <Path
                d="M13 7 Q10 13 13 19 Q16 13 13 7"
                fill="none"
                stroke="#D2691E"
                strokeWidth={1.3}
                strokeOpacity={baseOpacity + 0.06}
              />
            </Svg>
          </View>
        );
      case 'costarica':
        return (
          <View pointerEvents="none" style={styles.dividerTricolor}>
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
            <View style={[styles.tricolorBand, { flex: 2, backgroundColor: '#DC2626' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
          </View>
        );
      default:
        return null;
    }
  }

  if (surface === 'sidebar-bottom') {
    switch (season) {
      case 'christmas':
        return (
          <View pointerEvents="none" style={styles.bottomRightCorner}>
            <Svg width={64} height={46} viewBox="0 0 64 46">
              {/* Minimal geometric gift box */}
              <Rect
                x={38}
                y={22}
                width={18}
                height={15}
                rx={2}
                fill="none"
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.1}
              />
              <Line
                x1={47}
                y1={22}
                x2={47}
                y2={37}
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.1}
              />
              <Line
                x1={38}
                y1={28}
                x2={56}
                y2={28}
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.1}
              />
              <Path
                d="M47 22 Q43 16 40 19 Q42 22 47 22 Q52 22 54 19 Q51 16 47 22"
                fill="none"
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.1}
              />
              {/* Small lower snowflake */}
              <Line
                x1={22}
                y1={28}
                x2={22}
                y2={38}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
                strokeLinecap="round"
              />
              <Line
                x1={17.7}
                y1={30.5}
                x2={26.3}
                y2={35.5}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
                strokeLinecap="round"
              />
              <Line
                x1={26.3}
                y1={30.5}
                x2={17.7}
                y2={35.5}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
                strokeLinecap="round"
              />
            </Svg>
          </View>
        );
      case 'halloween':
        return (
          <View pointerEvents="none" style={styles.bottomRightCorner}>
            <Svg width={66} height={54} viewBox="0 0 66 54">
              {/* Opposite bottom-right geometric corner cobweb */}
              <Line
                x1={66}
                y1={54}
                x2={16}
                y2={54}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.9}
              />
              <Line
                x1={66}
                y1={54}
                x2={28}
                y2={28}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.9}
              />
              <Line
                x1={66}
                y1={54}
                x2={50}
                y2={12}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.9}
              />
              <Path
                d="M44 54 Q47 43 54 38 Q60 34 66 33"
                fill="none"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.8}
              />
              <Path
                d="M28 54 Q34 38 45 28 Q55 20 66 18"
                fill="none"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.65}
              />
              {/* Small warm-orange bat accent */}
              <Path
                d="M14 26 L18 24 L20 25.5 L22 24 L26 26 L22 27.5 L20 29 L18 27.5 Z"
                fill="#D2691E"
                fillOpacity={baseOpacity + 0.08}
              />
            </Svg>
          </View>
        );
      case 'costarica':
        return (
          <>
            <View pointerEvents="none" style={styles.bottomRightCorner}>
              <Svg width={36} height={40} viewBox="0 0 36 40">
                <Line
                  x1={18}
                  y1={4}
                  x2={18}
                  y2={10}
                  stroke={strokeColor}
                  strokeWidth={1.5}
                  strokeOpacity={baseOpacity}
                  strokeLinecap="round"
                />
                <Path
                  d="M11 16 L18 10 L25 16 L23 30 L13 30 Z"
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={1.5}
                  strokeOpacity={baseOpacity}
                  strokeLinejoin="round"
                />
                <Line
                  x1={12}
                  y1={21}
                  x2={24}
                  y2={21}
                  stroke="#1D4ED8"
                  strokeWidth={1.5}
                  strokeOpacity={baseOpacity + 0.08}
                />
                <Circle cx={18} cy={25.5} r={1.8} fill="#C0902F" fillOpacity={baseOpacity + 0.1} />
              </Svg>
            </View>
            <View pointerEvents="none" style={styles.bottomTricolorBar}>
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
              <View style={[styles.tricolorBand, { flex: 2, backgroundColor: '#DC2626' }]} />
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
              <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
            </View>
          </>
        );
      case 'newyear':
        return (
          <View pointerEvents="none" style={styles.bottomRightCorner}>
            <Svg width={58} height={46} viewBox="0 0 58 46">
              <Path
                d="M42 12 Q44.2 19.8 52 22 Q44.2 24.2 42 32 Q39.8 24.2 32 22 Q39.8 19.8 42 12 Z"
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.1}
              />
              <Path
                d="M22 26 Q23.4 30.6 28 32 Q23.4 33.4 22 38 Q20.6 33.4 16 32 Q20.6 30.6 22 26 Z"
                fill={strokeColor}
                fillOpacity={baseOpacity}
              />
            </Svg>
          </View>
        );
      case 'birthday':
        return (
          <View pointerEvents="none" style={styles.bottomRightCorner}>
            <Svg width={64} height={44} viewBox="0 0 64 44">
              <Rect
                x={44}
                y={16}
                width={5.5}
                height={5.5}
                rx={1}
                fill="#D65A4A"
                fillOpacity={baseOpacity + 0.1}
                transform="rotate(28 46 18)"
              />
              <Circle cx={30} cy={28} r={2.3} fill="#C0902F" fillOpacity={baseOpacity + 0.1} />
              <Rect
                x={48}
                y={30}
                width={5}
                height={5}
                rx={1}
                fill="#3B82F6"
                fillOpacity={baseOpacity + 0.08}
                transform="rotate(-22 50 32)"
              />
              <Rect
                x={18}
                y={18}
                width={4.5}
                height={4.5}
                rx={1}
                fill={strokeColor}
                fillOpacity={baseOpacity}
                transform="rotate(35 20 20)"
              />
            </Svg>
          </View>
        );
      default:
        return null;
    }
  }

  if (surface === 'rail-bottom') {
    switch (season) {
      case 'costarica':
        return (
          <View pointerEvents="none" style={styles.bottomTricolorBar}>
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
            <View style={[styles.tricolorBand, { flex: 2, backgroundColor: '#DC2626' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
          </View>
        );
      case 'christmas':
        return (
          <View pointerEvents="none" style={styles.railBottomCorner}>
            <Svg width={22} height={22} viewBox="0 0 22 22">
              <Rect
                x={6}
                y={8}
                width={10}
                height={9}
                rx={1.5}
                fill="none"
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.1}
              />
              <Line
                x1={11}
                y1={8}
                x2={11}
                y2={17}
                stroke="#C4553F"
                strokeWidth={1.5}
                strokeOpacity={baseOpacity + 0.1}
              />
            </Svg>
          </View>
        );
      case 'halloween':
        return (
          <View pointerEvents="none" style={styles.railBottomCorner}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Line
                x1={24}
                y1={24}
                x2={8}
                y2={16}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Line
                x1={24}
                y1={24}
                x2={16}
                y2={6}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Path
                d="M12 24 Q15 16 24 13"
                fill="none"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.8}
              />
            </Svg>
          </View>
        );
      case 'newyear':
        return (
          <View pointerEvents="none" style={styles.railBottomCorner}>
            <Svg width={22} height={22} viewBox="0 0 22 22">
              <Path
                d="M13 4 Q14.3 9.2 19 10.5 Q14.3 11.8 13 17 Q11.7 11.8 7 10.5 Q11.7 9.2 13 4 Z"
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.1}
              />
            </Svg>
          </View>
        );
      case 'birthday':
        return (
          <View pointerEvents="none" style={styles.railBottomCorner}>
            <Svg width={24} height={20} viewBox="0 0 24 20">
              <Rect
                x={12}
                y={8}
                width={4.5}
                height={4.5}
                rx={1}
                fill="#D65A4A"
                fillOpacity={baseOpacity + 0.1}
                transform="rotate(24 14 10)"
              />
              <Circle cx={7} cy={14} r={2} fill="#C0902F" fillOpacity={baseOpacity + 0.08} />
            </Svg>
          </View>
        );
      default:
        return null;
    }
  }

  if (surface === 'rail-top') {
    switch (season) {
      case 'costarica':
        return (
          <View pointerEvents="none" style={styles.topTricolorBar}>
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
            <View style={[styles.tricolorBand, { flex: 2, backgroundColor: '#DC2626' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
            <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
          </View>
        );
      case 'christmas':
        return (
          <View pointerEvents="none" style={styles.railCorner}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Line
                x1={14}
                y1={4}
                x2={14}
                y2={16}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
              <Line
                x1={8.8}
                y1={7}
                x2={19.2}
                y2={13}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
              <Line
                x1={19.2}
                y1={7}
                x2={8.8}
                y2={13}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
                strokeLinecap="round"
              />
            </Svg>
          </View>
        );
      case 'halloween':
        return (
          <View pointerEvents="none" style={styles.railCorner}>
            <Svg width={28} height={28} viewBox="0 0 28 28">
              <Line
                x1={28}
                y1={0}
                x2={8}
                y2={12}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Line
                x1={28}
                y1={0}
                x2={18}
                y2={24}
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity}
              />
              <Path
                d="M15 0 Q18 10 28 14"
                fill="none"
                stroke={strokeColor}
                strokeWidth={1.5}
                strokeOpacity={baseOpacity * 0.85}
              />
            </Svg>
          </View>
        );
      case 'newyear':
        return (
          <View pointerEvents="none" style={styles.railCorner}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path
                d="M15 4 Q16.5 9.5 22 11 Q16.5 12.5 15 18 Q13.5 12.5 8 11 Q13.5 9.5 15 4 Z"
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.12}
              />
            </Svg>
          </View>
        );
      case 'birthday':
        return (
          <View pointerEvents="none" style={styles.railCorner}>
            <Svg width={26} height={22} viewBox="0 0 26 22">
              <Rect
                x={14}
                y={4}
                width={5}
                height={5}
                rx={1}
                fill="#C0902F"
                fillOpacity={baseOpacity + 0.1}
                transform="rotate(20 16 6)"
              />
              <Circle cx={8} cy={14} r={2.2} fill="#D65A4A" fillOpacity={baseOpacity + 0.08} />
            </Svg>
          </View>
        );
      default:
        return null;
    }
  }

  // surface === 'home-header'
  switch (season) {
    case 'christmas':
      return (
        <View pointerEvents="none" style={styles.inlineAccent}>
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Line
              x1={9}
              y1={2}
              x2={9}
              y2={16}
              stroke="#C4553F"
              strokeWidth={1.5}
              strokeOpacity={baseOpacity + 0.25}
              strokeLinecap="round"
            />
            <Line
              x1={3}
              y1={5.5}
              x2={15}
              y2={12.5}
              stroke="#C4553F"
              strokeWidth={1.5}
              strokeOpacity={baseOpacity + 0.25}
              strokeLinecap="round"
            />
            <Line
              x1={15}
              y1={5.5}
              x2={3}
              y2={12.5}
              stroke="#C4553F"
              strokeWidth={1.5}
              strokeOpacity={baseOpacity + 0.25}
              strokeLinecap="round"
            />
          </Svg>
        </View>
      );
    case 'newyear':
      return (
        <View pointerEvents="none" style={styles.inlineAccent}>
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Path
              d="M9 1 Q10.6 7.4 17 9 Q10.6 10.6 9 17 Q7.4 10.6 1 9 Q7.4 7.4 9 1 Z"
              fill="#C0902F"
              fillOpacity={baseOpacity + 0.3}
            />
          </Svg>
        </View>
      );
    case 'birthday':
      return (
        <View pointerEvents="none" style={styles.inlineAccent}>
          <Svg width={20} height={18} viewBox="0 0 20 18">
            <Rect
              x={3}
              y={5}
              width={5}
              height={5}
              rx={1}
              fill="#C0902F"
              fillOpacity={baseOpacity + 0.3}
              transform="rotate(25 5 7)"
            />
            <Circle cx={14} cy={6} r={2.5} fill="#D65A4A" fillOpacity={baseOpacity + 0.3} />
            <Rect
              x={11}
              y={11}
              width={4.5}
              height={4.5}
              rx={1}
              fill={strokeColor}
              fillOpacity={baseOpacity + 0.25}
              transform="rotate(-15 13 13)"
            />
          </Svg>
        </View>
      );
    case 'costarica':
      return (
        <View pointerEvents="none" style={styles.homeTricolorPill}>
          <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
          <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
          <View style={[styles.tricolorBand, { flex: 2, backgroundColor: '#DC2626' }]} />
          <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#FFFFFF' }]} />
          <View style={[styles.tricolorBand, { flex: 1, backgroundColor: '#1D4ED8' }]} />
        </View>
      );
    case 'halloween':
      return (
        <View pointerEvents="none" style={styles.inlineAccent}>
          <Svg width={20} height={16} viewBox="0 0 20 16">
            <Path
              d="M2 8 L7 5 L10 7 L13 5 L18 8 L13 10 L10 12 L7 10 Z"
              fill="#D2691E"
              fillOpacity={baseOpacity + 0.25}
            />
          </Svg>
        </View>
      );
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  topRightCorner: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 0,
  },
  topRightCornerFarol: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 0,
  },
  railCorner: {
    position: 'absolute',
    top: 2,
    right: 0,
    zIndex: 0,
  },
  topTricolorBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    flexDirection: 'row',
    opacity: 0.72,
    zIndex: 1,
  },
  bottomRightCorner: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    zIndex: 0,
  },
  railBottomCorner: {
    position: 'absolute',
    bottom: 4,
    right: 2,
    zIndex: 0,
  },
  bottomTricolorBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    flexDirection: 'row',
    opacity: 0.72,
    zIndex: 1,
  },
  dividerTricolor: {
    position: 'absolute',
    top: -1,
    left: 0,
    right: 0,
    height: 2,
    flexDirection: 'row',
    opacity: 0.6,
  },
  tricolorBand: {
    height: '100%',
  },
  dividerRight: {
    position: 'absolute',
    top: 0,
    right: 8,
    zIndex: 0,
  },
  inlineAccent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeTricolorPill: {
    width: 24,
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
    opacity: 0.85,
  },
});
