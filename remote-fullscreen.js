(()=> {
"use strict";
const button=document.getElementById("fullscreen");
if(!button)return;
const notice=document.getElementById("notice");
const setState=()=>{
 const active=Boolean(document.fullscreenElement);
 button.textContent=active?"⤢ Keluar Fullscreen":"⛶ Fullscreen";
 button.setAttribute("aria-pressed",String(active));
};
button.addEventListener("click",async()=>{
 try{
  if(document.fullscreenElement){
   await document.exitFullscreen();
  }else{
   const root=document.documentElement;
   if(typeof root.requestFullscreen!=="function"){
    if(notice)notice.textContent="Fullscreen browser tidak didukung perangkat ini. Layout tetap responsif.";
    return;
   }
   await root.requestFullscreen();
  }
 }catch(error){
  if(notice)notice.textContent="Fullscreen ditolak browser. Coba melalui menu browser atau gunakan mode layar biasa.";
  console.warn("Remote fullscreen unavailable:",error);
 }
 setState();
});
document.addEventListener("fullscreenchange",setState);
setState();
})();
/* Keep status placement stable on compact layouts. On wide desktop layouts,
   preserve the established right-panel placement. CSS handles all sizing. */
const connectionCard=document.getElementById("connectionCard");
const timerCard=document.querySelector(".timer-card");
const primaryControls=document.querySelector(".primary-controls");
const controlCard=document.querySelector(".control-card");
const controlNotice=document.getElementById("notice");
const syncDesktopPageSkin=()=>{
 const enabled=!document.fullscreenElement;
 document.documentElement.classList.toggle("desktop-page",enabled);
};
const placeConnectionForViewport=()=>{
 syncDesktopPageSkin();
 if(!connectionCard||!timerCard||!primaryControls||!controlCard)return;
 if(window.matchMedia("(min-width:901px)").matches){
  controlCard.insertBefore(connectionCard,controlNotice||null);
 }else if(connectionCard.parentElement!==timerCard){
  primaryControls.insertAdjacentElement("afterend",connectionCard);
 }
};
document.addEventListener("fullscreenchange",placeConnectionForViewport);
window.addEventListener("resize",placeConnectionForViewport);
placeConnectionForViewport();
