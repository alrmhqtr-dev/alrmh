import Svg, { G, Path } from 'react-native-svg';
import { colors } from '@/theme/tokens';
import { LOGO_ASPECT, LOGO_PATHS, LOGO_VIEWBOX } from '@/theme/logo-paths';

export function Logo({ width = 260, color = colors.burgundy }: { width?: number; color?: string }) {
  return (
    <Svg width={width} height={width / LOGO_ASPECT} viewBox={LOGO_VIEWBOX} accessibilityRole="image" accessibilityLabel="الرمح ALRMH">
      <G fill={color}>
        {LOGO_PATHS.map((d, i) => (
          <Path key={i} d={d} />
        ))}
      </G>
    </Svg>
  );
}
