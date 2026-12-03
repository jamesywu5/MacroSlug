import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import app from './app.ts';

test('Daily log mutation routes', async (t) => {
  let row = { id: 1, owner_id: 'owner', food_name: 'Rice', serving_quantity: 1 };
  let deleted = false;
  const supabase = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url?.startsWith('/auth/v1/user')) {
      if (req.headers.authorization === 'Bearer invalid') {
        res.writeHead(401).end(JSON.stringify({ message: 'invalid' }));
      } else {
        res.end(JSON.stringify({ id: req.headers.authorization === 'Bearer owner' ? 'owner' : 'other', aud: 'authenticated' }));
      }
      return;
    }
    if (req.method === 'PATCH' && req.url?.startsWith('/rest/v1/daily_log_entries')) {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      assert.deepEqual(JSON.parse(raw), { serving_quantity: 2.5 });
      if (req.headers.authorization !== 'Bearer owner' || !req.url.includes('id=eq.1')) {
        res.end('[]');
      } else {
        row = { ...row, ...JSON.parse(raw) };
        res.end(JSON.stringify([row]));
      }
      return;
    }
    if (req.method === 'DELETE' && req.url?.startsWith('/rest/v1/daily_log_entries')) {
      const id = new URL(req.url, 'http://localhost').searchParams.get('id');
      if (id === 'eq.2') {
        res.writeHead(500).end(JSON.stringify({ message: 'Database unavailable' }));
      } else if (req.headers.authorization === 'Bearer owner' && id === 'eq.1' && !deleted) {
        deleted = true;
        res.end(JSON.stringify([{ id: row.id }]));
      } else {
        res.end('[]');
      }
      return;
    }
    res.writeHead(404).end('{}');
  });
  supabase.listen(0, '127.0.0.1');
  await once(supabase, 'listening');
  const address = supabase.address();
  assert.ok(address && typeof address !== 'string');
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = `http://127.0.0.1:${address.port}`;
  process.env.SUPABASE_ANON_KEY = 'test-key';
  const api = app.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const apiAddress = api.address();
  assert.ok(apiAddress && typeof apiAddress !== 'string');
  const endpoint = `http://127.0.0.1:${apiAddress.port}/api/log-entries`;
  const patch = (id: string, body: object, token = 'owner') => fetch(`${endpoint}/${id}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  try {
    await t.test('S3-4.1 PATCH validates requests and sends only the quantity to owner-scoped storage', async () => {
      assert.equal((await patch('1', { serving_quantity: 0 })).status, 400);
      assert.equal((await patch('1', { serving_quantity: 0.25 })).status, 400);
      assert.equal((await patch('bad', { serving_quantity: 2.5 })).status, 400);
      assert.equal((await patch('1', { serving_quantity: 2.5, food_name: 'Changed' })).status, 400);
      assert.equal((await patch('1', { serving_quantity: 2.5 }, 'invalid')).status, 401);
      assert.equal((await patch('1', { serving_quantity: 2.5 }, 'other')).status, 404);
      const response = await patch('1', { serving_quantity: 2.5 });
      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).entry, { id: 1, owner_id: 'owner', food_name: 'Rice', serving_quantity: 2.5 });
    });

    await t.test('S3-4.2 DELETE checks the ID and token and handles ownership and storage failures', async () => {
      const remove = (id: string, token?: string) => fetch(`${endpoint}/${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      assert.equal((await remove('invalid', 'owner')).status, 400);
      assert.equal((await remove('9007199254740993', 'owner')).status, 400);
      assert.equal((await remove('1')).status, 401);
      assert.equal((await remove('1', 'invalid')).status, 401);
      assert.equal((await remove('1', 'other')).status, 404);
      assert.equal((await remove('2', 'owner')).status, 500);
      const response = await remove('1', 'owner');
      assert.equal(response.status, 204);
      assert.equal(await response.text(), '');
      assert.equal((await remove('1', 'owner')).status, 404);
    });
  } finally {
    api.closeAllConnections();
    supabase.closeAllConnections();
    await Promise.all([new Promise<void>((resolve) => api.close(() => resolve())), new Promise<void>((resolve) => supabase.close(() => resolve()))]);
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = oldKey;
  }
});
