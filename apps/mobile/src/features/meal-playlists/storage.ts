import AsyncStorage from '@react-native-async-storage/async-storage';

import { createPlaylistStorage } from './storage-core';

const playlistStorage = createPlaylistStorage(AsyncStorage);

export const {
  loadPlaylists,
  loadPlaylist,
  createPlaylist,
  renamePlaylist,
  deletePlaylist,
  addFoodToPlaylist,
  updateItemQuantity,
  removeItem,
} = playlistStorage;
