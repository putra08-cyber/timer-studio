/* TIMER STUDIO HELP CENTER — search/filter interactions */
(function(){
const input=document.getElementById("helpSearch"),clear=document.getElementById("clearSearch"),hint=document.getElementById("searchHint");
if(!input)return;
const searchable=[...document.querySelectorAll(".help-topic,.help-usecase,.faq-item")];
let empty=document.createElement("div");empty.className="help-search-empty";empty.textContent=window.TSI18n.t("help.search.empty");empty.hidden=true;
const topics=document.querySelector(".help-topic-grid"),usecases=document.querySelector(".help-usecase-grid"),faqs=document.querySelector(".faq-list");
if(topics)topics.appendChild(empty);
function filter(){
const q=input.value.trim().toLocaleLowerCase("id");
let shown=0;
searchable.forEach(item=>{const hay=(item.innerText+" "+(item.dataset.search||"")).toLocaleLowerCase("id");const match=!q||hay.includes(q);item.hidden=!match;if(match)shown++});
if(empty)empty.hidden=!q||shown>0;
if(clear)clear.hidden=!q;
if(hint)hint.textContent=q?window.TSI18n.t("help.search.results",{count:shown}): "Ketik kata kunci, misalnya “Display”, “suara”, atau “sinkron”.";
if(topics)topics.closest(".help-section").hidden=!!q&& ![...topics.querySelectorAll(".help-topic")].some(x=>!x.hidden);
if(usecases)usecases.closest(".help-section").hidden=!!q&& ![...usecases.querySelectorAll(".help-usecase")].some(x=>!x.hidden);
if(faqs)faqs.closest(".help-section").hidden=!!q&& ![...faqs.querySelectorAll(".faq-item")].some(x=>!x.hidden);
}
window.addEventListener("timerstudio:languagechange",()=>{empty.textContent=window.TSI18n.t("help.search.empty");filter()});
input.addEventListener("input",filter);
if(clear)clear.addEventListener("click",()=>{input.value="";filter();input.focus()});
})();
