(()=>{
const params=new URLSearchParams(location.search),id=params.get("room"),token=params.get("token"),$=s=>document.getElementById(s);
const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};
let room,channel,client;
const themeKey="timerstudio.display.theme."+id;
function applyTheme(t){const stage=document.querySelector(".stage");if(!stage)return;stage.dataset.timerColor=t.timerColor||"#f7c66a";stage.dataset.headingColor=t.headingColor||"#f3f4f6";$("#clock").style.color=stage.dataset.timerColor;$("#name").style.color=stage.dataset.headingColor;stage.dataset.theme=t.theme||"midnight";stage.dataset.size=t.size||"normal";stage.dataset.progress=t.progress===false?"off":"on";stage.dataset.timerFont=t.timerFont||"dm-mono";stage.dataset.headingFont=t.headingFont||"manrope";$("timerFontSelect").value=stage.dataset.timerFont;$("headingFontSelect").value=stage.dataset.headingFont;$("timerColorPreview").style.background=stage.dataset.timerColor;$("headingColorPreview").style.background=stage.dataset.headingColor;$("themeSelect").value=stage.dataset.theme;$("sizeSelect").value=stage.dataset.size;$("progressToggle").checked=stage.dataset.progress!=="off";$("warn5").checked=t.warn5!==false;$("warn1").checked=t.warn1!==false;$("warn10").checked=t.warn10!==false;$("soundToggle").checked=t.sound!==false;$("finishSound").checked=t.finishSound!==false}
const FONT_COLORS=["#ffffff","#f3f4f6","#d1d5db","#9ca3af","#6b7280","#374151","#111827","#000000","#ff6b6b","#ef4444","#c026d3","#a855f7","#7c3aed","#6366f1","#3b82f6","#0ea5e9","#06b6d4","#14b8a6","#10b981","#22c55e","#84cc16","#eab308","#f59e0b","#f97316","#fb7185","#f7c66a","#c7a15b","#9be7d2","#a5b4fc","#67e8f9"];
function setupPalettes(){for(const kind of ["timer","heading"]){const panel=$(kind+"ColorPalette"),trigger=$(kind+"ColorTrigger"),preview=$(kind+"ColorPreview");panel.innerHTML=FONT_COLORS.map(c=>'<button type="button" class="palette-swatch" data-color="'+c+'" title="'+c+'" aria-label="'+c+'" style="background:'+c+'"></button>').join("");trigger.addEventListener("click",()=>{panel.hidden=!panel.hidden;document.querySelectorAll(".color-palette").forEach(p=>{if(p!==panel)p.hidden=true})});panel.addEventListener("click",e=>{const b=e.target.closest("[data-color]");if(!b)return;preview.style.background=b.dataset.color;panel.dataset.selected=b.dataset.color;panel.hidden=true});}}
setupPalettes();
// Delegated capture handlers for primary display controls; prevent overlay or
// stale direct listeners from swallowing these clicks.
document.addEventListener("click",function(e){
 const target=e.target.closest("#fullscreenToggle,#saveTheme");
 if(!target)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 if(target.id==="fullscreenToggle"){
   const stage=document.querySelector(".stage");
   try{if(document.fullscreenElement){document.exitFullscreen().catch(err=>console.warn(err));}else{const request=stage.requestFullscreen();if(request&&request.catch)request.catch(err=>console.warn("Fullscreen unavailable",err));}}
   catch(err){console.warn("Fullscreen unavailable",err)}
   return;
 }
 try{
   const stage=document.querySelector(".stage");
   const t={theme:$("#themeSelect").value,size:$("#sizeSelect").value,timerFont:$("#timerFontSelect").value,headingFont:$("#headingFontSelect").value,timerColor:$("#timerColorPalette").dataset.selected||stage.dataset.timerColor||"#f7c66a",headingColor:$("#headingColorPalette").dataset.selected||stage.dataset.headingColor||"#f3f4f6",progress:$("#progressToggle").checked,warn5:$("#warn5").checked,warn1:$("#warn1").checked,warn10:$("#warn10").checked,sound:$("#soundToggle").checked,finishSound:$("#finishSound").checked};
   localStorage.setItem(themeKey,JSON.stringify(t));applyTheme(t);warned.clear();$("#themePanel").hidden=true;
 }catch(err){console.error("Apply display settings failed",err);alert("Pengaturan tampilan gagal diterapkan. Periksa Console browser.");}
},true);

// Defensive delegated click handler: keep the settings toggle functional even if
// another display control's initialization fails or a nested layer intercepts it.
document.addEventListener("click",function(e){const btn=e.target.closest("#themeToggle");if(!btn)return;e.preventDefault();e.stopPropagation();const panel=document.getElementById("themePanel");if(panel)panel.hidden=!panel.hidden;},true);

let warned=new Set(),audioCtx,finishPlayed=false;function beep(){try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type="sine";osc.frequency.value=880;gain.gain.value=.07;osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+.22)}catch(e){console.warn("Audio warning unavailable",e)}}
function finishChime(){try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();[880,660,880].forEach((freq,i)=>{const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),start=audioCtx.currentTime+i*.24;osc.type="sine";osc.frequency.value=freq;gain.gain.value=.075;osc.connect(gain);gain.connect(audioCtx.destination);osc.start(start);osc.stop(start+.18)})}catch(e){console.warn("Finish audio unavailable",e)}}
function checkWarnings(left){if(!room||room.status!=="running")return;const opts=readTheme(),thresholds=[["5",300,opts.warn5!==false],["1",60,opts.warn1!==false],["10",10,opts.warn10!==false]];let active="";for(const [key,seconds,enabled] of thresholds){if(enabled&&left<=seconds&&left>0){active=key;if(!warned.has(key)){warned.add(key);if(opts.sound!==false)beep()}break}}document.querySelector(".stage").dataset.warning=active;}

function readTheme(){try{return JSON.parse(localStorage.getItem(themeKey)||"{}")}catch{return{}}}
applyTheme(readTheme());
const fullBtn=$("fullscreenToggle");
function syncFullscreen(){fullBtn.textContent=document.fullscreenElement?"⤢ Keluar layar penuh":"⛶ Layar penuh"}
fullBtn.addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector(".stage").requestFullscreen()}catch(e){console.warn("Fullscreen unavailable",e)}});
document.addEventListener("fullscreenchange",syncFullscreen);syncFullscreen();
document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="f"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=="INPUT"&&e.target.tagName!=="SELECT"&&e.target.tagName!=="TEXTAREA"){e.preventDefault();fullBtn.click()}});
$("themeToggle").addEventListener("click",()=>{$("themePanel").hidden=!$("themePanel").hidden});
$("saveTheme").addEventListener("click",()=>{const t={theme:$("themeSelect").value,size:$("sizeSelect").value,timerFont:$("timerFontSelect").value,headingFont:$("headingFontSelect").value,timerColor:$("timerColorPalette").dataset.selected||document.querySelector(".stage").dataset.timerColor||"#f7c66a",headingColor:$("headingColorPalette").dataset.selected||document.querySelector(".stage").dataset.headingColor||"#f3f4f6",progress:$("progressToggle").checked,warn5:$("warn5").checked,warn1:$("warn1").checked,warn10:$("warn10").checked,sound:$("soundToggle").checked,finishSound:$("finishSound").checked};localStorage.setItem(themeKey,JSON.stringify(t));applyTheme(t);warned.clear();$("themePanel").hidden=true});
window.addEventListener("storage",e=>{if(e.key===themeKey)applyTheme(readTheme())});

function fromRow(r){return{id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at?new Date(r.ends_at).getTime():null,color:r.color||"mint-bg"}}
function loadLocal(){for(const k of Object.keys(localStorage).filter(k=>k.startsWith("timerstudio.rooms."))){try{const r=JSON.parse(localStorage.getItem(k)||"[]").find(x=>x.id===id);if(r){room=r;return true}}catch{}}return false}
function paint(){if(!room){$("name").textContent="Ruang timer tidak ditemukan";$("clock").textContent="--:--";$("state").textContent="Silakan buka display dari dashboard";return}
if(room.status==="running")finishPlayed=false;else if(room.status==="finished"&&!finishPlayed){finishPlayed=true;if(readTheme().finishSound!==false)finishChime()}
const left=room.status==="running"?Math.max(0,Math.ceil(((typeof room.endsAt==="number"?room.endsAt:new Date(room.endsAt).getTime())-Date.now())/1000)):Math.max(0,room.remaining);checkWarnings(left);
$("name").textContent=room.name;$("clock").textContent=fmt(left);$("duration").textContent=fmt(room.duration*60)+" DURASI";
$("state").textContent=room.status==="running"?"TIMER BERJALAN":room.status==="paused"?"TIMER DIJEDA":room.status==="finished"||left===0?"WAKTU HABIS":"MENUNGGU TIMER DIMULAI";
$("progress").style.width=Math.min(100,Math.max(0,left/(room.duration*60)*100))+"%"}
if(!token)loadLocal();finishPlayed=room?.status==="finished";paint();
if(token&&window.supabase?.createClient){
client=window.supabase.createClient("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
async function refreshPublic(){const {data,error}=await client.rpc("get_timer_room_display",{p_token:token});if(!error&&data?.length){room=fromRow(data[0]);paint()}else if(!room){room=null;paint()}}
refreshPublic().catch(()=>{});
setInterval(()=>refreshPublic().catch(()=>{}),1000);
}
setInterval(()=>{if(!token){loadLocal();paint()}},250);
window.addEventListener("storage",()=>{loadLocal();paint()});
window.addEventListener("beforeunload",()=>{if(client&&channel)client.removeChannel(channel)});
})();