import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "256kb" }));
app.use(express.static(path.join(__dirname, "public")));

let state = {
  league: { title: "LIGA DA LIVE", team: "THATY", points: 0, opponent: "ADVERSÁRIO", opponentPoints: 0, updatedAt: Date.now() },
  diamonds: { total: 0, goal: 100000, updatedAt: Date.now() }
};
const clients = new Set();

function publish() {
  const payload = `data: ${JSON.stringify(state)}\\n\\n`;
  for (const res of clients) res.write(payload);
}

app.get("/api/state", (_req, res) => res.json(state));
app.get("/api/events", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "Access-Control-Allow-Origin": "*" });
  res.write(`data: ${JSON.stringify(state)}\\n\\n`);
  clients.add(res);
  req.on("close", () => clients.delete(res));
});

// Connector endpoint: accept events only when a private token is configured.
app.post("/api/tiktok/event", (req, res) => {
  const token = process.env.EVENT_TOKEN;
  if (!token || req.get("x-event-token") !== token) return res.status(401).json({ error: "Unauthorized connector" });
  const body = req.body || {};
  if (body.type === "diamonds" && Number.isFinite(Number(body.total))) state.diamonds.total = Math.max(0, Number(body.total));
  if (body.type === "league") {
    const allowed = ["title", "team", "points", "opponent", "opponentPoints"];
    for (const key of allowed) if (body[key] !== undefined) state.league[key] = ["points", "opponentPoints"].includes(key) ? Number(body[key]) : String(body[key]).slice(0, 48);
  }
  if (!["diamonds", "league"].includes(body.type)) return res.status(400).json({ error: "Unknown event type" });
  state[body.type].updatedAt = Date.now();
  publish();
  res.json({ ok: true, state });
});

app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`Thaty Overlays listening on ${PORT}`));
