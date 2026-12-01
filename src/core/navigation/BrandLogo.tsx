import { Image, type ImageStyle } from 'react-native';

import { tokens, useTheme } from '@/core/theme';

const HORIZONTAL_LIGHT = require('../../../assets/brand/logos/essenshell-horizontal-1024.png');
const HORIZONTAL_DARK = require('../../../assets/brand/logos/essenshell-horizontal-inverse-2048.png');
const ISOTYPE_LIGHT = require('../../../assets/brand/logos/essenshell-isotype-512.png');
const ISOTYPE_DARK = require('../../../assets/brand/logos/essenshell-isotype-ivory-1024.png');

const HORIZONTAL_HEIGHT = tokens.space['8'];
const HORIZONTAL_WIDTH = Math.round(HORIZONTAL_HEIGHT * (1024 / 244));

const ISOTYPE_HEIGHT = tokens.space['6'];
const ISOTYPE_WIDTH = Math.round(ISOTYPE_HEIGHT * (512 / 355));

export interface BrandLogoProps {
  variant?: 'horizontal' | 'isotype';
}

/** Renders the Essenshell logo or isotype matching the active light or dark theme. */
export function BrandLogo({ variant = 'horizontal' }: BrandLogoProps) {
  const { isDark } = useTheme();

  const source =
    variant === 'horizontal'
      ? isDark
        ? HORIZONTAL_DARK
        : HORIZONTAL_LIGHT
      : isDark
        ? ISOTYPE_DARK
        : ISOTYPE_LIGHT;

  const sizeStyle: ImageStyle =
    variant === 'horizontal'
      ? { width: HORIZONTAL_WIDTH, height: HORIZONTAL_HEIGHT }
      : { width: ISOTYPE_WIDTH, height: ISOTYPE_HEIGHT };

  return (
    <Image source={source} resizeMode="contain" accessibilityLabel="Essenshell" style={sizeStyle} />
  );
}
