import { Image, type ImageContentPosition, type ImageProps } from 'expo-image'
import { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { colors, radius } from './theme'

type Props = {
  image?: ImageProps['source']
  /** Shown behind the content when no image is provided yet. */
  fallbackColor?: string
  /** Which part of the photo to keep in view when it's cropped to fit, e.g. { top: '60%', left: '50%' }. */
  imagePosition?: ImageContentPosition
  height: number
  onPress?: () => void
  accessibilityLabel?: string
  accessibilityHint?: string
  /**
   * Drawn on top of the photo. Taps pass through to the card unless a child
   * handles them itself (like the favorite heart), so give text
   * `pointerEvents="none"`.
   */
  children: ReactNode
}

/**
 * Rounded photo card with a dark gradient at the bottom so white text stays readable.
 *
 * The tap target sits behind the content instead of wrapping it, so the card
 * can contain its own buttons. (On web, a button inside a button is invalid
 * HTML and breaks the page.)
 */
export default function PhotoCard({ image, fallbackColor = '#3A3F5C', imagePosition = 'center', height, onPress, accessibilityLabel, accessibilityHint, children }: Props) {
  return (
    <View style={[styles.card, { height, backgroundColor: fallbackColor }]}>
      {image && (
        <Image
          source={image}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={imagePosition}
          transition={150}
          accessible={false}
        />
      )}
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100" pointerEvents="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.35" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.65" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#fade)" />
      </Svg>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
      />
      <View style={styles.content} pointerEvents="box-none">
        {children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.black,
  },
  pressed: {
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  content: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 20,
  },
})
