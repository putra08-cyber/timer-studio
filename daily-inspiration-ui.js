/* Daily Inspiration — five-minute rotation, animated transitions, non-repeating cycle. */
(()=>{
 const list=window.TIMER_STUDIO_INSPIRATIONS;
 const quote=document.getElementById("dailyInspirationQuote");
 const change=document.getElementById("dailyInspirationChange");
 if(!Array.isArray(list)||list.length!==500||!quote||!change)return;
 const historyKey="timerStudioDailyInspirationHistoryV1";
 const ROTATION_MS=5*60*1000;
 const lang=()=>window.TSI18n?.getLanguage?.()||document.documentElement.lang||"id";
 const readHistory=()=>{try{const v=JSON.parse(localStorage.getItem(historyKey)||"[]");return Array.isArray(v)?[...new Set(v.filter(n=>Number.isInteger(n)&&n>=1&&n<=500))]:[]}catch{return[]}};
 let current=0;
 let animationTimer=0;
 const render=(animate=true)=>{
  const item=list.find(q=>q.id===current)||list[0];
  const english=String(lang()).toLowerCase().startsWith("en");
  const update=()=>{
   quote.textContent=english?item.enText:item.idText;
   quote.lang=english?"en":"id";
   quote.dataset.quoteId=String(item.id);
   quote.classList.remove("is-changing");
  };
  if(!animate){update();return}
  quote.classList.add("is-changing");
  window.clearTimeout(animationTimer);
  animationTimer=window.setTimeout(update,220);
 };
 const choose=()=>{
  let history=readHistory();
  if(history.length>=list.length)history=[];
  const available=list.filter(q=>!history.includes(q.id));
  const next=available[Math.floor(Math.random()*available.length)];
  if(!next)return;
  current=next.id;
  history.push(current);
  try{localStorage.setItem(historyKey,JSON.stringify(history))}catch{}
  render(true);
 };
 change.addEventListener("click",choose);
 window.addEventListener("timerstudio:languagechange",()=>render(true));
 choose();
 window.setInterval(choose,ROTATION_MS);
})();