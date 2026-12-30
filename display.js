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
 function paintPreviewConfig(config){room={...previewRoom,...config,endsAt:Date.now()+Math.max(0,Number(config.remaining)||0)*1000};const cfg=room.displayConfig||{},stage=document.querySelector(".stage");stage.dataset.timerStyle=cfg.style||"digital";stage.dataset.timerFont=cfg.font||"mono";stage.style.setProperty("--digit-color",cfg.digitColor||"#f4f6fa");stage.style.setProperty("--solid-background",cfg.background||"#10131a");stage.style.setProperty("--progress-height",(cfg.progressHeight||5)+"px");stage.style.setProperty("--progress-fill",cfg.progressColor||"linear-gradient(90deg,#8cf0cf,#9db9ff)");checkWarnings(left);$("activityCaption").textContent=room.activityName||"SESI TIMER";$("activityCaption").style.display=cfg.showActivity===false?"none":"block";$("name").textContent=room.name||"Nama ruang timer";$("name").style.display=cfg.showRoomName===false?"none":"block";$("progress").parentElement.style.display=cfg.showProgress===false?"none":"block";const logo=$("roomLogo");if(room.logoUrl){if(logo.getAttribute("src")!==room.logoUrl){logo.onerror=()=>{logo.hidden=true};logo.src=room.logoUrl}logo.hidden=false}else{if(logo.hasAttribute("src"))logo.removeAttribute("src");logo.hidden=true}$("clock").textContent=fmt(room.remaining);$("duration").textContent=fmt(room.duration*60)+" DURASI";$("state").textContent="TIMER BERJALAN";$("progress").style.width="65%";$("themePanel").hidden=true}
 window.addEventListener("message",e=>{if(e.origin!==location.origin||e.data?.type!=="TIMER_STUDIO_LIVE_PREVIEW")return;paintPreviewConfig(e.data.config||{})});
 paintPreviewConfig(previewRoom);setInterval(()=>{if(room?.status==="running"){$("clock").textContent=fmt(Math.max(0,Math.ceil((room.endsAt-Date.now())/1000)));}},250);
 return;
}

const themeKey="timerstudio.display.theme."+id;
function applyTheme(t){const stage=document.querySelector(".stage");if(!stage)return;stage.dataset.theme=t.theme||"midnight";stage.dataset.size=t.size||"normal";stage.dataset.progress=t.progress===false?"off":"on";$("themeSelect").value=stage.dataset.theme;$("sizeSelect").value=stage.dataset.size;$("progressToggle").checked=stage.dataset.progress!=="off"}
let warned=new Set(),audioCtx=null,activeNotificationOscillators=new Set(),activeNotificationAudios=new Set(),notificationAudioQueue=[],notificationAudioPlaying=false,notificationAudioGeneration=0,notificationAudioBuffers=new Map();
function stopNotificationAudio(){
 notificationAudioGeneration++;
 for(const source of activeNotificationOscillators){try{source.stop()}catch(e){}}
 activeNotificationOscillators.clear();
 for(const audio of activeNotificationAudios){try{audio.pause();audio.currentTime=0;clearTimeout(audio._notifLimit)}catch(e){}}
 activeNotificationAudios.clear();
 notificationAudioQueue=[];
 notificationAudioPlaying=false;
}
let htmlAudioUnlocked=false,unlockAudioElement=null;
function unlockNotificationAudio(){
 try{
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(AudioContextClass){audioCtx=audioCtx||new AudioContextClass();if(audioCtx.state==="suspended")audioCtx.resume().catch(e=>console.warn("AudioContext resume blocked",e));}
 }catch(e){console.warn("Notification audio unlock unavailable",e)}
 if(htmlAudioUnlocked)return;
 try{
  unlockAudioElement=unlockAudioElement||new Audio("/assets/notif/pendek1.wav");
  unlockAudioElement.preload="auto";unlockAudioElement.volume=0;
  const p=unlockAudioElement.play();
  if(p&&p.then)p.then(()=>{htmlAudioUnlocked=true;unlockAudioElement.pause();try{unlockAudioElement.currentTime=0}catch(e){}unlockAudioElement.volume=1}).catch(e=>console.warn("HTML audio unlock blocked; retrying on interaction",e));
 }catch(e){console.warn("HTML audio unlock unavailable",e)}
}
document.addEventListener("pointerdown",unlockNotificationAudio,{passive:true});
document.addEventListener("keydown",unlockNotificationAudio);
document.addEventListener("touchstart",unlockNotificationAudio,{passive:true});
async function getNotificationBuffer(path){
 if(notificationAudioBuffers.has(path))return notificationAudioBuffers.get(path);
 if(!audioCtx)throw new Error("AudioContext belum dibuat; klik Display sekali untuk mengaktifkan audio.");
 const response=await fetch(path,{cache:"force-cache"});
 if(!response.ok)throw new Error("HTTP "+response.status+" saat memuat "+path);
 const buffer=await response.arrayBuffer();
 const decoded=await audioCtx.decodeAudioData(buffer);
 notificationAudioBuffers.set(path,decoded);
 return decoded;
}
async function playNotificationQueue(){
 if(notificationAudioPlaying)return;
 notificationAudioPlaying=true;
 const generation=notificationAudioGeneration;
 try{
  while(notificationAudioQueue.length&&generation===notificationAudioGeneration){
   const path=notificationAudioQueue.shift();
   try{
    if(!audioCtx)throw new Error("AudioContext tidak tersedia.");
    if(audioCtx.state==="suspended")await audioCtx.resume();
    const buffer=await getNotificationBuffer(path);
    if(generation!==notificationAudioGeneration)break;
    if(audioCtx.state==="suspended")await audioCtx.resume();
    const source=audioCtx.createBufferSource();source.buffer=buffer;
    const gain=audioCtx.createGain();gain.gain.value=1;
    source.connect(gain);gain.connect(audioCtx.destination);
    activeNotificationOscillators.add(source);
    await new Promise(resolve=>{
     let settled=false;const finish=()=>{if(settled)return;settled=true;clearTimeout(source._notifLimit);activeNotificationOscillators.delete(source);resolve()};
     source.onended=finish;
     source._notifLimit=setTimeout(()=>{try{source.stop()}catch(e){}finish()},7000);
     try{source.start(0)}catch(e){finish();throw e}
    });
   }catch(e){console.error("Gagal memutar audio notifikasi via Web Audio:",path,e);
    // Fallback HTMLAudio untuk browser yang tidak mendukung decodeAudioData.
    try{await new Promise(resolve=>{const audio=new Audio(path);audio.volume=1;activeNotificationAudios.add(audio);const finish=()=>{activeNotificationAudios.delete(audio);resolve()};audio.onended=finish;audio.onerror=()=>{console.error("File suara gagal dimuat:",path);finish()};audio._notifLimit=setTimeout(()=>{audio.pause();finish()},7000);const p=audio.play();if(p?.catch)p.catch(err=>{console.error("HTMLAudio playback blocked:",err);finish()})})}catch(err){console.error("Fallback audio gagal:",err)}
   }
  }
 }finally{if(generation===notificationAudioGeneration)notificationAudioPlaying=false}
}
function playCustomWarningSound(value){
 if(value==="none"||!value)return;
 const file=/^(pendek[1-9]|panjang[1-6])$/.test(value)?value:null,kind=value==="long"?"long":"short",count=kind==="long"?6:9,index=Math.floor(Math.random()*count)+1,path="/assets/notif/"+(file||((kind==="long"?"panjang":"pendek")+index))+".wav";
 notificationAudioQueue.push(path);
 playNotificationQueue();
}
function checkWarnings(left){
 if(!room||room.status!=="running"){
  stopNotificationAudio();
  checkWarnings.previousLeft=null;
  checkWarnings.playedThresholds=new Set();
  checkWarnings.test50Played=false;
  return;
 }
 const previousLeft=checkWarnings.previousLeft;
 const test50Crossed=previousLeft!==null&&previousLeft!==undefined&&previousLeft>50&&left<=50;
 const test50StartsAtTarget=(previousLeft===null||previousLeft===undefined)&&left===50;
 if((test50Crossed||test50StartsAtTarget)&&!checkWarnings.test50Played){
  checkWarnings.test50Played=true;
  playCustomWarningSound("pendek1");
 }
 const custom=room.displayConfig?.warnings;
 if(!Array.isArray(custom)){
  document.querySelector(".stage").dataset.warning="";
  checkWarnings.previousLeft=left;
  return;
 }
 const defaults=[300,60,10];
 const warnings=custom.slice(0,3).map((w,i)=>({
  enabled:!!w?.enabled,
  seconds:Math.max(1,Number(w?.seconds)||defaults[i]),
  sound:w?.sound||"none",
  i
 }));
 const settingsKey=JSON.stringify(warnings.map(w=>({enabled:w.enabled,seconds:w.seconds,sound:w.sound})));
 if(checkWarnings.settingsKey!==settingsKey){
  checkWarnings.settingsKey=settingsKey;
  checkWarnings.playedThresholds=new Set();
 }
 if(!(checkWarnings.playedThresholds instanceof Set))checkWarnings.playedThresholds=new Set();

 // Satu evaluasi ambang untuk warna preset dan suara notifikasi.
 const active=warnings.filter(w=>w.enabled).sort((a,b)=>b.seconds-a.seconds);
 const reached=active.filter(w=>left<=w.seconds&&left>0);
 reached.forEach(w=>{
  const crossed=previousLeft!==null&&previousLeft!==undefined&&previousLeft>w.seconds&&left<=w.seconds;
  const startsAtThreshold=(previousLeft===null||previousLeft===undefined)&&left===w.seconds;
  const thresholdKey=w.i+":"+w.seconds;
  if((crossed||startsAtThreshold)&&!checkWarnings.playedThresholds.has(thresholdKey)){
   checkWarnings.playedThresholds.add(thresholdKey);
   playCustomWarningSound(w.sound);
  }
 });

 const stage=document.querySelector(".stage"),cfg=room.displayConfig||{};
 stage.dataset.warning="";
 if(cfg.presetId==="premium"){
  const urgency=reached.length?Math.min(reached.length,active.length):0;
  const palettes={
   1:{bg:"#641C2B",fg:"#FFF1F2"},
   2:[{bg:"#66320F",fg:"#FFE1B3"},{bg:"#641C2B",fg:"#FFF1F2"}],
   3:[{bg:"#5B4A0D",fg:"#FFF1A6"},{bg:"#66320F",fg:"#FFE1B3"},{bg:"#641C2B",fg:"#FFF1F2"}]
  };
  const colors=palettes[active.length];
  if(urgency&&colors){
   const c=active.length===1?colors:colors[urgency-1];
   stage.style.background=c.bg;
   stage.querySelector(".timer").style.background=c.bg;
   document.getElementById("clock").style.color=c.fg;
   stage.dataset.urgency="active";
  }else{
   stage.style.background=cfg.background||"";
   stage.querySelector(".timer").style.background="";
   document.getElementById("clock").style.color=cfg.digitColor||"#f4f6fa";
   stage.dataset.urgency="";
  }
 }
 checkWarnings.previousLeft=left;
}

function readTheme(){try{return JSON.parse(localStorage.getItem(themeKey)||"{}")}catch{return{}}}
applyTheme(readTheme());
const fullBtn=$("fullscreenToggle");
function syncFullscreen(){fullBtn.textContent=document.fullscreenElement?"⤢ Keluar layar penuh":"⛶ Layar penuh"}
fullBtn.addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector(".stage").requestFullscreen()}catch(e){console.warn("Fullscreen unavailable",e)}});
document.addEventListener("fullscreenchange",syncFullscreen);syncFullscreen();
document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="f"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=="INPUT"&&e.target.tagName!=="SELECT"&&e.target.tagName!=="TEXTAREA"){e.preventDefault();fullBtn.click()}});
$("themeToggle").addEventListener("click",()=>{$("themePanel").hidden=!$("themePanel").hidden});
$("saveTheme").addEventListener("click",()=>{const t={theme:$("themeSelect").value,size:$("sizeSelect").value,progress:$("progressToggle").checked};localStorage.setItem(themeKey,JSON.stringify(t));applyTheme(t);warned.clear();$("themePanel").hidden=true});
window.addEventListener("storage",e=>{if(e.key===themeKey)applyTheme(readTheme())});

function fromRow(r){return{id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at?new Date(r.ends_at).getTime():null,color:r.color||"mint-bg",logoUrl:r.logo_url||"",activityName:r.activity_name||"",displayConfig:r.display_config||{}}}
function loadLocal(){for(const k of Object.keys(localStorage).filter(k=>k.startsWith("timerstudio.rooms."))){try{const r=JSON.parse(localStorage.getItem(k)||"[]").find(x=>x.id===id);if(r){room=r;return true}}catch{}}return false}
function paint(){if(!room){$("name").textContent="Ruang timer tidak ditemukan";$("clock").textContent="--:--";$("state").textContent="Silakan buka display dari dashboard";return}

const left=room.status==="running"?Math.max(0,Math.ceil(((typeof room.endsAt==="number"?room.endsAt:new Date(room.endsAt).getTime())-serverNow())/1000)):Math.max(0,room.remaining);
const cfg=room.displayConfig||{};const stage=document.querySelector(".stage");stage.dataset.timerStyle=cfg.style||"digital";stage.dataset.timerFont=cfg.font||"mono";stage.style.setProperty("--digit-color",cfg.digitColor||"#f4f6fa");stage.style.setProperty("--solid-background",cfg.background||"#10131a");stage.style.setProperty("--progress-height",(cfg.progressHeight||5)+"px");stage.style.setProperty("--progress-fill",cfg.progressColor||"linear-gradient(90deg,#8cf0cf,#9db9ff)");checkWarnings(left);$("activityCaption").textContent=room.activityName||"SESI TIMER";$("activityCaption").style.display=cfg.showActivity===false?"none":"block";$("name").style.display=cfg.showRoomName===false?"none":"block";$("progress").parentElement.style.display=cfg.showProgress===false?"none":"block";const logo=$("roomLogo");if(room.logoUrl){if(logo.getAttribute("src")!==room.logoUrl){logo.onerror=()=>{logo.hidden=true};logo.src=room.logoUrl}logo.hidden=false}else{if(logo.hasAttribute("src"))logo.removeAttribute("src");logo.hidden=true}$("name").textContent=room.name;$("clock").textContent=fmt(left);$("duration").textContent=fmt(room.duration*60)+" DURASI";
$("state").textContent=room.status==="running"||room.status==="paused"?"TIMER AKTIF":room.status==="finished"||left===0?"WAKTU HABIS":"MENUNGGU TIMER DIMULAI";
$("progress").style.width=Math.min(100,Math.max(0,left/(room.duration*60)*100))+"%";stage.style.setProperty("--progress-angle",Math.min(100,Math.max(0,left/(room.duration*60)*100))*3.6+"deg")}
if(!token)loadLocal();paint();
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