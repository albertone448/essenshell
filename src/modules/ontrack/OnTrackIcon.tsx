import Svg, { Path } from 'react-native-svg';

export interface OnTrackIconProps {
  size?: number;
  color?: string;
}

/** Custom monochrome SVG icon for OnTrack (viewBox 24x24, inherits theme color). */
export function OnTrackIcon({ size = 24, color = 'currentColor' }: OnTrackIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2.18 11.33 L3.06 10.42 A1.09 1.09 0 0 1 3.84 10.09 L7.31 10.09 A0.81 0.81 0 0 1 7.88 10.33 L9.29 11.74 A0.08 0.08 0 0 1 9.29 11.85 L5.85 15.07 A0.43 0.43 0 0 1 5.26 15.07 L2.2 12.18 A0.6 0.6 0 0 1 2.18 11.33 Z M6.32 15.85 L15.67 7.3 A2.12 2.12 0 0 1 17.1 6.75 L21.24 6.75 A0.76 0.76 0 0 1 22 7.51 L22 7.98 A0.16 0.16 0 0 1 21.95 8.1 L20.63 9.42 A0.33 0.33 0 0 1 20.4 9.52 L16.85 9.52 A1.09 1.09 0 0 0 16.09 9.82 L8.74 16.89 A1.25 1.25 0 0 1 6.98 16.86 L6.31 16.16 A0.22 0.22 0 0 1 6.32 15.85 Z"
        fill={color}
      />
    </Svg>
  );
}
