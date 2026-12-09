import { Router } from "express";
import { createClient } from "@supabase/supabase-js";

export const dailyLogRouter = Router();

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validEntryId(value: string): boolean {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

const localOrigins = "http://localhost:8081,http://127.0.0.1:8081";

// Web sign-in may run on a different origin from the API.
dailyLogRouter.use((req, res, next) => {
  res.vary("Origin");
  const origin = req.get("Origin");
  const allowed = (process.env.API_ALLOWED_ORIGINS ?? localOrigins).split(",").map((value) => value.trim());
  if (origin && allowed.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    if (req.method === "OPTIONS") {
      res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.status(204).end();
      return;
    }
  }
  next();
});

dailyLogRouter.use(async (req, res, next) => {
  const match = /^Bearer (\S+)$/i.exec(req.header("authorization") ?? "");
  if (!match) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    res.status(500).json({ error: "Daily log is not configured" });
    return;
  }
  const client = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${match[1]}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { data, error } = await client.auth.getUser(match[1]);
    if (error || !data.user) {
      res.status(401).json({ error: "Invalid authentication" });
      return;
    }
    res.locals.dailyLogClient = client;
    next();
  } catch {
    res.status(503).json({ error: "Authentication unavailable" });
  }
});

function parseEntry(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const nutrients = ["calories", "protein", "carbohydrate", "fat"] as const;
  if (typeof body.food_name !== "string" || !body.food_name.trim() ||
      typeof body.serving_quantity !== "number" || !Number.isFinite(body.serving_quantity) || body.serving_quantity <= 0 ||
      !validDate(body.consumption_date) ||
      nutrients.some((name) => {
        const amount = body[name];
        return amount != null && (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0);
      })) return null;
  return {
    food_name: body.food_name.trim(), serving_quantity: body.serving_quantity, consumption_date: body.consumption_date,
    calories: body.calories ?? null, protein: body.protein ?? null, carbohydrate: body.carbohydrate ?? null, fat: body.fat ?? null,
  };
}

dailyLogRouter.post("/", async (req, res) => {
  const entry = parseEntry(req.body);
  if (!entry) {
    res.status(400).json({ error: "Invalid log entry" });
    return;
  }
  const { data, error } = await res.locals.dailyLogClient.from("daily_log_entries").insert(entry).select().single();
  if (error) {
    res.status(500).json({ error: "Unable to save log entry" });
    return;
  }
  res.status(201).json({ entry: data });
});

dailyLogRouter.post("/batch", async (req, res) => {
  const items = req.body?.entries;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Provide at least one log entry" });
    return;
  }
  const entries = [];
  for (const item of items) {
    const entry = parseEntry(item);
    if (!entry) {
      res.status(400).json({ error: "Invalid log entry" });
      return;
    }
    entries.push(entry);
  }
  // One insert keeps the playlist's logged foods together if the save fails.
  const { data, error } = await res.locals.dailyLogClient.from("daily_log_entries").insert(entries).select();
  if (error) {
    res.status(500).json({ error: "Unable to save log entries" });
    return;
  }
  res.status(201).json({ entries: data });
});

dailyLogRouter.get("/", async (req, res) => {
  if (!validDate(req.query.date)) {
    res.status(400).json({ error: "A valid date is required" });
    return;
  }
  const { data, error } = await res.locals.dailyLogClient.from("daily_log_entries")
    .select().eq("consumption_date", req.query.date).order("created_at").order("id");
  if (error) {
    res.status(500).json({ error: "Unable to retrieve log entries" });
    return;
  }
  res.json({ entries: data });
});

// RLS scopes the update to the user associated with the bearer token.
dailyLogRouter.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const quantity = req.body?.serving_quantity;
  if (!validEntryId(req.params.id) ||
      typeof quantity !== "number" || !Number.isFinite(quantity) ||
      quantity < 0.5 || quantity > 10 || !Number.isInteger(quantity * 2) ||
      Object.keys(req.body).some((key) => key !== "serving_quantity")) {
    res.status(400).json({ error: "Invalid entry ID or serving quantity" });
    return;
  }
  const { data, error } = await res.locals.dailyLogClient.from("daily_log_entries")
    .update({ serving_quantity: quantity }).eq("id", id).select().maybeSingle();
  if (error) {
    res.status(500).json({ error: "Unable to update log entry" });
    return;
  }
  if (!data) {
    res.status(404).json({ error: "Log entry not found" });
    return;
  }
  res.json({ entry: data });
});

dailyLogRouter.delete("/:id", async (req, res) => {
  if (!validEntryId(req.params.id)) {
    res.status(400).json({ error: "Invalid entry ID" });
    return;
  }

  // The authenticated client and the existing RLS policy scope the deletion to the owner.
  const { data, error } = await res.locals.dailyLogClient.from("daily_log_entries")
    .delete().eq("id", Number(req.params.id)).select("id").maybeSingle();
  if (error) {
    res.status(500).json({ error: "Unable to delete log entry" });
    return;
  }
  if (!data) {
    res.status(404).json({ error: "Log entry not found" });
    return;
  }
  res.status(204).end();
});
