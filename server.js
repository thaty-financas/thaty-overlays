import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: "256kb" }));
app.use(express.static(path.join(__dirname, "public")));
let state = {
  league: { division: "D2", diamondsToFragment: null, fragmentsRemaining: 2, diamondsToFirstPlace: null, rankRefreshAt: null, statusLabel: "RUMO À PRÓXIMA LIGA", updatedAt: Date.now() },
  diamonds: { total: 3700000, goal: 5000000, updatedAt: Date.now() },
  liveDiamonds: { total: 486, baseline: 486, updatedAt: Date.now() },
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
  state = { ...state, ...saved, liveDiamonds: { ...state.liveDiamonds, ...(saved.liveDiamonds || {}) }, dailyGoal: { ...state.dailyGoal, ...(saved.dailyGoal || {}) }, liveStats: { ...state.liveStats, ...(saved.liveStats || {}) } };
} catch {}
const clients = new Set();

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
  const payload = `data: ${JSON.stringify(state)}

`;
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
  res.write(`data: ${JSON.stringify(state)}

`);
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
    const allowed = ["division", "diamondsToFragment", "fragmentsRemaining", "diamondsToFirstPlace", "rankRefreshAt", "statusLabel"];
    for (const key of allowed) if (body[key] !== undefined) {
      if (["diamondsToFragment", "fragmentsRemaining", "diamondsToFirstPlace"].includes(key)) state.league[key] = body[key] === null ? null : Math.max(0, Number(body[key]));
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
app.post("/api/league/ocr", (req, res) => {
  const origin = req.get("origin") || "";
  if (origin !== "https://thaty-overlays-production.up.railway.app") return res.status(403).json({ error: "Origin not allowed" });
  const body = req.body || {};
  const allowedDivisions = /^(D[1-5]|C[1-5]|B[1-5]|A[1-5])$/i;
  if (body.division && allowedDivisions.test(String(body.division))) state.league.division = String(body.division).toUpperCase();
  if (Number.isInteger(Number(body.fragmentsRemaining)) && body.fragmentsRemaining !== null && Number(body.fragmentsRemaining) >= 0 && Number(body.fragmentsRemaining) <= 10) state.league.fragmentsRemaining = Number(body.fragmentsRemaining);
  if (Number.isFinite(Number(body.diamondsToFirstPlace)) && body.diamondsToFirstPlace !== null && Number(body.diamondsToFirstPlace) >= 0) state.league.diamondsToFirstPlace = Math.round(Number(body.diamondsToFirstPlace));
  if (body.rankRefreshAt && Number.isFinite(Date.parse(body.rankRefreshAt))) state.league.rankRefreshAt = new Date(body.rankRefreshAt).toISOString();
  if (typeof body.ranking === "string" && /^(99\\+|\\d{1,3})$/.test(body.ranking)) state.league.ranking = body.ranking;
  state.league.updatedAt = Date.now();
  publish();
  res.json({ ok: true, league: state.league });
});
app.post("/api/tiktok/ingest", (req, res) => {
  const origin = req.get("origin") || "";
  if (origin !== "https://thaty-overlays-production.up.railway.app") return res.status(403).json({ error: "Origin not allowed" });
  const event = req.body?.event;
  const data = req.body?.data || {};
  if (!["connected", "disconnected", "gift", "like", "follow", "share", "chat", "roomUser", "subscribe"].includes(event)) return res.status(400).json({ error: "Unsupported event" });
  const name = String(data.nickname || data.uniqueId || data.username || "Visitante").trim().slice(0, 32);
  const now = Date.now();
  if (event === "gift") {
    const giftType = Number(data.giftType || 0);
    if (giftType === 1 && data.repeatEnd === false) return res.json({ ok: true, ignored: "gift streak in progress" });
    const diamonds = Math.max(0, Number(data.diamondCount) || 0) * Math.max(1, Number(data.repeatCount) || 1);
    if (diamonds) {
      state.diamonds.total = Math.max(0, Number(state.diamonds.total) || 0) + diamonds;
      state.liveDiamonds.total = Math.max(0, Number(state.liveDiamonds.total) || 0) + diamonds;
      state.liveDiamonds.updatedAt = now;
      state.dailyGoal.total = Math.max(0, Number(state.dailyGoal.total) || 0) + diamonds;
      const supporters = new Map((state.supporters.top || []).map(x => [x.name, Number(x.diamonds) || 0]));
      supporters.set(name, (supporters.get(name) || 0) + diamonds);
      state.supporters.top = [...supporters].map(([name, diamonds]) => ({ name, diamonds })).sort((a,b) => b.diamonds-a.diamonds).slice(0,3);
      state.diamonds.updatedAt = now; state.dailyGoal.updatedAt = now; state.supporters.updatedAt = now;
    }
  }
  if (event === "like") {
    const count = Math.max(0, Number(data.likeCount) || 1);
    const likes = new Map((state.likes.top || []).map(x => [x.name, Number(x.likes) || 0]));
    likes.set(name, (likes.get(name) || 0) + count);
    state.likes.top = [...likes].map(([name, likes]) => ({ name, likes })).sort((a,b) => b.likes-a.likes).slice(0,3);
    state.likes.updatedAt = now;
  }
  if (event === "follow" || event === "share" || event === "chat" || event === "roomUser" || event === "subscribe") {
    state.tiktok.lastEvent = { type: event, name, at: now };
  }
  state.tiktok.connected = true; state.tiktok.status = "connected";
  publish(); res.json({ ok: true, event });
});
app.get("/api/tiktok/status", (_req, res) => res.json({ username: state.tiktok.username, connected: state.tiktok.connected, status: state.tiktok.status }));
app.post("/api/tiktok/local-status", (req, res) => {
  if (!process.env.EVENT_TOKEN || req.get("x-event-token") !== process.env.EVENT_TOKEN) return res.status(401).json({ error: "Unauthorized connector" });
  const username = String(req.body?.username || "").trim().replace(/^@/, "").slice(0, 30);
  const connected = Boolean(req.body?.connected);
  state.tiktok = { username: connected ? username : "", connected, status: connected ? "connected" : "disconnected" };
  if (connected) startLiveSession(); else finishLiveSession();
  publish(); res.json({ ok: true, ...state.tiktok });
});
app.post("/api/tiktok/disconnect", (_req, res) => {
  finishLiveSession();
  state.tiktok = { username: "", connected: false, status: "disconnected" };
  publish(); res.json({ ok: true, ...state.tiktok });
});
app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`Thaty Overlays listening on ${PORT}`));
