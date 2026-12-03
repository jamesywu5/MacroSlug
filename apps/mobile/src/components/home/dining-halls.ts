import type { ImageContentPosition } from 'expo-image'

import type { DiningHallId } from '@/lib/food/types'

export type DiningHall = {
  /** Same id the Menu tab filters by, so tapping a card opens that hall's menu. */
  id: DiningHallId
  name: string
  /** A bundled photo, from require(). */
  image: number
  /** The part of the photo to keep in view when the card crops it (the building, or the tables and people). */
  focus: ImageContentPosition
  /** Shown while the photo loads. */
  fallbackColor: string
}

export const DINING_HALLS: DiningHall[] = [
  {
    id: 'Oakes/RCC',
    name: 'RCC / Oakes',
    image: require('@/assets/images/home/oakes-rcc.jpg'),
    focus: { left: '32%', top: '30%' },
    fallbackColor: '#3E4470',
  },
  {
    id: 'Cowell/Stevenson',
    name: 'Cowell / Stevenson',
    image: require('@/assets/images/home/cowell-stevenson.jpg'),
    focus: { left: '50%', top: '68%' },
    fallbackColor: '#4F5A3A',
  },
  {
    id: 'Crown/Merrill',
    name: 'Crown / Merrill',
    image: require('@/assets/images/home/crown-merrill.jpg'),
    focus: { left: '50%', top: '62%' },
    fallbackColor: '#5A4A3A',
  },
  {
    id: 'Porter/Kresge',
    name: 'Porter / Kresge',
    image: require('@/assets/images/home/porter-kresge.jpg'),
    focus: { left: '50%', top: '66%' },
    fallbackColor: '#3A5458',
  },
  {
    id: 'Nine/Ten',
    name: 'College Nine / John R. Lewis',
    image: require('@/assets/images/home/nine-jrl.jpg'),
    focus: { left: '50%', top: '62%' },
    fallbackColor: '#53405E',
  },
]
