import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import app from "./app.ts";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.SUPABASE_ANON_KEY;

test("the menu and daily log allow requests from the configured web origin", async () => {
  const previous = process.env.API_ALLOWED_ORIGINS;
  process.env.API_ALLOWED_ORIGINS = "https://web.example.test";
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}/api`;
    const preflight = (path: string, origin: string) => fetch(`${base}/${path}`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });
    const response = await preflight("log-entries/batch", "https://web.example.test");
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://web.example.test");
    assert.match(response.headers.get("access-control-allow-headers") ?? "", /authorization/i);
    const denied = await preflight("log-entries/batch", "https://other.example.test");
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
    const menu = await preflight("foods", "https://web.example.test");
    assert.equal(menu.status, 204);
    assert.equal(menu.headers.get("access-control-allow-origin"), "https://web.example.test");
  } finally {
    server.close();
    if (previous === undefined) delete process.env.API_ALLOWED_ORIGINS;
    else process.env.API_ALLOWED_ORIGINS = previous;
  }
});

test("S3-1.2 daily log API and storage", async (t) => {
  if (!url || !serviceKey || !anonKey) {
    t.skip("Set local SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_ANON_KEY");
    return;
  }
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname), "Integration tests require local Supabase");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const userIds: string[] = [];
  const tokens: string[] = [];
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `http://127.0.0.1:${address.port}/api/log-entries`;
  try {
    for (let i = 0; i < 2; i++) {
      const email = `log-${randomUUID()}@example.test`;
      const password = randomUUID();
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      assert.ifError(created.error);
      userIds.push(created.data.user.id);
      const client = createClient(url, anonKey, { auth: { persistSession: false } });
      const signedIn = await client.auth.signInWithPassword({ email, password });
      assert.ifError(signedIn.error);
      tokens.push(signedIn.data.session.access_token);
    }
    const headers = { Authorization: `Bearer ${tokens[0]}`, "Content-Type": "application/json" };
    const entry = { food_name: "Rice", serving_quantity: 1.5, consumption_date: "2026-11-17", calories: 100, protein: 0, carbohydrate: null };
    let id: number;
    await t.test("S3-1.2 saves and retrieves entries after reconnecting", async () => {
      const created = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(entry) });
      assert.equal(created.status, 201);
      const result = await created.json();
      id = result.entry.id;
      const read = await fetch(`${endpoint}?date=2026-11-17`, { headers: { Authorization: headers.Authorization, Connection: "close" } });
      assert.equal(read.status, 200);
      const saved = (await read.json()).entries;
      assert.equal(saved.length, 1);
      assert.equal(saved[0].food_name, "Rice");
      assert.equal(Number(saved[0].serving_quantity), 1.5);
      assert.equal(saved[0].consumption_date, entry.consumption_date);
      assert.equal(Number(saved[0].calories), 100);
    });
    await t.test("S3-1.2 rejects invalid food, quantity, date and nutrition", async () => {
      for (const invalid of [{ food_name: " " }, { serving_quantity: 0 }, { consumption_date: "2026-02-30" }, { fat: -1 }, { protein: "bad" }]) {
        const response = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ ...entry, ...invalid }) });
        assert.equal(response.status, 400);
      }
      const read = await fetch(`${endpoint}?date=2026-11-17`, { headers });
      assert.equal((await read.json()).entries.length, 1);
    });
    await t.test("saves a playlist as account log entries and rejects an invalid batch in full", async () => {
      const date = "2026-11-18";
      const rice = { ...entry, consumption_date: date };
      const beans = { ...rice, food_name: "Beans", serving_quantity: 2 };
      const write = (entries: object[], requestHeaders = headers) => fetch(`${endpoint}/batch`, {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({ entries }),
      });
      const read = (requestHeaders = headers) => fetch(`${endpoint}?date=${date}`, { headers: requestHeaders });
      assert.equal((await write([rice, beans], { ...headers, Authorization: "Bearer invalid" })).status, 401);
      assert.equal((await write([rice, { ...beans, serving_quantity: 0 }])).status, 400);
      assert.deepEqual((await (await read()).json()).entries, []);

      const saved = await write([rice, beans]);
      assert.equal(saved.status, 201);
      const savedRows = (await saved.json()).entries;
      const accountRows = (await (await read()).json()).entries;
      assert.deepEqual(accountRows.map((row: { id: number }) => row.id), savedRows.map((row: { id: number }) => row.id));
      assert.deepEqual(accountRows.map((row: { food_name: string }) => row.food_name), ["Rice", "Beans"]);
      const other = await read({ ...headers, Authorization: `Bearer ${tokens[1]}` });
      assert.deepEqual((await other.json()).entries, []);
    });
    await t.test("S3-1.2 enforces authentication and ownership", async () => {
      assert.equal((await fetch(`${endpoint}?date=2026-11-17`)).status, 401);
      assert.equal((await fetch(`${endpoint}?date=2026-11-17`, { headers: { Authorization: "Bearer invalid" } })).status, 401);
      const other = await fetch(`${endpoint}?date=2026-11-17`, { headers: { Authorization: `Bearer ${tokens[1]}` } });
      assert.equal(other.status, 200);
      assert.deepEqual((await other.json()).entries, []);
    });
    await t.test("S3-4.1 updates the owner's quantity and preserves the other fields", async () => {
      const before = (await (await fetch(`${endpoint}?date=2026-11-17`, { headers })).json()).entries[0];
      const response = await fetch(`${endpoint}/${id}`, { method: "PATCH", headers, body: JSON.stringify({ serving_quantity: 2.5 }) });
      assert.equal(response.status, 200);
      const updated = (await response.json()).entry;
      assert.equal(Number(updated.serving_quantity), 2.5);
      assert.deepEqual({ ...updated, serving_quantity: before.serving_quantity }, before);
      const read = await fetch(`${endpoint}?date=2026-11-17`, { headers });
      assert.equal(Number((await read.json()).entries[0].serving_quantity), 2.5);
    });
    await t.test("S3-4.1 rejects invalid edits and other users cannot update the entry", async () => {
      const patch = (path: string, body: object, auth = headers.Authorization) => fetch(`${endpoint}/${path}`, {
        method: "PATCH", headers: { ...headers, Authorization: auth }, body: JSON.stringify(body),
      });
      for (const quantity of [0, 0.25, 10.5, "2"]) {
        assert.equal((await patch(String(id), { serving_quantity: quantity })).status, 400);
      }
      assert.equal((await patch('invalid', { serving_quantity: 2 })).status, 400);
      assert.equal((await patch(String(id), { serving_quantity: 2, food_name: 'changed' })).status, 400);
      assert.equal((await patch(String(id), { serving_quantity: 2 }, `Bearer ${tokens[1]}`)).status, 404);
      assert.equal((await patch(String(id), { serving_quantity: 2 }, 'Bearer invalid')).status, 401);
      assert.equal(Number((await (await fetch(`${endpoint}?date=2026-11-17`, { headers })).json()).entries[0].serving_quantity), 2.5);
    });
    await t.test("S3-1.2 preserves snapshots and distinguishes unknown from zero", async () => {
      const food = await admin.from("food_db").insert({ dining_hall: "Test", meal_type: "Lunch", name: "Rice", calories: 100, scraped_at: new Date().toISOString() }).select().single();
      assert.ifError(food.error);
      assert.ifError((await admin.from("food_db").delete().eq("id", food.data.id)).error);
      const read = await fetch(`${endpoint}?date=2026-11-17`, { headers });
      const saved = (await read.json()).entries.find((row: { id: number }) => row.id === id);
      assert.equal(saved.food_name, "Rice");
      assert.equal(saved.protein, 0);
      assert.equal(saved.carbohydrate, null);
      assert.equal(saved.fat, null);
    });
    await t.test("S3-4.2 only the owner can delete an entry and the deletion persists", async () => {
      const created = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({ ...entry, food_name: "Beans" }),
      });
      assert.equal(created.status, 201);
      const keptId = (await created.json()).entry.id;
      const target = `${endpoint}/${id}`;
      const other = await fetch(target, { method: "DELETE", headers: { Authorization: `Bearer ${tokens[1]}` } });
      assert.equal(other.status, 404);

      const removed = await fetch(target, { method: "DELETE", headers });
      assert.equal(removed.status, 204);
      assert.equal((await fetch(target, { method: "DELETE", headers })).status, 404);

      const read = await fetch(`${endpoint}?date=${entry.consumption_date}`, { headers });
      assert.equal(read.status, 200);
      assert.deepEqual((await read.json()).entries.map((row: { id: number }) => row.id), [keptId]);
    });
  } finally {
    server.close();
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }
});
