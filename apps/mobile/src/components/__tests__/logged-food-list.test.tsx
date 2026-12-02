import { afterEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';

import type { DailyLogEntry } from '@/features/daily-log/entries';
import { buildLoggedFoodItems } from '@/features/daily-log/logged-food-items';
import { LoggedFoodList } from '@/features/daily-log/logged-food-list';

jest.mock('react-native', () => {
  const native = jest.requireActual<typeof import('react-native')>('react-native');
  const properties = Object.getOwnPropertyDescriptors(native);
  return Object.defineProperties({}, {
    ...properties,
    Pressable: { value: 'Pressable' },
    View: { value: 'View' },
  });
});
jest.mock('@/components/themed-text', () => ({ ThemedText: 'Text' }));
jest.mock('@/constants/theme', () => ({ Spacing: { one: 4, two: 8, three: 12 } }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => ({}) }));

const rice: DailyLogEntry = {
  id: 'entry-1',
  food_name: 'Rice',
  serving_quantity: 1,
  consumption_date: '2026-12-01',
  calories: 200,
  protein: 5,
  carbohydrate: 40,
  fat: 0,
  created_at: '2026-12-01T12:00:00Z',
  source_food_id: 123,
};

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let renderer: ReturnType<typeof createRoot>;

afterEach(async () => {
  await act(async () => renderer.unmount());
});

async function renderList(onRemoveEntry: (id: string) => Promise<void>) {
  renderer = createRoot();
  await act(async () => {
    renderer.render(
      <LoggedFoodList
        items={buildLoggedFoodItems([rice])}
        entries={[rice]}
        onSaveQuantity={async () => {}}
        onRemoveEntry={onRemoveEntry}
      />,
    );
  });
}

function buttons(label: string) {
  return renderer.container.queryAll((node) => node.type === 'Pressable' && node.props.accessibilityLabel === label);
}

async function press(label: string) {
  const [button] = buttons(label);
  expect(button).toBeDefined();
  expect(button.props.disabled).not.toBe(true);
  await act(async () => button.props.onPress());
}

test('S3-4.2 Cancel leaves the entry unchanged and only confirmation calls removal', async () => {
  const remove = jest.fn(async (_id: string) => {});
  await renderList(remove);

  await press('Remove Rice from your log');
  expect(remove).not.toHaveBeenCalled();
  await press('Cancel removing Rice');
  expect(buttons('Confirm removal of Rice')).toHaveLength(0);
  expect(remove).not.toHaveBeenCalled();

  await press('Remove Rice from your log');
  await press('Confirm removal of Rice');
  expect(remove).toHaveBeenCalledTimes(1);
  expect(remove).toHaveBeenCalledWith(rice.id);
});

test('S3-4.2 a failed removal keeps confirmation available for a retry', async () => {
  const remove = jest.fn(async (_id: string) => {}).mockRejectedValueOnce(new Error('disk full'));
  await renderList(remove);
  await press('Remove Rice from your log');
  await press('Confirm removal of Rice');

  const errors = renderer.container.queryAll((node) =>
    node.type === 'Text' && node.children.includes('Could not remove this entry. Please try again.'),
  );
  expect(errors).toHaveLength(1);
  await press('Confirm removal of Rice');
  expect(remove).toHaveBeenCalledTimes(2);
});
