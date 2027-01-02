/* Shared footer component for all TIMER STUDIO application pages. */
(function(){
 "use strict";
 function mount(){
  const main=document.querySelector("main.main");
  if(!main||main.querySelector(".ts-app-footer"))return;
  const footer=document.createElement("footer");
  footer.className="ts-app-footer";
  footer.setAttribute("aria-label","TIMER STUDIO footer");
  footer.innerHTML='<span class="ts-app-footer__brand"><span class="ts-app-footer__mark" aria-hidden="true"></span><span data-i18n="common.footer.tagline">Create. Customize. Control.</span></span><span class="ts-app-footer__copyright" data-i18n="common.footer.copyright">© 2026 Timer Studio</span>';
  main.appendChild(footer);
  window.TSI18n?.apply(footer);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();