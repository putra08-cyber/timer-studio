(()=>{"use strict";
const select=document.getElementById("remoteViewMode");
const root=document.documentElement;
const notice=document.getElementById("notice");
const fullscreenButton=document.getElementById("fullscreen");
if(!select)return;
const KEY="timerStudioRemoteViewMode";
const valid=new Set(["portrait","landscape","fullscreen"]);
let transition=false;
const applyClass=mode=>{
 root.classList.remove("remote-mode-portrait","remote-mode-landscape","remote-mode-fullscreen");
 root.classList.add("remote-mode-"+mode);
};
const saveMode=mode=>{try{localStorage.setItem(KEY,mode)}catch(error){}};
const showNotice=message=>{if(notice)notice.textContent=message};
const enterFullscreen=async()=>{
 if(document.fullscreenElement)return true;
 if(typeof root.requestFullscreen!=="function"){
  showNotice("Fullscreen tidak didukung browser ini. Pilih Portrait atau Landscape untuk layout AutoFit.");
  return false;
 }
 try{await root.requestFullscreen();return true}
 catch(error){showNotice("Fullscreen ditolak browser. Layout sebelumnya dipulihkan.");return false}
};
const changeMode=async mode=>{
 if(!valid.has(mode))mode="portrait";
 transition=true;
 if(mode==="fullscreen"){
  applyClass("fullscreen");
  select.value="fullscreen";
  const entered=await enterFullscreen();
  if(!entered){
   mode="portrait";
   applyClass(mode);
   select.value=mode;
   saveMode(mode);
  }else saveMode(mode);
 }else{
  if(document.fullscreenElement){
   try{await document.exitFullscreen()}catch(error){}
  }
  applyClass(mode);
  select.value=mode;
  saveMode(mode);
 }
 transition=false;
};
select.addEventListener("change",()=>{void changeMode(select.value)});
document.addEventListener("fullscreenchange",()=>{
 if(transition)return;
 if(document.fullscreenElement){
  applyClass("fullscreen");
  select.value="fullscreen";
  saveMode("fullscreen");
 }else if(select.value==="fullscreen"){
  applyClass("portrait");
  select.value="portrait";
  saveMode("portrait");
 }
});
if(fullscreenButton){
 fullscreenButton.addEventListener("click",()=>{
  /* Existing fullscreen controller remains the sole owner of the button action.
     This listener only synchronizes the selected profile with its state. */
  window.setTimeout(()=>{
   if(document.fullscreenElement){
    applyClass("fullscreen");select.value="fullscreen";saveMode("fullscreen");
   }else if(select.value==="fullscreen"){
    applyClass("portrait");select.value="portrait";saveMode("portrait");
   }
  },0);
 });
}
let initial="portrait";
try{const stored=localStorage.getItem(KEY);if(valid.has(stored))initial=stored}catch(error){}
if(initial==="fullscreen")initial="portrait";
applyClass(initial);
select.value=initial;
})();