
(()=>{"use strict";
 const backdrop=document.getElementById("navMoreBackdrop");
 if(!backdrop)return;
 const openers=[...document.querySelectorAll("[data-nav-more]")];
 const close=()=>{backdrop.hidden=true;openers.forEach(b=>b.setAttribute("aria-expanded","false"))};
 const open=()=>{backdrop.hidden=false;openers.forEach(b=>b.setAttribute("aria-expanded","true"));const first=backdrop.querySelector("[data-tab]");if(first)first.focus()};
 openers.forEach(b=>b.addEventListener("click",()=>backdrop.hidden?open():close()));
 backdrop.addEventListener("click",e=>{if(e.target===backdrop||e.target.closest("[data-nav-more-close]"))close()});
 backdrop.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",close));
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!backdrop.hidden){close();openers[0]?.focus()}});
 document.addEventListener("click",e=>{if(e.target.closest("[data-tab]")&&!backdrop.hidden)close()});
 const extras=new Set(["pomo","calendar","plan","settings"]);
 const sync=()=>{const current=document.querySelector(".tab-view:not([hidden])")?.id?.replace("tab-","");openers.forEach(b=>b.classList.toggle("active",extras.has(current)))};
 const observer=new MutationObserver(sync);
 document.querySelectorAll(".tab-view").forEach(v=>observer.observe(v,{attributes:true,attributeFilter:["hidden"]}));
 sync();
})();
