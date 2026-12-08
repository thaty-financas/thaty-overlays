import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import { TikTokLiveConnection } from "tiktok-live-connector";
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: "256kb" }));
app.use(express.static(path.join(__dirname, "public")));
let state = {
  league: { division: "D2", diamondsToFragment: null, fragmentsRemaining: 2, rankRefreshAt: null, statusLabel: "RUMO À PRÓXIMA LIGA", updatedAt: Date.now() },
  diamonds: { total: 3700000, goal: 5000000, updatedAt: Date.now() },
  supporters: { top: [], updatedAt: Date.now() },
  likes: { top: [], updatedAt: Date.now() },
  dailyGoal: { total: 0, target: 100000, updatedAt: Date.now() },
  tiktok: { username: "", connected: false, status: "disconnected" },
  liveStats: { months: {}, currentSessionStartedAt: null }
};
const DATA_DIR = "/data";
const DATA_FILE = path.join(DATA_DIR, "overlay-state.json");
try {
  const saved = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  state = { ...state, ...saved, dailyGoal: { ...state.dailyGoal, ...(saved.dailyGoal || {}) }, liveStats: { ...state.liveStats, ...(saved.liveStats || {}) } };
} catch {}
const clients = new Set();
let liveConnection = null;

function saoPauloMonth(date = new Date()) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(date); }
function saoPauloDay(date = new Date()) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date); }
function startLiveSession() {
  if (state.liveStats.currentSessionStartedAt) return;
  const now = Date.now(), month = saoPauloMonth(new Date(now)), day = saoPauloDay(new Date(now));
  const record = state.liveStats.months[month] ||= { seconds: 0, days: [] };
  if (!record.days.includes(day)) record.days.push(day);
  state.liveStats.currentSessionStartedAt = now;
  publish();
}
function finishLiveSession() {
  const started = Number(state.liveStats.currentSessionStartedAt);
  if (!started) return;
  const seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
  const month = saoPauloMonth(new Date(started));
  const record = state.liveStats.months[month] ||= { seconds: 0, days: [] };
  record.seconds = Math.max(0, Number(record.seconds) || 0) + seconds;
  state.liveStats.currentSessionStartedAt = null;
  publish();
}

function publish() {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DATA_FILE, JSON.stringify(state)); } catch (error) { console.error("Could not persist overlay state:", error); }
  const payload = `data: ${JSON.stringify(state)}\n\n`;
  for (const res of clients) res.write(payload);
}
app.get("/api/state", (_req, res) => res.json(state));
app.post("/api/daily-goal", (req, res) => {
  const target = Number(req.body?.target);
  if (!Number.isFinite(target) || target < 1 || target > 100000000) return res.status(400).json({ error: "Meta inválida" });
  state.dailyGoal.target = Math.round(target);
  state.dailyGoal.updatedAt = Date.now();
  publish();
  res.json({ ok: true, dailyGoal: state.dailyGoal });
});
app.get("/api/events", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "Access-Control-Allow-Origin": "*" });
  res.write(`data: ${JSON.stringify(state)}\n\n`);
  clients.add(res);
  req.on("close", () => clients.delete(res));
});
app.post("/api/tiktok/event", (req, res) => {
  const token = process.env.EVENT_TOKEN;
  if (!token || req.get("x-event-token") !== token) return res.status(401).json({ error: "Unauthorized connector" });
  const body = req.body || {};
  if (body.type === "diamonds") {
    if (Number.isFinite(Number(body.total))) state.diamonds.total = Math.max(0, Number(body.total));
    if (Number.isFinite(Number(body.dailyTotal))) state.dailyGoal.total = Math.max(0, Number(body.dailyTotal));
    else if (Number.isFinite(Number(body.dailyAmount))) state.dailyGoal.total = Math.max(0, state.dailyGoal.total + Number(body.dailyAmount));
    state.dailyGoal.updatedAt = Date.now();
  }
  if (body.type === "league") {
    const allowed = ["division", "diamondsToFragment", "fragmentsRemaining", "rankRefreshAt", "statusLabel"];
    for (const key of allowed) if (body[key] !== undefined) {
      if (["diamondsToFragment", "fragmentsRemaining"].includes(key)) state.league[key] = body[key] === null ? null : Math.max(0, Number(body[key]));
      else if (key === "rankRefreshAt") state.league[key] = body[key] === null ? null : String(body[key]).slice(0, 40);
      else state.league[key] = String(body[key]).slice(0, 48);
    }
  }
  if (body.type === "supporters") {
    if (!Array.isArray(body.top)) return res.status(400).json({ error: "top must be an array" });
    state.supporters.top = body.top.slice(0, 3).map((item, index) => ({
      rank: index + 1,
      name: String(item?.name || "Apoiador").trim().slice(0, 32)
    }));
  }
  if (body.type === "likes") {
    if (!Array.isArray(body.top)) return res.status(400).json({ error: "top must be an array" });
    state.likes.top = body.top.slice(0, 3).map((item, index) => ({
      rank: index + 1,
      name: String(item?.name || "Pessoa").trim().slice(0, 32),
      likes: Math.max(0, Number(item?.likes) || 0)
    }));
  }
  if (!["diamonds", "league", "supporters", "likes"].includes(body.type)) return res.status(400).json({ error: "Unknown event type" });
  state[body.type].updatedAt = Date.now();
  publish();
  res.json({ ok: true, state });
});
app.get("/api/tiktok/status", (_req, res) => res.json({ username: state.tiktok.username, connected: state.tiktok.connected, status: state.tiktok.status }));
app.post("/api/tiktok/disconnect", async (_req, res) => {
  finishLiveSession();
  try { if (liveConnection) await liveConnection.disconnect(); } catch {}
  liveConnection = null;
  state.tiktok = { username: "", connected: false, status: "disconnected" };
  publish(); res.json({ ok: true, ...state.tiktok });
});
app.post("/api/tiktok/connect", async (req, res) => {
  const username = String(req.body?.username || "").trim().replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 30);
  if (!username) return res.status(400).json({ error: "Digite um @ válido do TikTok." });
  try {
    finishLiveSession();
    if (liveConnection) { try { await liveConnection.disconnect(); } catch {} }
    state.tiktok = { username, connected: false, status: "connecting" }; publish();
    const connection = new TikTokLiveConnection(username, { fetchRoomInfoOnConnect: true, enableExtendedGiftInfo: true });
    liveConnection = connection;
    connection.on("disconnected", () => { if (liveConnection === connection) { finishLiveSession(); state.tiktok.connected = false; state.tiktok.status = "disconnected"; publish(); } });
    connection.on("streamEnd", () => { if (liveConnection === connection) finishLiveSession(); });
    connection.on("error", ({ exception } = {}) => { console.error("TikTok LIVE connection error:", exception || "unknown"); });
    await connection.connect();
    if (liveConnection !== connection) return res.status(409).json({ error: "Conexão substituída por outra solicitação." });
    state.tiktok = { username, connected: true, status: "connected" }; startLiveSession(); publish();
    res.json({ ok: true, ...state.tiktok });
  } catch (error) {
    if (liveConnection) { try { await liveConnection.disconnect(); } catch {} }
    liveConnection = null;
    state.tiktok = { username, connected: false, status: "disconnected" }; publish();
    const message = String(error?.message || "Não foi possível conectar à LIVE.");
    res.status(502).json({ error: message.includes("offline") || message.includes("live") ? "Esse perfil não está ao vivo agora. Tente novamente quando iniciar a LIVE." : "Não foi possível conectar. Confira o @ e tente novamente." });
  }
});
app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`Thaty Overlays listening on ${PORT}`));
