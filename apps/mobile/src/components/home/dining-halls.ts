import { ImageSourcePropType } from 'react-native'

import type { DiningHallId } from '@/lib/food/types'

export type DiningHall = {
  /** Same id the Menu tab filters by, so tapping a card opens that hall's menu. */
  id: DiningHallId
  name: string
  image: ImageSourcePropType
  /** Shown while the photo loads. */
  fallbackColor: string
}

export const DINING_HALLS: DiningHall[] = [
  {
    id: 'Oakes/RCC',
    name: 'RCC / Oakes',
    image: require('@/assets/images/home/oakes-rcc.jpg'),
    fallbackColor: '#3E4470',
  },
  {
    id: 'Cowell/Stevenson',
    name: 'Cowell / Stevenson',
    image: require('@/assets/images/home/cowell-stevenson.jpg'),
    fallbackColor: '#4F5A3A',
  },
  {
    id: 'Crown/Merrill',
    name: 'Crown / Merrill',
    image: require('@/assets/images/home/crown-merrill.jpg'),
    fallbackColor: '#5A4A3A',
  },
  {
    id: 'Porter/Kresge',
    name: 'Porter / Kresge',
    image: require('@/assets/images/home/porter-kresge.jpg'),
    fallbackColor: '#3A5458',
  },
  {
    id: 'Nine/Ten',
    name: 'College Nine / John R. Lewis',
    image: require('@/assets/images/home/nine-jrl.jpg'),
    fallbackColor: '#53405E',
  },
]
