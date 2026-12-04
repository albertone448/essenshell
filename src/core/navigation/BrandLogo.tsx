import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { tokens, useSeason, useTheme, type SeasonId } from '@/core/theme';
import { AppText } from '@/shared/ui';

// Exact monogram A+E v2 paths shared across base and all 5 seasonal SVGs (viewBox="127 -157 562 585").
const PATH_A =
  'M128.74 416.84 L381.99 74.60 A86 86 0 0 1 516.33 69.68 L591.53 157.13 A9 9 0 0 1 584.71 172.00 L416.94 172.00 A6 6 0 0 0 412.12 174.43 L226.58 425.16 A7 7 0 0 1 220.95 428.00 L134.37 428.00 A7 7 0 0 1 128.74 416.84 Z';
const PATH_E =
  'M455.14 225.00 L632.94 225.00 A14 14 0 0 1 644.20 230.67 L687.68 289.43 A6 6 0 0 1 682.86 299.00 L453.50 299.00 A28.5 28.5 0 0 0 425.00 327.50 L425.00 327.50 A28.5 28.5 0 0 0 453.50 356.00 L664.19 356.00 A12 12 0 0 1 673.84 375.14 L637.72 423.95 A10 10 0 0 1 629.68 428.00 L375.08 428.00 A44 44 0 0 1 339.71 357.83 L427.81 238.78 A34 34 0 0 1 455.14 225.00 Z';

const SVG_VIEWBOX = '127 -157 562 585';
const SVG_RATIO = 585 / 562;
const BASE_MONOGRAM_RATIO = 359 / 562;

function SeasonalOverlay({ season }: { season: SeasonId }) {
  switch (season) {
    case 'newyear':
      return (
        <>
          <Path
            d="M292 42 Q303 81 342 92 Q303 103 292 142 Q281 103 242 92 Q281 81 292 42 Z"
            fill="#C0902F"
          />
          <Path
            d="M205 164 Q211.16 185.84 233 192 Q211.16 198.16 205 220 Q198.84 198.16 177 192 Q198.84 185.84 205 164 Z"
            fill="#C0902F"
          />
          <Path
            d="M618 50 Q625.48 76.52 652 84 Q625.48 91.48 618 118 Q610.52 91.48 584 84 Q610.52 76.52 618 50 Z"
            fill="#C0902F"
          />
        </>
      );
    case 'costarica':
      return (
        <>
          <Path
            d="M230.46 232.31 L325.63 103.69 A5 5 0 0 0 324.59 96.7 L318.16 91.94 A5 5 0 0 0 311.17 92.99 L215.99 221.6 A5 5 0 0 0 217.04 228.59 L223.47 233.35 A5 5 0 0 0 230.46 232.31 Z"
            fill="#1D4ED8"
          />
          <Path
            d="M215.99 221.6 L311.17 92.99 A5 5 0 0 0 310.12 85.99 L303.69 81.23 A5 5 0 0 0 296.7 82.28 L201.52 210.89 A5 5 0 0 0 202.57 217.89 L209 222.65 A5 5 0 0 0 215.99 221.6 Z"
            fill="#FFFFFF"
          />
          <Path
            d="M201.52 210.89 L296.7 82.28 A5 5 0 0 0 295.65 75.28 L274.75 59.82 A5 5 0 0 0 267.76 60.86 L172.58 189.48 A5 5 0 0 0 173.63 196.47 L194.53 211.94 A5 5 0 0 0 201.52 210.89 Z"
            fill="#DC2626"
          />
          <Path
            d="M172.58 189.48 L267.76 60.86 A5 5 0 0 0 266.71 53.87 L260.28 49.11 A5 5 0 0 0 253.29 50.16 L158.11 178.77 A5 5 0 0 0 159.16 185.76 L165.59 190.52 A5 5 0 0 0 172.58 189.48 Z"
            fill="#FFFFFF"
          />
          <Path
            d="M158.11 178.77 L253.29 50.16 A5 5 0 0 0 252.24 43.16 L245.81 38.4 A5 5 0 0 0 238.82 39.45 L143.64 168.06 A5 5 0 0 0 144.69 175.06 L151.12 179.82 A5 5 0 0 0 158.11 178.77 Z"
            fill="#1D4ED8"
          />
        </>
      );
    case 'birthday':
      return (
        <>
          <Path
            d="M385.16 43.05 L488.29 26.72 A9 9 0 0 0 494.45 12.96 L424.33 -96.07 A9 9 0 0 0 408.06 -93.49 L375.05 31.87 A9 9 0 0 0 385.16 43.05 Z"
            fill="#C0902F"
          />
          <Path
            d="M390.39 -125.12 A21 21 0 1 0 432.39 -125.12 A21 21 0 1 0 390.39 -125.12 Z"
            fill="#D65A4A"
          />
        </>
      );
    case 'halloween':
      return (
        <>
          <Path
            d="M364.6 20.69 L563.25 48.6 A11.7 11.7 0 0 0 576.46 38.65 L576.82 36.07 A11.7 11.7 0 0 0 566.87 22.86 L368.22 -5.06 A11.7 11.7 0 0 0 355 4.9 L354.64 7.47 A11.7 11.7 0 0 0 364.6 20.69 Z"
            fill="#D2691E"
          />
          <Path
            d="M424.53 -5.22 L508.29 6.55 A9 9 0 0 0 517.81 -5.91 L471.86 -113.03 A9 9 0 0 0 455.22 -112.8 L417.42 -17.45 A9 9 0 0 0 424.53 -5.22 Z"
            fill="#D2691E"
          />
        </>
      );
    case 'christmas':
      return (
        <>
          <Path
            d="M377.97 38.64 L511.44 29.31 A17.1 17.1 0 0 0 527.3 11.06 L527.04 7.27 A17.1 17.1 0 0 0 508.79 -8.6 L375.31 0.73 A17.1 17.1 0 0 0 359.45 18.98 L359.71 22.78 A17.1 17.1 0 0 0 377.97 38.64 Z"
            fill="#C4553F"
          />
          <Path
            d="M390.48 -12.36 L506.52 -20.47 A10 10 0 0 0 513.79 -24.4 L540.84 -60.07 A10 10 0 0 0 535.71 -75.7 L436.25 -105.06 A10 10 0 0 0 424.84 -100.6 L381.19 -27.46 A10 10 0 0 0 390.48 -12.36 Z"
            fill="#C4553F"
          />
          <Path
            d="M537.15 -78.28 A22 22 0 1 0 581.15 -78.28 A22 22 0 1 0 537.15 -78.28 Z"
            fill="#C4553F"
          />
        </>
      );
    case 'default':
    default:
      return null;
  }
}

export interface BrandLogoProps {
  variant?: 'horizontal' | 'isotype';
  /** Base width of the A+E monogram in px; defaults to 38 (horizontal) or 36 (isotype). */
  monogramWidth?: number;
}

/**
 * Renders the Essenshell A+E v2 vector monogram (with active seasonal overlay)
 * preserving the exact A+E base width and baseline alignment across all variants.
 */
export function BrandLogo({ variant = 'horizontal', monogramWidth }: BrandLogoProps) {
  const { colors } = useTheme();
  const { season } = useSeason();

  const width = monogramWidth ?? (variant === 'horizontal' ? 38 : 36);
  const svgHeight = Math.round(width * SVG_RATIO);
  const baseHeight = Math.round(width * BASE_MONOGRAM_RATIO);
  const headroom = svgHeight - baseHeight;

  const isotype = (
    <View
      accessibilityLabel="Essenshell"
      style={[styles.isotypeBox, { width, height: baseHeight, marginTop: headroom }]}
    >
      <Svg width={width} height={svgHeight} viewBox={SVG_VIEWBOX} style={{ marginTop: -headroom }}>
        <Path d={PATH_A} fill={colors.brand} />
        <Path d={PATH_E} fill={colors.brand} />
        <SeasonalOverlay season={season} />
      </Svg>
    </View>
  );

  if (variant === 'isotype') {
    return isotype;
  }

  return (
    <View style={styles.horizontalRow} accessibilityLabel="Essenshell">
      {isotype}
      <AppText
        variant="title-3"
        style={[
          styles.wordmark,
          {
            color: colors['text-primary'],
            marginTop: headroom,
          },
        ]}
      >
        essenshell
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  isotypeBox: {
    overflow: 'visible',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  horizontalRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: tokens.space['2'],
    overflow: 'visible',
  },
  wordmark: {
    fontSize: 19,
    lineHeight: 22,
    letterSpacing: -0.4,
    paddingBottom: 1,
  },
});
