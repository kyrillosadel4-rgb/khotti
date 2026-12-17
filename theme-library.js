/* Khotti Theme Library: live preview + explicit save */
(()=>{
 "use strict";
 const root=document.documentElement;
 const presets=[
  {id:"midnight",name:"الافتراضي",desc:"ليلي بنفسجي كوني",mode:"dark",cat:"featured",colors:["#070514","#120d2a","#8b5cf6"]},
  {id:"aurora",name:"السماء",desc:"نيون سماوي مستقبلي",mode:"dark",cat:"featured",colors:["#091525","#132943","#5ee7f5"]},
  {id:"graphite",name:"الذهبي",desc:"فحمي بلمسة ذهبية",mode:"dark",cat:"featured",colors:["#151515","#242424","#e7b85c"]},
  {id:"forest",name:"الطبيعة",desc:"أخضر طبيعي هادئ",mode:"dark",cat:"calm",colors:["#101b17","#192820","#76c893"]},
  {id:"rose",name:"الوردي",desc:"وردي دافئ ناعم",mode:"dark",cat:"calm",colors:["#21151e","#2d1d2a","#f08ab7"]},
  {id:"glass",name:"النيون",desc:"زجاجي بنفسجي متوهج",mode:"dark",cat:"featured",colors:["#101426","#283151","#a78bfa"]},
  {id:"ocean",name:"المحيط",desc:"أزرق بحري منعش",mode:"dark",cat:"calm",colors:["#071923","#0d2634","#22c6c9"]},
  {id:"paper",name:"الورقي",desc:"فاتح ونظيف للدراسة",mode:"light",cat:"light",colors:["#f6f7fb","#ffffff","#7c3aed"]},
  {id:"cloud",name:"السحاب",desc:"فاتح بلمسة لافندر",mode:"light",cat:"light",colors:["#f1f3fa","#ffffff","#6975df"]},
  {id:"sand",name:"الرملي",desc:"بيج دافئ ومريح للعين",mode:"light",cat:"light",colors:["#f4efe5","#fffaf0","#ad7544"]}
 ];
 const defaults={themeId:"midnight",density:"comfortable",shape:"round",motion:"balanced",accentColor:""};
 let saved={...defaults},draft={...defaults},activeCategory="all";
 const card=document.getElementById("themeLibraryCard");
 if(!card)return;
 const $=id=>document.getElementById(id);
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function readSaved(){
  const a=(typeof cfg!=="undefined")?cfg.appearance:null;
  if(a&&typeof a==="object")saved={...defaults,...a};
  else if(typeof cfg!=="undefined"&&cfg.theme==="light")saved.themeId="paper";
  else saved={...defaults};
  draft={...saved};
 }
 function apply(a){
  const p=presets.find(x=>x.id===a.themeId)||presets[0];
  root.dataset.themePreset=p.id;
  root.dataset.theme=p.mode;
  root.dataset.density=a.density||"comfortable";
  root.dataset.shape=a.shape||"round";
  root.dataset.motion=a.motion||"balanced";
  const custom=typeof a.accentColor==="string"&&/^#[0-9a-fA-F]{6}$/.test(a.accentColor)?a.accentColor:"";
  root.style.setProperty("--acc",custom||p.colors[2]);
  root.style.setProperty("--acc-dark",custom?"color-mix(in srgb,"+custom+" 78%,#000)":"");
  root.style.setProperty("--acc-soft",custom?"color-mix(in srgb,"+custom+" 16%,transparent)":"");
  const rgb=custom?custom.match(/[0-9a-f]{2}/ig).map(v=>parseInt(v,16)):null;
  const brightness=rgb?((rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000):0;
  root.style.setProperty("--on-acc",custom?(brightness>165?"#172033":"#fff"):"");
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.content=p.colors[0];
  const themeBtn=$("themeb");
  if(themeBtn){themeBtn.textContent=p.mode==="dark"?"☀️":"🌙";themeBtn.title="فتح مكتبة المظاهر"}
  document.querySelectorAll("iframe").forEach(frame=>{
   try{frame.contentWindow.postMessage({type:"KHOTTI_APPEARANCE",appearance:a,preset:p},location.origin)}catch(e){}
  });
 }
 function render(){
  const grid=$("themeChoices");
  const list=activeCategory==="all"?presets:presets.filter(p=>p.cat===activeCategory);
  grid.innerHTML=list.map(p=>'<button type="button" class="theme-choice" data-theme-choice="'+p.id+'" aria-pressed="'+(draft.themeId===p.id)+'"><div class="theme-swatch" style="background:radial-gradient(circle at 80% 15%,'+p.colors[2]+'55,transparent 55%),linear-gradient(155deg,'+p.colors[0]+','+p.colors[1]+')"><span style="background:'+p.colors[1]+'"></span><span style="background:'+p.colors[2]+'"></span><span style="background:'+p.colors[1]+'"></span></div><b>'+escape(p.name)+'</b><small>'+escape(p.desc)+'</small></button>').join("");
  grid.querySelectorAll("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>{
   draft.themeId=b.dataset.themeChoice;apply(draft);render();
  }));
  $("themeDensity").value=draft.density;
  $("themeShape").value=draft.shape;
  $("themeMotion").value=draft.motion;
  if($("themeAccent"))$("themeAccent").value=draft.accentColor||presets.find(p=>p.id===draft.themeId)?.colors[2]||"#8b5cf6";
  const unchanged=draft.themeId===saved.themeId&&draft.density===saved.density&&draft.shape===saved.shape&&draft.motion===saved.motion&&(draft.accentColor||"")===(saved.accentColor||"");
  $("themeStatus").textContent=unchanged?"المظهر المحفوظ حاليًا":"معاينة غير محفوظة — جرّب الشكل قبل اعتماده";
  $("themeStatus").dataset.state=unchanged?"saved":"preview";
  const previewTitle=$("themePreviewTitle");
  if(previewTitle){const active=presets.find(p=>p.id===draft.themeId)||presets[0];previewTitle.textContent="خطتي · "+active.name+" · "+(draft.accentColor?"لون مخصص":"اللون الأصلي");}
 }
 document.querySelectorAll("[data-theme-cat]").forEach(btn=>btn.addEventListener("click",()=>{
  activeCategory=btn.dataset.themeCat||"all";
  document.querySelectorAll("[data-theme-cat]").forEach(x=>x.classList.toggle("active",x===btn));
  render();
 }));
 function previewChange(){
  draft.density=$("themeDensity").value;
  draft.shape=$("themeShape").value;
  draft.motion=$("themeMotion").value;
  apply(draft);render();
 }
 $("themeDensity").addEventListener("change",previewChange);
 $("themeShape").addEventListener("change",previewChange);
 $("themeMotion").addEventListener("change",previewChange);
 $("themeAccent")?.addEventListener("input",()=>{draft.accentColor=$("themeAccent").value;apply(draft);render()});
 $("themeAccentReset")?.addEventListener("click",()=>{draft.accentColor="";apply(draft);render()});
 $("themeSave").addEventListener("click",()=>{
  const previous={...saved};
  saved={...draft};
  if(typeof cfg!=="undefined"){
   const previousCfgAppearance=cfg.appearance,previousCfgTheme=cfg.theme;
   cfg.appearance={...saved};cfg.theme=presets.find(p=>p.id===saved.themeId)?.mode||"dark";
   if(typeof saveLocal==="function"&&!saveLocal()){
    cfg.appearance=previousCfgAppearance;cfg.theme=previousCfgTheme;
    saved=previous;draft={...saved};apply(saved);render();return;
   }
  }
  apply(saved);render();
  if(typeof showToast==="function")showToast("تم حفظ مظهرك وتطبيقه على خطتي ✓");
 });
 $("themeCancel").addEventListener("click",()=>{
  draft={...saved};apply(saved);render();
  if(typeof showToast==="function")showToast("تم إلغاء المعاينة");
 });
 $("themeReset").addEventListener("click",()=>{
  draft={...defaults};apply(draft);render();
 });
 function openLibrary(){
  if(typeof switchTab==="function")switchTab("settings");
  setTimeout(()=>card.scrollIntoView({behavior:"smooth",block:"start"}),40);
 }
 if($("themeb"))$("themeb").onclick=openLibrary;
 readSaved();apply(saved);render();
 window.khottiAppearance={open:openLibrary,apply,refresh:()=>{readSaved();apply(saved);render()}};
 window.applyTheme=()=>apply(saved);
})();