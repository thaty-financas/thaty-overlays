// Local TikTok LIVE bridge for Thaty Backstage
// Requires Node.js 22+ and the free tiklive desktop app running on this PC.
const BACKSTAGE = "https://thaty-overlays-production.up.railway.app";
const EVENT_TOKEN = "Eqj0HNLRM9T_F6SA5GYnNI-VDWh7-VrdukqkmKh7CZt4wBBuytR4ImFm7whayJHe";
const username = String(process.argv[2] || "").replace(/^@/, "").trim();
if (!username) {
  console.error("Uso: node bridge.mjs seu_usuario");
  process.exit(1);
}
if (typeof WebSocket === "undefined") {
  console.error("Este conector precisa do Node.js 22 ou superior.");
  process.exit(1);
}
const headers = { "content-type": "application/json", "x-event-token": EVENT_TOKEN };
let totalDiamonds = 0, dailyDiamonds = 0;
const supporters = new Map(), likes = new Map();
let socket, stopped = false, heartbeat;
async function post(path, body) {
  const response = await fetch(BACKSTAGE + path, { method: "POST", headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("Backstage respondeu " + response.status + " em " + path);
  return response.json();
}
async function publishRanks() {
  const topSupporters = [...supporters.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name])=>({name}));
  const topLikes = [...likes.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name,count])=>({name,likes:count}));
  await post("/api/tiktok/event",{type:"supporters",top:topSupporters});
  await post("/api/tiktok/event",{type:"likes",top:topLikes});
}
async function handleMessage(message) {
  let packet; try { packet=JSON.parse(message.data); } catch { return; }
  if (packet.type === "status") {
    const live = packet.status?.state === "live";
    await post("/api/tiktok/local-status",{username,connected:live});
    return;
  }
  if (packet.type !== "event") return;
  const e=packet.event||{}, name=String(e.user?.nickname||e.user?.uniqueId||"Pessoa").slice(0,32);
  if (e.type === "gift" && !e.streaking) {
    const amount=Number(e.totalDiamonds)||((Number(e.diamondCount)||0)*(Number(e.repeatCount)||1));
    if (amount>0) {
      totalDiamonds+=amount; dailyDiamonds+=amount;
      supporters.set(name,(supporters.get(name)||0)+amount);
      await post("/api/tiktok/event",{type:"diamonds",total:totalDiamonds,dailyTotal:dailyDiamonds});
      await publishRanks();
      console.log("Presente:",name,"+",amount,"diamantes");
    }
  } else if (e.type === "like") {
    const amount=Math.max(1,Number(e.likeCount)||1);
    likes.set(name,(likes.get(name)||0)+amount);
    await publishRanks();
  } else if (e.type === "streamEnd") {
    await post("/api/tiktok/local-status",{username,connected:false});
  }
}
async function connect() {
  const state=await (await fetch(BACKSTAGE+"/api/state")).json();
  totalDiamonds=Number(state.diamonds?.total)||0;
  dailyDiamonds=Number(state.dailyGoal?.total)||0;
  console.log("Base carregada:",totalDiamonds,"diamantes acumulados.");
  socket=new WebSocket("ws://127.0.0.1:8080/ws?username="+encodeURIComponent(username)+"&replay=1");
  socket.addEventListener("open",()=>console.log("Ponte local conectada ao TikLive. Aguardando eventos da LIVE..."));
  socket.addEventListener("message",e=>handleMessage(e).catch(err=>console.error(err.message)));
  socket.addEventListener("error",()=>console.error("Não consegui acessar o TikLive em 127.0.0.1:8080. Abra o TikLive Desktop primeiro."));
  socket.addEventListener("close",async()=>{await post("/api/tiktok/local-status",{username,connected:false}).catch(()=>{});if(!stopped){console.log("Conexão local caiu; tentando novamente em 5 segundos...");setTimeout(connect,5000);}});
  await post("/api/tiktok/local-status",{username,connected:true});
  heartbeat=setInterval(()=>post("/api/tiktok/local-status",{username,connected:true}).catch(()=>{}),15000);
}
process.on("SIGINT",async()=>{stopped=true;clearInterval(heartbeat);try{socket?.close();await post("/api/tiktok/local-status",{username,connected:false});}catch{}process.exit(0);});
connect().catch(err=>{console.error(err.message);process.exit(1);});
