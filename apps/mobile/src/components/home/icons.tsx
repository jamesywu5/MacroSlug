import Svg, { Path } from 'react-native-svg'
import { colors } from './theme'

type IconProps = { size?: number; color?: string }

export function HeartIcon({ size = 24, color = colors.iconInactive }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 21.2l-1.4-1.3C5.5 15.3 2 12.1 2 8.2 2 5 4.5 2.5 7.6 2.5c1.8 0 3.5.8 4.4 2.1.9-1.3 2.6-2.1 4.4-2.1C19.5 2.5 22 5 22 8.2c0 3.9-3.5 7.1-8.6 11.7z"
        fill={color}
      />
    </Svg>
  )
}

export function ArrowRightIcon({ size = 24, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3.5 12h17" />
      <Path d="M14 5.5 20.5 12 14 18.5" />
    </Svg>
  )
}
