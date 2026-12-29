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