(()=>{"use strict";
const select=document.getElementById("viewMode");
if(!select)return;
const root=document.documentElement;
const notice=document.getElementById("notice");
const valid=["portrait","landscape","fullscreen"];
const setModeClass=mode=>{
 root.classList.remove("remote-mode-portrait","remote-mode-landscape","remote-mode-fullscreen");
 root.classList.add("remote-mode-"+mode);
};
const applyMode=async(mode,requestFullscreen=false)=>{
 if(!valid.includes(mode))mode="portrait";
 setModeClass(mode);
 select.value=mode;
 if(mode==="fullscreen"&&requestFullscreen&&!document.fullscreenElement){
  try{
   if(!root.requestFullscreen)throw new Error("unsupported");
   await root.requestFullscreen();
  }catch(e){
   if(notice)notice.textContent="Mode Fullscreen tidak tersedia/dibatasi browser. Layout tetap mengikuti orientasi dan AutoFit.";
  }
 }else if(mode!=="fullscreen"&&document.fullscreenElement){
  try{await document.exitFullscreen()}catch(e){}
 }
};
select.addEventListener("change",()=>applyMode(select.value,true));
document.addEventListener("fullscreenchange",()=>{
 if(select.value==="fullscreen"&&!document.fullscreenElement){
  /* User/browser exited fullscreen; retain the chosen responsive profile without forcing re-entry. */
  setModeClass("fullscreen");
 }else setModeClass(select.value);
});
window.addEventListener("resize",()=>setModeClass(select.value));
applyMode("portrait",false);
})();