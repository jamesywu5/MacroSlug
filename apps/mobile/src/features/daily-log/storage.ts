import AsyncStorage from '@react-native-async-storage/async-storage';

import { createDailyLogStorage } from './storage-core';

export const guestDailyLog = createDailyLogStorage(AsyncStorage);
