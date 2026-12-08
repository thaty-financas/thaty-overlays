const base=location.origin;
document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{
 const url=base+btn.dataset.copy;
 try{await navigator.clipboard.writeText(url);btn.textContent="Link copiado!"}catch{window.prompt("Copie o link:",url)}
 setTimeout(()=>btn.textContent="Copiar link",1800);
}));
function setText(selector,value){const el=document.querySelector(selector);if(el)el.textContent=value}
function applyState(s){
 const total=Number(s.diamonds&&s.diamonds.total)||0,goal=Number(s.diamonds&&s.diamonds.goal)||5000000;
 const pct=Math.min(100,Math.round(total/goal*100)),remaining=Math.max(0,goal-total);
 setText("#dp",total.toLocaleString("pt-BR"));setText("#goal-label",goal.toLocaleString("pt-BR"));
 setText("#remaining",remaining.toLocaleString("pt-BR"));setText("#percent",pct+"% CONCLUÍDO");
 setText("#goal-percent",pct+"%");const fill=document.querySelector("#goal-fill");if(fill)fill.style.width=pct+"%";
 setText("#preview-dp",total.toLocaleString("pt-BR"));
 setText("#preview-remaining",remaining?"FALTAM "+remaining.toLocaleString("pt-BR")+" PARA 5 MILHÕES":"META DA PLAQUINHA ALCANÇADA!");
 const pfill=document.querySelector("#preview-fill");if(pfill)pfill.style.width=pct+"%";
 const l=s.league||{};
 setText("#preview-division",l.division||"D2");
 setText("#preview-diamonds-left",l.diamondsToFragment==null?"—":Number(l.diamondsToFragment).toLocaleString("pt-BR"));
 setText("#preview-fragments",l.fragmentsRemaining==null?"—":l.fragmentsRemaining);
}
async function refresh(){try{applyState(await(await fetch("/api/state")).json())}catch{}}
refresh();const stream=new EventSource("/api/events");stream.onmessage=e=>applyState(JSON.parse(e.data));
