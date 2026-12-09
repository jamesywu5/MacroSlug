import {
  prepareFoodLogEntry,
  prepareLogEntry,
  sanitizeLogEntry,
  toLocalDateString,
  type DailyLogEntry,
} from './entries';
import type { DailyLog } from './storage-core';

function readEntry(value: unknown): DailyLogEntry {
  if (!value || typeof value !== 'object' || !('id' in value)) {
    throw new Error('Invalid daily log entry from the API.');
  }
  const id = value.id;
  const entry = sanitizeLogEntry({ ...value, id: typeof id === 'number' ? String(id) : id });
  if (!entry) throw new Error('Invalid daily log entry from the API.');
  return entry;
}

export function createAccountDailyLog(
  baseUrl: string | undefined,
  getToken: () => Promise<string>,
  request: typeof fetch = fetch,
): DailyLog {
  async function call(path: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', body?: object) {
    if (!baseUrl) throw new Error('EXPO_PUBLIC_API_URL must be configured for account logs.');
    const headers = new Headers({ Authorization: `Bearer ${await getToken()}` });
    if (body) headers.set('Content-Type', 'application/json');
    const response = await request(`${baseUrl.replace(/\/$/, '')}/api/log-entries${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`Daily log request failed (${response.status}).`);
    return response;
  }

  return {
    async loadEntriesForDate(date = toLocalDateString(new Date())) {
      const response = await call(`?date=${encodeURIComponent(date)}`, 'GET');
      const { entries } = await response.json();
      return entries.map(readEntry);
    },
    async addFoodToLog(food, quantity) {
      const entry = prepareFoodLogEntry(food, quantity, toLocalDateString(new Date()));
      const response = await call('', 'POST', entry);
      return readEntry((await response.json()).entry);
    },
    async addItemsToLog(items) {
      if (items.length === 0) return [];
      const date = toLocalDateString(new Date());
      const entries = items.map((item) => prepareLogEntry(item, date));
      const response = await call('/batch', 'POST', { entries });
      const result = await response.json();
      return result.entries.map(readEntry);
    },
    async updateEntryQuantity(id, quantity) {
      const response = await call(`/${encodeURIComponent(id)}`, 'PATCH', { serving_quantity: quantity });
      return readEntry((await response.json()).entry);
    },
    async removeLogEntry(id) {
      await call(`/${encodeURIComponent(id)}`, 'DELETE');
    },
  };
}
