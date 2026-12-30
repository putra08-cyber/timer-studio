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
/* Laptop fullscreen only: place synchronized-status card below Undo/Lock controls.
   Restore its original position when fullscreen ends or the viewport leaves laptop profile. */
const connectionCard=document.getElementById("connectionCard");
const timerCard=document.querySelector(".timer-card");
const primaryControls=document.querySelector(".primary-controls");
const controlCard=document.querySelector(".control-card");
const controlActions=document.querySelector(".control-actions");
const controlNotice=document.getElementById("notice");
const laptopProfile=()=>window.matchMedia("(pointer:fine)").matches;
const syncDesktopPageSkin=()=>{
 /* Apply the desktop-page skin in normal browser mode for both portrait and landscape.
    Fullscreen keeps using the native :fullscreen selectors. */
 const enabled=!document.fullscreenElement;
 document.documentElement.classList.toggle("desktop-page",enabled);
};
const relocateConnection=()=>{
 syncDesktopPageSkin();
 /* Phone landscape fullscreen keeps the connection status in the timer card.
    This avoids the narrow control column wrapping sync copy into a vertical strip.
    Desktop/laptop profiles retain the established right-panel placement. */
 const phoneLandscapeFullscreen=Boolean(document.fullscreenElement)&&
  window.matchMedia("(max-width:900px) and (max-height:600px) and (orientation:landscape) and (pointer:coarse)").matches;
 const moveToRight=!phoneLandscapeFullscreen&&
  (Boolean(document.fullscreenElement)||document.documentElement.classList.contains("desktop-page"));
 if(moveToRight&&connectionCard&&controlCard&&controlActions){
  controlCard.insertBefore(connectionCard,controlNotice||null);
 }else if(connectionCard&&timerCard&&primaryControls&&connectionCard.parentElement!==timerCard){
  primaryControls.insertAdjacentElement("afterend",connectionCard);
 }
};
document.addEventListener("fullscreenchange",relocateConnection);
window.addEventListener("resize",relocateConnection);
relocateConnection();
