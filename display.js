(()=>{
const params=new URLSearchParams(location.search),id=params.get("room"),$=s=>document.getElementById(s);let token=params.get("token")||localStorage.getItem("timerstudio.display.paired.token");
const previewMode=params.get("preview")==="1";
if(!token&&!params.get("preview")){
 const stage=document.querySelector(".stage"),pairScreen=$("pairingScreen");
 if(stage)stage.hidden=true;if(pairScreen)pairScreen.hidden=false;
 const pairClient=window.supabase?.createClient?.("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
 $("pairingForm")?.addEventListener("submit",async e=>{e.preventDefault();const code=$("pairingCode").value.trim(),msg=$("pairingMessage"),btn=$("pairingSubmit");if(!pairClient){msg.textContent=window.TSI18n.t("display.msg.dbNotReady");return}btn.disabled=true;btn.textContent=window.TSI18n.t("display.msg.connecting");msg.textContent=window.TSI18n.t("display.msg.validating");try{const {data,error}=await pairClient.rpc("redeem_timer_display_pair_code",{p_code:code});if(error)throw error;const pairedToken=data?.[0]?.display_token;if(!pairedToken)throw new Error(window.TSI18n.t("display.msg.invalidCode"));localStorage.setItem("timerstudio.display.paired.token",pairedToken);msg.textContent=window.TSI18n.t("display.msg.connected");location.replace("display.html?token="+encodeURIComponent(pairedToken));}catch(err){msg.textContent=err.message||window.TSI18n.t("display.msg.invalidExpired");btn.disabled=false;btn.textContent=window.TSI18n.t("display.pair.button")}});
}

const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};const fmtSigned=n=>{n=Math.ceil(Number(n)||0);const sign=n<0?"-":"";n=Math.abs(n);return sign+String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};
let room,channel,client,roomSyncChannel,clockOffset=0,clockSamples=[];let startCountdownOverlay=null,startCountdownInterval=null,startCountdownHideTimeout=null;
async function syncServerClock(){const t0=Date.now(),{data,error}=await client.rpc("timer_room_clock",{p_token:token}),t1=Date.now();if(error||data==null)return;clockSamples.push(t1-t0);if(clockSamples.length>9)clockSamples.shift();clockOffset=Number(data)-((t0+t1)/2)}
const serverNow=()=>Date.now()+clockOffset;
// Auto-fit countdown digits to the available width without changing the configured preset size.
function fitClockFont(){
 const clock=$("clock");if(!clock)return;
 clock.style.fontSize="";
 const baseSize=parseFloat(getComputedStyle(clock).fontSize)||190;
 const parent=clock.parentElement;
 const style=getComputedStyle(clock);
 const available=Math.max(0,(parent.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0))*.90); // retain 5% breathing room on each side
 if(!available)return;
 const probe=clock.cloneNode(false);
 probe.textContent=clock.textContent||"";
 probe.style.cssText+=";position:absolute!important;left:-100000px!important;top:0!important;width:max-content!important;max-width:none!important;white-space:nowrap!important;transform:none!important;margin:0!important;";
 document.body.appendChild(probe);
 probe.style.fontSize=baseSize+"px";
 const textWidth=probe.getBoundingClientRect().width;
 if(textWidth>available){
  // Font metrics scale linearly; fit to width and retain at least half the preset size.
  clock.style.fontSize=Math.max(baseSize*.5,baseSize*available/textWidth)+"px";
 }
 probe.remove();
}
window.addEventListener("resize",fitClockFont);
if(previewMode){
 let previewRoom={id:"preview",name:window.TSI18n.t("display.preview.roomName"),duration:10,remaining:600,status:"running",endsAt:Date.now()+600000,color:"mint-bg",logoUrl:"",activityName:window.TSI18n.t("display.activity.default"),displayConfig:{}};
 function paintPreviewConfig(config){room={...previewRoom,...config,endsAt:Date.now()+Math.max(0,Number(config.remaining)||0)*1000};const cfg=room.displayConfig||{},stage=document.querySelector(".stage");stage.dataset.timerStyle=cfg.style||"digital";stage.dataset.timerFont=cfg.font||"mono";stage.style.setProperty("--digit-color",cfg.digitColor||"#f4f6fa");stage.style.setProperty("--solid-background",cfg.background||"#10131a");stage.style.setProperty("--progress-height",(cfg.progressHeight||5)+"px");stage.style.setProperty("--progress-fill",cfg.progressColor||"linear-gradient(90deg,#8cf0cf,#9db9ff)");checkWarnings(Math.max(0,Number(room.remaining)||0));$("activityCaption").textContent=room.activityName||window.TSI18n.t("display.preview.activityName");$("activityCaption").hidden=cfg.showActivity===false;$("activityCaption").style.display=cfg.showActivity===false?"none":"";$("name").textContent=room.name||window.TSI18n.t("display.preview.roomName");$("name").style.display=cfg.showRoomName===false?"none":"block";$("progress").parentElement.style.display=cfg.showProgress===false||stage.dataset.progress==="off"?"none":"";const logo=$("roomLogo");if(room.logoUrl){if(logo.getAttribute("src")!==room.logoUrl){logo.onerror=()=>{logo.hidden=true};logo.src=room.logoUrl}logo.hidden=false}else{if(logo.hasAttribute("src"))logo.removeAttribute("src");logo.hidden=true}$("clock").textContent=fmt(room.remaining);fitClockFont();$("duration").textContent=fmt(room.duration*60)+" "+window.TSI18n.t("display.duration");$("state").textContent=window.TSI18n.t("display.state.running");$("progress").style.width="65%";$("themePanel").hidden=true}
 window.addEventListener("message",e=>{if(e.origin!==location.origin||e.data?.type!=="TIMER_STUDIO_LIVE_PREVIEW")return;paintPreviewConfig(e.data.config||{})});
 paintPreviewConfig(previewRoom);setInterval(()=>{if(room?.status==="running"){$("clock").textContent=fmt(Math.max(0,Math.ceil((room.endsAt-Date.now())/1000)));}},250);
 return;
}

const themeKey="timerstudio.display.theme."+id;
function applyTheme(t){const stage=document.querySelector(".stage");if(!stage)return;stage.dataset.theme=t.theme||"midnight";stage.dataset.size=t.size||"normal";stage.dataset.progress=t.progress===false?"off":"on";$("themeSelect").value=stage.dataset.theme;$("sizeSelect").value=stage.dataset.size;$("progressToggle").checked=stage.dataset.progress!=="off";const progressTrack=$("progress")?.parentElement;if(progressTrack)progressTrack.style.display=stage.dataset.progress==="off"||room?.displayConfig?.showProgress===false?"none":""}
let warned=new Set(),audioCtx=null,activeNotificationOscillators=new Set(),activeNotificationAudios=new Set(),notificationAudioGeneration=0,notificationAudioBuffers=new Map(),notificationAudioBufferPromises=new Map();
function stopNotificationAudio(){
 notificationAudioGeneration++;
 for(const source of activeNotificationOscillators){try{source.stop()}catch(e){}}
 activeNotificationOscillators.clear();
 for(const audio of activeNotificationAudios){try{audio.pause();audio.currentTime=0;clearTimeout(audio._notifLimit)}catch(e){}}
 activeNotificationAudios.clear();
}
let htmlAudioUnlocked=false,unlockAudioElement=null,notificationAudioPreloadStarted=false,notificationSoundEnabled=false;
const notificationSoundToggle=document.getElementById("notificationSoundToggle");
function setAudioUnlockedUI(){if(notificationSoundEnabled&&notificationSoundToggle){notificationSoundToggle.textContent=window.TSI18n.t("display.sound.on");notificationSoundToggle.setAttribute("aria-pressed","true");document.documentElement.dataset.audioUnlocked="true"}}
notificationSoundToggle?.addEventListener("click",()=>{
 if(notificationSoundEnabled){notificationSoundEnabled=false;stopNotificationAudio();notificationSoundToggle.textContent=window.TSI18n.t("display.sound.off");notificationSoundToggle.setAttribute("aria-pressed","false");document.documentElement.dataset.audioUnlocked="false";return}
 notificationSoundEnabled=true;notificationSoundToggle.textContent=window.TSI18n.t("display.sound.on");notificationSoundToggle.setAttribute("aria-pressed","true");unlockNotificationAudio();
});
function getNotificationAudioContext(){
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)return null;
 audioCtx=audioCtx||new AudioContextClass();
 return audioCtx;
}
async function getNotificationBuffer(path){
 if(notificationAudioBuffers.has(path))return notificationAudioBuffers.get(path);
 if(notificationAudioBufferPromises.has(path))return notificationAudioBufferPromises.get(path);
 const ctx=getNotificationAudioContext();
 if(!ctx)throw new Error("AudioContext tidak didukung browser.");
 const promise=(async()=>{
  const response=await fetch(path,{cache:"force-cache"});
  if(!response.ok)throw new Error("HTTP "+response.status+" saat memuat "+path);
  const buffer=await response.arrayBuffer();
  const decoded=await ctx.decodeAudioData(buffer);
  notificationAudioBuffers.set(path,decoded);
  return decoded;
 })();
 notificationAudioBufferPromises.set(path,promise);
 try{return await promise}finally{notificationAudioBufferPromises.delete(path)}
}
function preloadNotificationSounds(){
 if(notificationAudioPreloadStarted)return;
 notificationAudioPreloadStarted=true;
 const paths=Array.from({length:9},(_,i)=>"/assets/notif/pendek"+(i+1)+".wav").concat(Array.from({length:6},(_,i)=>"/assets/notif/panjang"+(i+1)+".wav"));
 Promise.all(paths.map(path=>getNotificationBuffer(path).catch(e=>console.warn("Preload suara notifikasi gagal:",path,e)))).then(()=>console.info("Preload suara notifikasi selesai"));
}
function unlockNotificationAudio(){
 try{
  const ctx=getNotificationAudioContext();
  if(ctx&&ctx.state==="suspended")ctx.resume().then(()=>{if(ctx.state==="running")setAudioUnlockedUI()}).catch(e=>console.warn("AudioContext resume blocked",e));else if(ctx&&ctx.state==="running")setAudioUnlockedUI();
  if(ctx)preloadNotificationSounds();
 }catch(e){console.warn("Notification audio unlock unavailable",e)}
 if(htmlAudioUnlocked)return;
 try{
  unlockAudioElement=unlockAudioElement||new Audio("/assets/notif/pendek1.wav");
  unlockAudioElement.preload="auto";unlockAudioElement.volume=0;
  const p=unlockAudioElement.play();
  if(p&&p.then)p.then(()=>{htmlAudioUnlocked=true;setAudioUnlockedUI();unlockAudioElement.pause();try{unlockAudioElement.currentTime=0}catch(e){}unlockAudioElement.volume=1}).catch(e=>console.warn("HTML audio unlock blocked; retrying on interaction",e));
 }catch(e){console.warn("HTML audio unlock unavailable",e)}
}
document.addEventListener("pointerdown",unlockNotificationAudio,{passive:true});
document.addEventListener("keydown",unlockNotificationAudio);
document.addEventListener("touchstart",unlockNotificationAudio,{passive:true});
async function playCustomWarningSound(value){
 if(!notificationSoundEnabled||value==="none"||!value)return;
 const file=/^(pendek[1-9]|panjang[1-6])$/.test(value)?value:null,kind=value==="long"?"long":"short",count=kind==="long"?6:9,index=Math.floor(Math.random()*count)+1,path="/assets/notif/"+(file||((kind==="long"?"panjang":"pendek")+index))+".wav";
 const generation=notificationAudioGeneration;
 try{
  const ctx=getNotificationAudioContext();
  if(!ctx)throw new Error("AudioContext tidak tersedia.");
  if(ctx.state==="suspended")await ctx.resume();
  const buffer=await getNotificationBuffer(path);
  if(generation!==notificationAudioGeneration)return;
  if(ctx.state==="suspended")await ctx.resume();
  if(generation!==notificationAudioGeneration)return;
  const source=ctx.createBufferSource();source.buffer=buffer;
  const gain=ctx.createGain();gain.gain.value=1;
  source.connect(gain);gain.connect(ctx.destination);
  activeNotificationOscillators.add(source);
  source.onended=()=>{clearTimeout(source._notifLimit);activeNotificationOscillators.delete(source)};
  source._notifLimit=setTimeout(()=>{try{source.stop()}catch(e){}activeNotificationOscillators.delete(source)},7000);
  source.start(ctx.currentTime);
 }catch(e){
  console.error("Gagal memutar audio notifikasi via Web Audio:",path,e);
  if(generation!==notificationAudioGeneration)return;
  try{
   const audio=new Audio(path);audio.volume=1;audio.preload="auto";activeNotificationAudios.add(audio);
   const finish=()=>{clearTimeout(audio._notifLimit);activeNotificationAudios.delete(audio)};
   audio.onended=finish;audio.onerror=()=>{console.error("File suara gagal dimuat:",path);finish()};
   audio._notifLimit=setTimeout(()=>{audio.pause();finish()},7000);
   const p=audio.play();if(p?.catch)p.catch(err=>{console.error("HTMLAudio playback blocked:",err);finish()});
  }catch(err){console.error("Fallback audio gagal:",err)}
 }
}
function checkWarnings(left){
 if(!room||room.status!=="running"){
  stopNotificationAudio();
  checkWarnings.previousLeft=null;
  checkWarnings.playedThresholds=new Set();
  return;
 }
 const previousLeft=checkWarnings.previousLeft;

 const custom=room.displayConfig?.warnings;
 if(!Array.isArray(custom)){
  document.querySelector(".stage").dataset.warning="";
  checkWarnings.previousLeft=left;
  return;
 }
 const defaults=[300,60,10];
 const warnings=custom.slice(0,3).map((w,i)=>({
  enabled:!!w?.enabled,
  seconds:Math.max(0,Number.isFinite(Number(w?.seconds))?Number(w.seconds):defaults[i]),
  sound:w?.sound||"none",
  i
 }));
 const settingsKey=JSON.stringify(warnings.map(w=>({enabled:w.enabled,seconds:w.seconds,sound:w.sound})));
 if(checkWarnings.settingsKey!==settingsKey){
  checkWarnings.settingsKey=settingsKey;
  checkWarnings.playedThresholds=new Set();
 }
 if(!(checkWarnings.playedThresholds instanceof Set))checkWarnings.playedThresholds=new Set();

 // Jika waktu ditambah dan countdown kembali ke atas ambang, izinkan suara diputar lagi saat ambang dilewati berikutnya.
 if(previousLeft!==null&&previousLeft!==undefined&&left>previousLeft){
  warnings.forEach(w=>{
   const thresholdKey=w.i+":"+w.seconds;
   if(left>w.seconds)checkWarnings.playedThresholds.delete(thresholdKey);
  });
 }

 // Satu evaluasi ambang untuk warna preset dan suara notifikasi.
 const active=warnings.filter(w=>w.enabled).sort((a,b)=>b.seconds-a.seconds);
 const reached=active.filter(w=>left<=w.seconds&&(left>0||w.seconds===0));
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
  // Preset 1: warna urgensi bertahap yang redup dan nyaman dilihat.
  // Background menjadi indikator utama; warna digit dipilih agar tetap kontras.
  const palettes={
   1:{bg:"#633A3D",fg:"#F4E8E4"},
   2:[{bg:"#665238",fg:"#F4EBDD"},{bg:"#633A3D",fg:"#F4E8E4"}],
   3:[{bg:"#35483A",fg:"#EAF0E6"},{bg:"#665238",fg:"#F4EBDD"},{bg:"#633A3D",fg:"#F4E8E4"}]
  };
  const colors=palettes[active.length];
  if(urgency&&colors){
   const c=active.length===1?colors:colors[urgency-1];
   stage.style.setProperty("--solid-background",c.bg);
   document.getElementById("clock").style.color=c.fg;
   stage.dataset.urgency="active";
  }else{
   stage.style.setProperty("--solid-background",cfg.background||"#10131a");
   document.getElementById("clock").style.color=cfg.digitColor||"#f4f6fa";
   stage.dataset.urgency="";
  }
 }
 checkWarnings.previousLeft=left;
}

function readTheme(){try{return JSON.parse(localStorage.getItem(themeKey)||"{}")}catch{return{}}}
applyTheme(readTheme());
const fullBtn=$("fullscreenToggle");
function syncFullscreen(){fullBtn.textContent=document.fullscreenElement?window.TSI18n.t("display.fullscreen.exit"):window.TSI18n.t("display.fullscreen")}
fullBtn.addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector(".stage").requestFullscreen()}catch(e){console.warn("Fullscreen unavailable",e)}});

document.addEventListener("fullscreenchange",syncFullscreen);syncFullscreen();

/* Keep the Display screen awake where the browser supports Screen Wake Lock.
   Isolated from timer countdown and room synchronization logic. */
let displayWakeLock=null, wakeLockUnsupportedNotified=false;
function showWakeLockNotice(message){
 let notice=document.getElementById("displayWakeLockNotice");
 if(!notice){
  notice=document.createElement("div");notice.id="displayWakeLockNotice";
  notice.style.cssText="position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;max-width:min(92vw,560px);padding:10px 14px;border-radius:12px;background:rgba(20,30,45,.92);color:#f4f6fa;font:500 13px/1.45 system-ui,sans-serif;text-align:center;box-shadow:0 6px 24px #0005;";
  document.body.appendChild(notice);
 }
 notice.textContent=message;notice.hidden=false;
}
function hideWakeLockNotice(){const notice=document.getElementById("displayWakeLockNotice");if(notice)notice.hidden=true}
async function requestDisplayWakeLock(){
 if(document.visibilityState!=="visible")return;
 if(!("wakeLock" in navigator)){
  if(!wakeLockUnsupportedNotified){
   wakeLockUnsupportedNotified=true;
   showWakeLockNotice(window.TSI18n.t("display.wakelock.unsupported"));
  }
  return;
 }
 try{
  if(displayWakeLock&&!displayWakeLock.released)return;
  displayWakeLock=await navigator.wakeLock.request("screen");
  displayWakeLock.addEventListener("release",()=>{displayWakeLock=null});
  hideWakeLockNotice();
 }catch(error){
  console.warn("Screen Wake Lock tidak dapat diaktifkan:",error);
  showWakeLockNotice(window.TSI18n.t("display.wakelock.failed"));
 }
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")requestDisplayWakeLock()});
window.addEventListener("pageshow",requestDisplayWakeLock);
window.addEventListener("focus",requestDisplayWakeLock);
requestDisplayWakeLock();

document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="f"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=="INPUT"&&e.target.tagName!=="SELECT"&&e.target.tagName!=="TEXTAREA"){e.preventDefault();fullBtn.click()}});
$("themeToggle").addEventListener("click",()=>{$("themePanel").hidden=!$("themePanel").hidden});
$("saveTheme").addEventListener("click",()=>{const t={theme:$("themeSelect").value,size:$("sizeSelect").value,progress:$("progressToggle").checked};localStorage.setItem(themeKey,JSON.stringify(t));applyTheme(t);warned.clear();$("themePanel").hidden=true});
window.addEventListener("storage",e=>{if(e.key===themeKey)applyTheme(readTheme())});

function ensureStartCountdownOverlay(){if(startCountdownOverlay)return startCountdownOverlay;startCountdownOverlay=document.createElement("div");startCountdownOverlay.id="startCountdownOverlay";startCountdownOverlay.style.cssText="position:absolute;inset:0;z-index:30;display:none;place-items:center;background:#050a12;backdrop-filter:none;";const foreground=document.createElement("div");foreground.id="startCountdownForeground";foreground.style.cssText="display:grid;place-items:center;width:100%;height:100%;background:transparent;color:#eafffa;font:900 clamp(64px,18vw,180px) Manrope,sans-serif;letter-spacing:-.06em;text-shadow:0 0 35px #18e0c988;transform-origin:center center;";startCountdownOverlay.appendChild(foreground);const stage=document.querySelector(".stage");if(stage){if(getComputedStyle(stage).position==="static")stage.style.position="relative";stage.appendChild(startCountdownOverlay)}return startCountdownOverlay}
function playStartCountdownEffect(text){
 if(!notificationSoundEnabled)return;
 try{
  const ctx=getNotificationAudioContext();
  if(!ctx)return;
  if(ctx.state==="suspended")ctx.resume().catch(e=>console.warn("Countdown audio resume blocked",e));
  const now=ctx.currentTime;
  const playTone=(frequency,start,duration,peak,type="sine")=>{
   const oscillator=ctx.createOscillator(),gain=ctx.createGain();
   oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,start);
   gain.gain.setValueAtTime(0.0001,start);
   gain.gain.exponentialRampToValueAtTime(peak,start+0.008);
   gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);
   oscillator.connect(gain);gain.connect(ctx.destination);
   oscillator.start(start);oscillator.stop(start+duration+0.02);
  };
  if(text==="GO"){
   playTone(880,now,0.42,0.22,"sine");
   playTone(1174.66,now+0.025,0.48,0.16,"triangle");
   playTone(1567.98,now+0.05,0.38,0.09,"sine");
  }else{
   playTone(740,now,0.075,0.12,"triangle");
  }
 }catch(e){console.warn("Efek suara countdown gagal diputar",e)}
}
function showStartCountdown(endsAt){const overlay=ensureStartCountdownOverlay();if(startCountdownInterval)clearInterval(startCountdownInterval);if(startCountdownHideTimeout)clearTimeout(startCountdownHideTimeout);startCountdownHideTimeout=null;const presetId=room?.displayConfig?.presetId;const design=room?.displayConfig?.countdownDesign|| (presetId==="minimal-orbit"?{enabled:true,effect:"slide",font:"Orbitron",color:"#ffd1a6",background:"rgba(36,17,43,.96)",glow:"#ff7ab699",zoom:.4,duration:850,goZoom:1.4}:presetId==="minimal-cyan"?{enabled:true,effect:"slide-vertical",font:"Space Mono",color:"#bafaff",background:"rgba(3,21,43,.96)",glow:"#00e5ff99",zoom:.4,duration:700,goZoom:1.4}:{enabled:true,effect:"bounce",font:"Manrope",color:"#eafffa",background:"rgba(5,10,18,.96)",glow:"#18e0c988",zoom:.35,duration:650,goZoom:1.45});const duration=Math.max(250,Math.min(2000,Number(design.duration)||650));const zoom=Math.max(.15,Math.min(.8,Number(design.zoom)||.35));const goZoom=Math.max(1,Math.min(2.5,Number(design.goZoom)||1.45));let style=document.getElementById("timerStudioCountdownAnimation");if(!style){style=document.createElement("style");style.id="timerStudioCountdownAnimation";style.textContent="@keyframes timerStudioCountdownZoom{0%{transform:scale(var(--countdown-from,.35));opacity:1}65%{transform:scale(1.12);opacity:1}100%{transform:scale(1);opacity:1}}@keyframes timerStudioCountdownFlip{0%{transform:perspective(700px) rotateX(-90deg) scale(.72);opacity:0}55%{transform:perspective(700px) rotateX(18deg) scale(1.08);opacity:1}78%{transform:perspective(700px) rotateX(-7deg) scale(.98);opacity:1}100%{transform:perspective(700px) rotateX(0deg) scale(1);opacity:1}}@keyframes timerStudioCountdownSlide{0%{transform:translateX(-100vw);opacity:0}28%{transform:translateX(0);opacity:1}72%{transform:translateX(0);opacity:1}100%{transform:translateX(100vw);opacity:0}}@keyframes timerStudioCountdownSlideVertical{0%{transform:translateY(-100vh);opacity:0}28%{transform:translateY(0);opacity:1}72%{transform:translateY(0);opacity:1}100%{transform:translateY(100vh);opacity:0}}@keyframes timerStudioCountdownBounce{0%{transform:scale(var(--countdown-from,.35)) translateY(24px);opacity:0}45%{transform:scale(1.22) translateY(-14px);opacity:1}68%{transform:scale(.92) translateY(5px);opacity:1}84%{transform:scale(1.06) translateY(-3px);opacity:1}100%{transform:scale(1) translateY(0);opacity:1}}@keyframes timerStudioCountdownGo{0%{transform:scale(var(--countdown-from,.35));opacity:1}55%{transform:scale(var(--countdown-go,1.45));opacity:1}100%{transform:scale(1);opacity:1}}";document.head.appendChild(style)}const foreground=overlay.querySelector("#startCountdownForeground");overlay.style.background=design.background||"#050a12";overlay.style.backdropFilter="none";foreground.style.color=design.color||"#eafffa";foreground.style.textShadow="0 0 35px "+(design.glow||"#18e0c988");foreground.style.fontFamily=(design.font||"Manrope")+",sans-serif";foreground.style.setProperty("--countdown-from",String(zoom));foreground.style.setProperty("--countdown-go",String(goZoom));overlay.style.display="grid";const timerMain=document.querySelector(".stage .timer");if(timerMain&&timerMain.dataset.preCountdownDisplay===undefined){timerMain.dataset.preCountdownDisplay=timerMain.style.display;timerMain.style.display="none"}let lastText="";const tick=()=>{const leftMs=endsAt-serverNow();const text=leftMs<=0?"GO":String(Math.ceil(leftMs/1000));if(text!==lastText){playStartCountdownEffect(text);foreground.textContent=text;foreground.style.animation="none";void foreground.offsetWidth;foreground.style.animation=(text==="GO"?"timerStudioCountdownGo":(design.effect==="bounce"?"timerStudioCountdownBounce":design.effect==="flip"?"timerStudioCountdownFlip":design.effect==="slide"?"timerStudioCountdownSlide":design.effect==="slide-vertical"?"timerStudioCountdownSlideVertical":"timerStudioCountdownZoom"))+" "+duration+"ms cubic-bezier(.2,.85,.25,1) both";lastText=text}if(leftMs<=0){clearInterval(startCountdownInterval);startCountdownInterval=null;if(!startCountdownHideTimeout)startCountdownHideTimeout=setTimeout(()=>hideStartCountdown(),duration)}};tick();startCountdownInterval=setInterval(tick,50)}
function hideStartCountdown(){if(startCountdownInterval)clearInterval(startCountdownInterval);startCountdownInterval=null;if(startCountdownHideTimeout)clearTimeout(startCountdownHideTimeout);startCountdownHideTimeout=null;if(startCountdownOverlay)startCountdownOverlay.style.display="none";const timerMain=document.querySelector(".stage .timer");if(timerMain&&timerMain.dataset.preCountdownDisplay!==undefined){timerMain.style.display=timerMain.dataset.preCountdownDisplay;delete timerMain.dataset.preCountdownDisplay}}
function fromRow(r){return{id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at?new Date(r.ends_at).getTime():null,color:r.color||"mint-bg",logoUrl:r.logo_url||"",activityName:r.activity_name||"",displayConfig:r.display_config||{}}}
function loadLocal(){for(const k of Object.keys(localStorage).filter(k=>k.startsWith("timerstudio.rooms."))){try{const r=JSON.parse(localStorage.getItem(k)||"[]").find(x=>x.id===id);if(r){room=r;return true}}catch{}}return false}
function paint(){if(!room){$("name").textContent=window.TSI18n.t("display.state.notFound");$("clock").textContent="--:--";$("state").textContent=window.TSI18n.t("display.state.openDashboard");return}

const cfg=room.displayConfig||{};const overtimeEnabled=!!(cfg.overtime?.enabled||cfg.overtimeEnabled);const rawLeft=room.status==="running"?Math.ceil(((typeof room.endsAt==="number"?room.endsAt:new Date(room.endsAt).getTime())-serverNow())/1000):Number(room.remaining)||0;const left=overtimeEnabled?rawLeft:Math.max(0,rawLeft);const stage=document.querySelector(".stage");stage.dataset.timerStyle=cfg.style||"digital";stage.dataset.timerFont=cfg.font||"mono";stage.style.setProperty("--digit-color",cfg.digitColor||"#f4f6fa");stage.style.setProperty("--solid-background",cfg.background||"#10131a");stage.style.setProperty("--progress-height",(cfg.progressHeight||5)+"px");stage.style.setProperty("--progress-fill",cfg.progressColor||"linear-gradient(90deg,#8cf0cf,#9db9ff)");checkWarnings(left);$("activityCaption").textContent=room.activityName||"SESI TIMER";$("activityCaption").hidden=cfg.showActivity===false;$("activityCaption").style.display=cfg.showActivity===false?"none":"";$("name").style.display=cfg.showRoomName===false?"none":"block";$("progress").parentElement.style.display=cfg.showProgress===false||stage.dataset.progress==="off"?"none":"";const logo=$("roomLogo");if(room.logoUrl){if(logo.getAttribute("src")!==room.logoUrl){logo.onerror=()=>{logo.hidden=true};logo.src=room.logoUrl}logo.hidden=false}else{if(logo.hasAttribute("src"))logo.removeAttribute("src");logo.hidden=true}$("name").textContent=room.name;$("clock").textContent=fmtSigned(left);fitClockFont();$("duration").textContent=fmt(room.duration*60)+" "+window.TSI18n.t("display.duration");
$("state").textContent=room.status==="running"&&left<0?window.TSI18n.t("display.state.overtime",{seconds:Math.abs(left)}):room.status==="running"||room.status==="paused"?window.TSI18n.t("display.state.active"):room.status==="finished"||left===0?window.TSI18n.t("display.state.finished"):window.TSI18n.t("display.state.waiting");
$("progress").style.width=Math.min(100,Math.max(0,left/(room.duration*60)*100))+"%";stage.style.setProperty("--progress-angle",Math.min(100,Math.max(0,left/(room.duration*60)*100))*3.6+"deg")}
if(!token)loadLocal();paint();
if(token&&!window.supabase?.createClient){
console.error("Supabase JS SDK tidak termuat pada Display.");
$("name").textContent=window.TSI18n.t("display.state.notReady");$("clock").textContent="--:--";$("state").textContent=window.TSI18n.t("display.state.libraryError"); $("duration").textContent="";
}
if(token&&window.supabase?.createClient){
client=window.supabase.createClient("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
async function refreshPublic(){const {data,error}=await client.rpc("get_timer_room_display",{p_token:token});if(error){console.error("Display token RPC failed:",error);if(!room){$("name").textContent=window.TSI18n.t("display.state.connectError");$("clock").textContent="--:--";$("state").textContent=error.message||window.TSI18n.t("display.state.rpcFailed");$("duration").textContent="";}return}if(data?.length){const previousActivityName=room?.activityName;room=fromRow(data[0]);if(!room.activityName&&previousActivityName)room.activityName=previousActivityName;paint();if(!roomSyncChannel){roomSyncChannel=client.channel("timer-room-sync:"+room.id);roomSyncChannel.on("broadcast",{event:"room-updated"},({payload})=>{if(payload?.room){const incoming=payload.room,previousConfig=room?.displayConfig,previousLogo=room?.logoUrl,previousActivityName=room?.activityName;room=fromRow(incoming);if(incoming.display_config==null)room.displayConfig=previousConfig||{};if(!incoming.logo_url&&previousLogo)room.logoUrl=previousLogo;if(!room.activityName&&previousActivityName)room.activityName=previousActivityName;paint()}}).on("broadcast",{event:"start-countdown"},({payload})=>{if(payload?.endsAt)showStartCountdown(Number(payload.endsAt))}).on("broadcast",{event:"start-countdown-cancel"},()=>hideStartCountdown()).subscribe()}}else if(!room){$("name").textContent=window.TSI18n.t("display.state.tokenInvalid");$("clock").textContent="--:--";$("state").textContent=window.TSI18n.t("display.state.linkRevoked"); $("duration").textContent="";}}
syncServerClock().then(()=>refreshPublic()).catch(()=>refreshPublic());
setInterval(()=>syncServerClock().catch(()=>{}),2000);
setInterval(()=>refreshPublic().catch(()=>{}),5000);
}
setInterval(()=>{if(!token)loadLocal();if(room)paint()},250);
window.addEventListener("storage",()=>{loadLocal();paint()});
window.addEventListener("timerstudio:languagechange",()=>{if(room)paint();if(typeof syncFullscreen==="function")syncFullscreen();if(notificationSoundToggle){notificationSoundToggle.textContent=notificationSoundEnabled?window.TSI18n.t("display.sound.on"):window.TSI18n.t("display.sound.off");}});
window.addEventListener("beforeunload",()=>{if(client&&channel)client.removeChannel(channel)});
})();