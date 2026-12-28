(()=>{
const id=new URLSearchParams(location.search).get("room"),$=s=>document.getElementById(s);
const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};
let room,channel,client;
const themeKey="timerstudio.display.theme."+id;
function applyTheme(t){const stage=document.querySelector(".stage");if(!stage)return;stage.dataset.theme=t.theme||"midnight";stage.dataset.size=t.size||"normal";stage.dataset.progress=t.progress===false?"off":"on";$("themeSelect").value=stage.dataset.theme;$("sizeSelect").value=stage.dataset.size;$("progressToggle").checked=stage.dataset.progress!=="off"}
function readTheme(){try{return JSON.parse(localStorage.getItem(themeKey)||"{}")}catch{return{}}}
applyTheme(readTheme());
$("themeToggle").addEventListener("click",()=>{$("themePanel").hidden=!$("themePanel").hidden});
$("saveTheme").addEventListener("click",()=>{const t={theme:$("themeSelect").value,size:$("sizeSelect").value,progress:$("progressToggle").checked};localStorage.setItem(themeKey,JSON.stringify(t));applyTheme(t);$("themePanel").hidden=true});
window.addEventListener("storage",e=>{if(e.key===themeKey)applyTheme(readTheme())});

function fromRow(r){return{id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at?new Date(r.ends_at).getTime():null,color:r.color||"mint-bg"}}
function loadLocal(){for(const k of Object.keys(localStorage).filter(k=>k.startsWith("timerstudio.rooms."))){try{const r=JSON.parse(localStorage.getItem(k)||"[]").find(x=>x.id===id);if(r){room=r;return true}}catch{}}return false}
function paint(){if(!room){$("name").textContent="Ruang timer tidak ditemukan";$("clock").textContent="--:--";$("state").textContent="Silakan buka display dari dashboard";return}
const left=room.status==="running"?Math.max(0,Math.ceil(((typeof room.endsAt==="number"?room.endsAt:new Date(room.endsAt).getTime())-Date.now())/1000)):Math.max(0,room.remaining);
$("name").textContent=room.name;$("clock").textContent=fmt(left);$("duration").textContent=fmt(room.duration*60)+" DURASI";
$("state").textContent=room.status==="running"?"TIMER BERJALAN":room.status==="paused"?"TIMER DIJEDA":room.status==="finished"||left===0?"WAKTU HABIS":"MENUNGGU TIMER DIMULAI";
$("progress").style.width=Math.min(100,Math.max(0,left/(room.duration*60)*100))+"%"}
loadLocal();paint();
if(window.supabase?.createClient){
client=window.supabase.createClient("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
client.auth.getSession().then(async({data})=>{
if(!data.session)return;
const {data:row,error}=await client.from("timer_rooms").select("*").eq("id",id).maybeSingle();
if(!error&&row){room=fromRow(row);paint()}
channel=client.channel("display-room-"+id).on("postgres_changes",{event:"*",schema:"public",table:"timer_rooms",filter:"id=eq."+id},payload=>{
if(payload.eventType==="DELETE"){room=null;paint();return}
if(payload.new){room=fromRow(payload.new);paint()}
}).subscribe();
}).catch(()=>{});
}
setInterval(()=>{loadLocal();paint()},250);
window.addEventListener("storage",()=>{loadLocal();paint()});
window.addEventListener("beforeunload",()=>{if(client&&channel)client.removeChannel(channel)});
})();