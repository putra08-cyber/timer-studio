/* Daily Inspiration — random selection with a non-repeating local history. */
(()=>{
 const list=window.TIMER_STUDIO_INSPIRATIONS;
 const quote=document.getElementById("dailyInspirationQuote");
 const change=document.getElementById("dailyInspirationChange");
 if(!Array.isArray(list)||list.length!==500||!quote||!change)return;
 const historyKey="timerStudioDailyInspirationHistoryV1";
 const lang=()=>window.TSI18n?.getLanguage?.()||document.documentElement.lang||"id";
 const readHistory=()=>{try{const v=JSON.parse(localStorage.getItem(historyKey)||"[]");return Array.isArray(v)?v.filter(n=>Number.isInteger(n)&&n>=1&&n<=500):[]}catch{return[]}};
 let current=0;
 const choose=()=>{
  let history=readHistory();
  if(history.length>=list.length)history=[];
  const available=list.filter(q=>!history.includes(q.id));
  const next=available[Math.floor(Math.random()*available.length)];
  current=next.id;history.push(current);
  try{localStorage.setItem(historyKey,JSON.stringify(history.slice(-499)))}catch{}
  render();
 };
 const render=()=>{
  const item=list.find(q=>q.id===current)||list[0];
  const english=String(lang()).toLowerCase().startsWith("en");
  quote.textContent=english?item.enText:item.idText;
  quote.lang=english?"en":"id";
  quote.dataset.quoteId=String(item.id);
 };
 change.addEventListener("click",choose);
 window.addEventListener("timerstudio:languagechange",render);
 const history=readHistory();
 current=history.length?history[history.length-1]:0;
 if(!current)choose();else render();
})();