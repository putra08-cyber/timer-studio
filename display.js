(()=>{
const params=new URLSearchParams(location.search),id=params.get("room"),$=s=>document.getElementById(s);let token=params.get("token")||localStorage.getItem("timerstudio.display.paired.token");
const previewMode=params.get("preview")==="1";
if(!token&&!params.get("preview")){
 const stage=document.querySelector(".stage"),pairScreen=$("pairingScreen");
 if(stage)stage.hidden=true;if(pairScreen)pairScreen.hidden=false;
 const pairClient=window.supabase?.createClient?.("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
 $("pairingForm")?.addEventListener("submit",async e=>{e.preventDefault();const code=$("pairingCode").value.trim(),msg=$("pairingMessage"),btn=$("pairingSubmit");if(!pairClient){msg.textContent="Koneksi database belum siap. Periksa internet lalu muat ulang.";return}btn.disabled=true;btn.textContent="Menghubungkan…";msg.textContent="Memvalidasi kode pairing…";try{const {data,error}=await pairClient.rpc("redeem_timer_display_pair_code",{p_code:code});if(error)throw error;const pairedToken=data?.[0]?.display_token;if(!pairedToken)throw new Error("Kode tidak valid atau sudah digunakan.");localStorage.setItem("timerstudio.display.paired.token",pairedToken);msg.textContent="Berhasil terhubung. Membuka Display…";location.replace("display.html?token="+encodeURIComponent(pairedToken));}catch(err){msg.textContent=err.message||"Kode salah, kedaluwarsa, atau telah digunakan.";btn.disabled=false;btn.textContent="Hubungkan Display"}});
}

const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};
let room,channel,client,roomSyncChannel,clockOffset=0,clockSamples=[];
async function syncServerClock(){const t0=Date.now(),{data,error}=await client.rpc("timer_room_clock",{p_token:token}),t1=Date.now();if(error||data==null)return;clockSamples.push(t1-t0);if(clockSamples.length>9)clockSamples.shift();clockOffset=Number(data)-((t0+t1)/2)}
const serverNow=()=>Date.now()+clockOffset;
if(previewMode){
 let previewRoom={id:"preview",name:"Nama ruang timer",duration:10,remaining:600,status:"running",endsAt:Date.now()+600000,color:"mint-bg",logoUrl:"",activityName:"SESI TIMER",displayConfig:{}};
 function paintPreviewConfig(config){room={...previewRoom,...config,endsAt:Date.now()+Math.max(0,Number(config.remaining)||0)*1000};const cfg=room.displayConfig||{},stage=document.querySelector(".stage");stage.dataset.timerStyle=cfg.style||"digital";stage.dataset.timerFont=cfg.font||"mono";stage.style.setProperty("--digit-color",cfg.digitColor||"#f4f6fa");stage.style.setProperty("--solid-background",cfg.background||"#10131a");stage.style.setProperty("--progress-height",(cfg.progressHeight||5)+"px");stage.style.setProperty("--progress-fill",cfg.progressColor||"linear-gradient(90deg,#8cf0cf,#9db9ff)");$("activityCaption").textContent=room.activityName||"SESI TIMER";$("activityCaption").style.display=cfg.showActivity===false?"none":"block";$("name").textContent=room.name||"Nama ruang timer";$("name").style.display=cfg.showRoomName===false?"none":"block";$("progress").parentElement.style.display=cfg.showProgress===false?"none":"block";const logo=$("roomLogo");if(room.logoUrl){if(logo.getAttribute("src")!==room.logoUrl){logo.onerror=()=>{logo.hidden=true};logo.src=room.logoUrl}logo.hidden=false}else{if(logo.hasAttribute("src"))logo.removeAttribute("src");logo.hidden=true}$("clock").textContent=fmt(room.remaining);$("duration").textContent=fmt(room.duration*60)+" DURASI";$("state").textContent="TIMER BERJALAN";$("progress").style.width="65%";$("themePanel").hidden=true}
 window.addEventListener("message",e=>{if(e.origin!==location.origin||e.data?.type!=="TIMER_STUDIO_LIVE_PREVIEW")return;paintPreviewConfig(e.data.config||{})});
 paintPreviewConfig(previewRoom);setInterval(()=>{if(room?.status==="running"){$("clock").textContent=fmt(Math.max(0,Math.ceil((room.endsAt-Date.now())/1000)));}},250);
 return;
}

const themeKey="timerstudio.display.theme."+id;
function applyTheme(t){const stage=document.querySelector(".stage");if(!stage)return;stage.dataset.theme=t.theme||"midnight";stage.dataset.size=t.size||"normal";stage.dataset.progress=t.progress===false?"off":"on";$("themeSelect").value=stage.dataset.theme;$("sizeSelect").value=stage.dataset.size;$("progressToggle").checked=stage.dataset.progress!=="off";$("warn5").checked=t.warn5!==false;$("warn1").checked=t.warn1!==false;$("warn10").checked=t.warn10!==false;$("soundToggle").checked=t.sound!==false;$("finishSound").checked=t.finishSound!==false}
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
$("saveTheme").addEventListener("click",()=>{const t={theme:$("themeSelect").value,size:$("sizeSelect").value,progress:$("progressToggle").checked,warn5:$("warn5").checked,warn1:$("warn1").checked,warn10:$("warn10").checked,sound:$("soundToggle").checked,finishSound:$("finishSound").checked};localStorage.setItem(themeKey,JSON.stringify(t));applyTheme(t);warned.clear();$("themePanel").hidden=true});
window.addEventListener("storage",e=>{if(e.key===themeKey)applyTheme(readTheme())});

function fromRow(r){return{id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at?new Date(r.ends_at).getTime():null,color:r.color||"mint-bg",logoUrl:r.logo_url||"",activityName:r.activity_name||"",displayConfig:r.display_config||{}}}
function loadLocal(){for(const k of Object.keys(localStorage).filter(k=>k.startsWith("timerstudio.rooms."))){try{const r=JSON.parse(localStorage.getItem(k)||"[]").find(x=>x.id===id);if(r){room=r;return true}}catch{}}return false}
function paint(){if(!room){$("name").textContent="Ruang timer tidak ditemukan";$("clock").textContent="--:--";$("state").textContent="Silakan buka display dari dashboard";return}
if(room.status==="running")finishPlayed=false;else if(room.status==="finished"&&!finishPlayed){finishPlayed=true;if(readTheme().finishSound!==false)finishChime()}
const left=room.status==="running"?Math.max(0,Math.ceil(((typeof room.endsAt==="number"?room.endsAt:new Date(room.endsAt).getTime())-serverNow())/1000)):Math.max(0,room.remaining);checkWarnings(left);
const cfg=room.displayConfig||{};const stage=document.querySelector(".stage");stage.dataset.timerStyle=cfg.style||"digital";stage.dataset.timerFont=cfg.font||"mono";stage.style.setProperty("--digit-color",cfg.digitColor||"#f4f6fa");stage.style.setProperty("--solid-background",cfg.background||"#10131a");stage.style.setProperty("--progress-height",(cfg.progressHeight||5)+"px");stage.style.setProperty("--progress-fill",cfg.progressColor||"linear-gradient(90deg,#8cf0cf,#9db9ff)");$("activityCaption").textContent=room.activityName||"SESI TIMER";$("activityCaption").style.display=cfg.showActivity===false?"none":"block";$("name").style.display=cfg.showRoomName===false?"none":"block";$("progress").parentElement.style.display=cfg.showProgress===false?"none":"block";const logo=$("roomLogo");if(room.logoUrl){if(logo.getAttribute("src")!==room.logoUrl){logo.onerror=()=>{logo.hidden=true};logo.src=room.logoUrl}logo.hidden=false}else{if(logo.hasAttribute("src"))logo.removeAttribute("src");logo.hidden=true}$("name").textContent=room.name;$("clock").textContent=fmt(left);$("duration").textContent=fmt(room.duration*60)+" DURASI";
$("state").textContent=room.status==="running"||room.status==="paused"?"TIMER AKTIF":room.status==="finished"||left===0?"WAKTU HABIS":"MENUNGGU TIMER DIMULAI";
$("progress").style.width=Math.min(100,Math.max(0,left/(room.duration*60)*100))+"%";stage.style.setProperty("--progress-angle",Math.min(100,Math.max(0,left/(room.duration*60)*100))*3.6+"deg")}
if(!token)loadLocal();finishPlayed=room?.status==="finished";paint();
if(token&&!window.supabase?.createClient){
console.error("Supabase JS SDK tidak termuat pada Display.");
$("name").textContent="Koneksi Display belum siap";$("clock").textContent="--:--";$("state").textContent="Library Supabase tidak termuat. Muat ulang halaman atau periksa koneksi CDN."; $("duration").textContent="";
}
if(token&&window.supabase?.createClient){
client=window.supabase.createClient("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
async function refreshPublic(){const {data,error}=await client.rpc("get_timer_room_display",{p_token:token});if(error){console.error("Display token RPC failed:",error);if(!room){$("name").textContent="Gagal menghubungkan Display";$("clock").textContent="--:--";$("state").textContent=error.message||"RPC get_timer_room_display gagal";$("duration").textContent="";}return}if(data?.length){room=fromRow(data[0]);paint();if(!roomSyncChannel){roomSyncChannel=client.channel("timer-room-sync:"+room.id);roomSyncChannel.on("broadcast",{event:"room-updated"},({payload})=>{if(payload?.room){const incoming=payload.room,previousConfig=room?.displayConfig,previousLogo=room?.logoUrl;room=fromRow(incoming);if(incoming.display_config==null)room.displayConfig=previousConfig||{};if(!incoming.logo_url&&previousLogo)room.logoUrl=previousLogo;paint()}}).subscribe()}}else if(!room){$("name").textContent="Token Display tidak valid";$("clock").textContent="--:--";$("state").textContent="Tautan tidak cocok atau telah dicabut. Buka Display baru dari Dashboard."; $("duration").textContent="";}}
syncServerClock().then(()=>refreshPublic()).catch(()=>refreshPublic());
setInterval(()=>syncServerClock().catch(()=>{}),2000);
setInterval(()=>refreshPublic().catch(()=>{}),5000);
}
setInterval(()=>{if(!token)loadLocal();if(room)paint()},250);
window.addEventListener("storage",()=>{loadLocal();paint()});
window.addEventListener("beforeunload",()=>{if(client&&channel)client.removeChannel(channel)});
})();