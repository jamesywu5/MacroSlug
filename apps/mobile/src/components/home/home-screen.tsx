import { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { SymbolView } from 'expo-symbols'

import { BottomTabInset, Spacing } from '@/constants/theme'
import type { DailyTotalsRow, DailyTotalsView } from '@/features/daily-log/totals-view'
import type { DiningHallId } from '@/lib/food/types'

import { DINING_HALLS } from './dining-halls'
import { ArrowRightIcon, HeartIcon } from './icons'
import PhotoCard from './photo-card'
import { radius, shadow, spacing, useHomeColors, type HomeColors } from './theme'

type Props = {
  name: string
  /** Today's totals against the saved goals, or `null` while loading. */
  macros: DailyTotalsView | null
  onOpenSettings?: () => void
  onOpenDailyIntake?: () => void
  onOpenMenu?: () => void
  onOpenDiningHall?: (id: DiningHallId) => void
}

const COLLAPSED_HALL_COUNT = 2

function greetingFor(date: Date) {
  const h = date.getHours()
  if (h < 12) return 'Good Morning'
  if (h < 18) return 'Good Afternoon'
  return 'Good Evening'
}

function formatShortDate(date: Date) {
  // e.g. "Wed Oct 22"
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '')
}

/**
 * The current time. On web the page is first rendered on the server, so the
 * time is filled in after loading; otherwise the server and browser render
 * different greetings and React reports a hydration error.
 */
function useNow() {
  const [now, setNow] = useState<Date | null>(() => (Platform.OS === 'web' ? null : new Date()))
  useEffect(() => setNow(new Date()), [])
  return now
}

export default function HomeScreen({
  name,
  macros,
  onOpenSettings,
  onOpenDailyIntake,
  onOpenMenu,
  onOpenDiningHall,
}: Props) {
  const insets = useSafeAreaInsets()
  const c = useHomeColors()
  const styles = useMemo(() => makeStyles(c), [c])
  const now = useNow()
  const [favorites, setFavorites] = useState<Set<string>>(new Set(['Oakes/RCC', 'Cowell/Stevenson']))
  const [showAllHalls, setShowAllHalls] = useState(false)

  const halls = showAllHalls ? DINING_HALLS : DINING_HALLS.slice(0, COLLAPSED_HALL_COUNT)

  const toggleFavorite = (id: string) =>
    setFavorites((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        // Clear the status bar on top and the native tab bar on the bottom. On web
        // the tab bar floats over the top of the page instead, so leave room for it
        // (same offset as the Menu tab) or it covers the settings button.
        {
          paddingTop: Platform.OS === 'web' ? Spacing.six + Spacing.five : insets.top + 16,
          paddingBottom: insets.bottom + BottomTabInset + 32,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <StatusBar style="auto" />
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>{now ? greetingFor(now) : 'Welcome back'}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
        </View>
        <Pressable onPress={onOpenSettings} accessibilityRole="button" accessibilityLabel="Settings" accessibilityHint="Opens settings" hitSlop={10}>
          <SymbolView name={{ ios: 'gearshape', android: 'settings', web: 'settings' }} tintColor={c.text} size={24} />
        </Pressable>
      </View>

      {/* Daily intake hero */}
      <View style={styles.block}>
        <PhotoCard height={170} fallbackColor="#2F4A2A" onPress={onOpenDailyIntake} accessibilityLabel="Open daily intake">
          <View style={styles.bottomLeft} pointerEvents="none">
            <Text style={styles.heroDate}>{now ? formatShortDate(now) : 'Today'}</Text>
            <Text style={styles.heroTitle}>Daily Intake</Text>
          </View>
        </PhotoCard>
      </View>

      {/* Today's macros */}
      <SectionHeader title="Today's Macros" onPress={onOpenDailyIntake} accessibilityLabel="Open daily intake" styles={styles} c={c} />
      <View style={styles.block}>
        <View style={styles.macroGrid}>
          {(macros?.rows ?? PLACEHOLDER_ROWS).map((row) => (
            <MacroTile key={row.nutrient} row={row} loading={!macros} onPress={onOpenDailyIntake} styles={styles} />
          ))}
        </View>
        {macros && macros.entryCount === 0 && (
          <Text style={styles.macroHint}>Nothing logged yet today. Tap + Add to Log on the Menu.</Text>
        )}
      </View>

      {/* Dining halls */}
      <SectionHeader title="Dining Halls" onPress={onOpenMenu} accessibilityLabel="Open the menu" styles={styles} c={c} />
      {halls.map((hall) => {
        const fav = favorites.has(hall.id)
        return (
          <View key={hall.id} style={styles.hallCard}>
            <PhotoCard
              height={216}
              image={hall.image}
              imagePosition={hall.focus}
              fallbackColor={hall.fallbackColor}
              onPress={() => onOpenDiningHall?.(hall.id)}
              accessibilityLabel={`${hall.name} dining hall`}
              accessibilityHint="Opens this dining hall's menu"
            >
              <Pressable
                onPress={() => toggleFavorite(hall.id)}
                accessibilityRole="button"
                accessibilityLabel={fav ? `Remove ${hall.name} from favorites` : `Add ${hall.name} to favorites`}
                hitSlop={10}
                style={styles.heart}
              >
                <HeartIcon size={34} color={fav ? c.heart : 'rgba(255,255,255,0.85)'} />
              </Pressable>
              <View style={styles.bottomLeft} pointerEvents="none">
                <Text style={styles.hallName}>{hall.name}</Text>
                <Text style={styles.hallSub}>See today&apos;s menu</Text>
              </View>
            </PhotoCard>
          </View>
        )
      })}

      {DINING_HALLS.length > COLLAPSED_HALL_COUNT && (
        <Pressable
          onPress={() => setShowAllHalls((v) => !v)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.moreButton, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.moreText}>{showAllHalls ? 'Less' : 'More'}</Text>
        </Pressable>
      )}
    </ScrollView>
  )
}

type Styles = ReturnType<typeof makeStyles>

/** Shown while today's totals load, so the layout doesn't jump. */
const PLACEHOLDER_ROWS: DailyTotalsRow[] = (
  [
    ['calories', 'Calories', 'kcal'],
    ['protein', 'Protein', 'g'],
    ['carbohydrate', 'Carbs', 'g'],
    ['fat', 'Fat', 'g'],
  ] as const
).map(([nutrient, label, unit]) => ({
  nutrient,
  label,
  unit,
  consumedText: '—',
  goal: null,
  goalText: 'No goal set',
  remainingText: null,
  progress: null,
  status: 'no-goal',
}))

function MacroTile({
  row,
  loading,
  onPress,
  styles,
}: {
  row: DailyTotalsRow
  loading: boolean
  onPress?: () => void
  styles: Styles
}) {
  const unit = row.unit === 'kcal' ? ' kcal' : row.unit
  const goalLine = loading ? ' ' : row.goal === null ? 'No goal set' : `of ${row.goalText}${unit}`
  const over = row.status === 'over'
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        loading
          ? `${row.label} loading`
          : `${row.label}: ${row.consumedText}${unit}${row.goal === null ? ', no goal set' : ` of ${row.goalText}${unit}`}${
              row.remainingText ? `, ${row.remainingText}` : ''
            }`
      }
      style={({ pressed }) => [styles.macroTile, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <Text style={styles.macroLabel}>{row.label}</Text>
      <Text style={styles.macroValue} numberOfLines={1}>
        {row.consumedText}
        <Text style={styles.macroUnit}>{row.consumedText === '—' ? '' : unit}</Text>
      </Text>
      <Text style={styles.macroGoal} numberOfLines={1}>
        {goalLine}
      </Text>
      <View style={styles.track}>
        {row.progress !== null && (
          <View style={[styles.fill, over && styles.fillOver, { width: `${Math.round(row.progress * 100)}%` }]} />
        )}
      </View>
    </Pressable>
  )
}

function SectionHeader({
  title,
  onPress,
  accessibilityLabel,
  styles,
  c,
}: {
  title: string
  onPress?: () => void
  accessibilityLabel: string
  styles: Styles
  c: HomeColors
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} hitSlop={10}>
        <ArrowRightIcon size={24} color={c.text} />
      </Pressable>
    </View>
  )
}

function makeStyles(c: HomeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.background,
    },
    content: {
      paddingHorizontal: spacing.screen,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      marginBottom: 20,
    },
    greeting: {
      fontSize: 14,
      color: c.textMuted,
      marginBottom: 6,
    },
    name: {
      fontSize: 21,
      fontWeight: '700',
      color: c.text,
    },
    block: {
      marginBottom: spacing.section,
    },
    bottomLeft: {
      marginTop: 'auto',
    },
    heroDate: {
      color: c.white,
      fontSize: 16,
      fontWeight: '600',
      marginBottom: 6,
    },
    heroTitle: {
      color: c.white,
      fontSize: 16,
      fontWeight: '600',
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: c.text,
    },
    macroGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    macroTile: {
      flexBasis: '46%',
      flexGrow: 1,
      borderRadius: radius.tile,
      backgroundColor: c.tile,
      borderWidth: c.background === '#000000' ? 1 : 0,
      borderColor: c.border,
      padding: 14,
      gap: 2,
      ...shadow,
    },
    macroLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: c.textMuted,
    },
    macroValue: {
      fontSize: 24,
      fontWeight: '700',
      color: c.text,
    },
    macroUnit: {
      fontSize: 14,
      fontWeight: '500',
      color: c.textMuted,
    },
    macroGoal: {
      fontSize: 12,
      color: c.textMuted,
      marginBottom: 8,
    },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      borderRadius: 3,
      backgroundColor: c.accent,
    },
    fillOver: {
      backgroundColor: c.over,
    },
    macroHint: {
      fontSize: 13,
      color: c.textMuted,
      marginTop: 12,
    },
    hallCard: {
      marginBottom: 22,
    },
    heart: {
      alignSelf: 'flex-start',
      marginTop: -2,
      marginLeft: 12,
    },
    hallName: {
      color: c.white,
      fontSize: 19,
      fontWeight: '400',
      marginBottom: 4,
    },
    hallSub: {
      color: c.white,
      fontSize: 14,
      fontWeight: '700',
    },
    moreButton: {
      height: 64,
      borderRadius: radius.pill,
      backgroundColor: c.button,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 6,
    },
    moreText: {
      color: c.buttonText,
      fontSize: 16,
      fontWeight: '600',
    },
  })
}
