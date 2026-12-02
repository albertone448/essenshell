import Svg, { Path } from 'react-native-svg';

export interface OnPaceIconProps {
  size?: number;
  color?: string;
}

/** Custom monochrome SVG icon for OnPace (viewBox 24x24, inherits theme color). */
export function OnPaceIcon({ size = 24, color = 'currentColor' }: OnPaceIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.52 7.58 L14.93 19.67 A0.5 0.5 0 0 0 15.4 20 L16.4 20 A0.5 0.5 0 0 0 16.9 19.5 L16.9 18.39 A0.26 0.26 0 0 0 16.64 18.13 L16.62 18.13 A0.37 0.37 0 0 1 16.26 17.88 L11.32 4.33 A0.5 0.5 0 0 0 10.85 4 L9.25 4 A0.5 0.5 0 0 0 8.78 4.33 L3.87 17.8 A0.5 0.5 0 0 1 3.4 18.13 L2.5 18.13 A0.5 0.5 0 0 0 2 18.63 L2 19.5 A0.5 0.5 0 0 0 2.5 20 L4.7 20 A0.5 0.5 0 0 0 5.17 19.67 L9.58 7.58 A0.5 0.5 0 0 1 10.52 7.58 Z M18.75 16 L21.25 16 A0.75 0.75 0 0 1 22 16.75 L22 19.25 A0.75 0.75 0 0 1 21.25 20 L18.75 20 A0.75 0.75 0 0 1 18 19.25 L18 16.75 A0.75 0.75 0 0 1 18.75 16 Z"
        fill={color}
      />
    </Svg>
  );
}
