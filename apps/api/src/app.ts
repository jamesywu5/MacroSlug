import express from "express";
import { getFoods } from "./data/foods.ts";
import { dailyLogRouter } from "./daily-log.ts";

const app = express();
const localOrigins = "http://localhost:8081,http://127.0.0.1:8081";

// Expo Web can serve the app from a different origin than the API.
app.use(["/api/foods", "/api/log-entries"], (req, res, next) => {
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

app.use(express.json());
app.use("/api/log-entries", dailyLogRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/foods", async (_req, res) => {
  try {
    const foods = await getFoods();
    res.json({ foods });
  } catch (error) {
    console.error("Failed to retrieve dining data", error);
    res.status(500).json({ error: "Unable to retrieve dining data" });
  }
});

export default app;
