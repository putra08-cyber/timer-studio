/* Daily Inspiration — five-minute rotation with word-by-word reveal. */
(()=>{
 const list=window.TIMER_STUDIO_INSPIRATIONS;
 const quote=document.getElementById("dailyInspirationQuote");
 const change=document.getElementById("dailyInspirationChange");
 if(!Array.isArray(list)||list.length!==500||!quote||!change)return;
 const historyKey="timerStudioDailyInspirationHistoryV1";
 const ROTATION_MS=5*60*1000;
 const WORD_DELAY_MS=115;
 const lang=()=>window.TSI18n?.getLanguage?.()||document.documentElement.lang||"id";
 const readHistory=()=>{try{const v=JSON.parse(localStorage.getItem(historyKey)||"[]");return Array.isArray(v)?[...new Set(v.filter(n=>Number.isInteger(n)&&n>=1&&n<=500))]:[]}catch{return[]}};
 let current=0, animationTimers=[];
 const clearAnimation=()=>{animationTimers.forEach(window.clearTimeout);animationTimers=[]};
 const render=(animate=true)=>{
  clearAnimation();
  const item=list.find(q=>q.id===current)||list[0];
  const english=String(lang()).toLowerCase().startsWith("en");
  const sentence=english?item.enText:item.idText;
  quote.lang=english?"en":"id";
  quote.dataset.quoteId=String(item.id);
  quote.setAttribute("aria-label",sentence);
  if(!animate||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){
   quote.textContent=sentence;
   quote.classList.remove("is-changing","is-revealing");
   return;
  }
  quote.classList.add("is-changing");
  quote.classList.remove("is-revealing");
  const start=window.setTimeout(()=>{
   quote.replaceChildren();
   const words=sentence.split(/(\s+)/);
   let wordIndex=0;
   for(const part of words){
    if(!part)continue;
    if(/^\s+$/.test(part)){quote.append(document.createTextNode(part));continue}
    const span=document.createElement("span");
    span.className="inspiration-word";
    span.textContent=part;
    span.style.setProperty("--word-index",String(wordIndex++));
    quote.append(span);
   }
   quote.classList.remove("is-changing");
   quote.classList.add("is-revealing");
   const finish=window.setTimeout(()=>quote.classList.remove("is-revealing"),Math.max(700,wordIndex*WORD_DELAY_MS+650));
   animationTimers.push(finish);
  },220);
  animationTimers.push(start);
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