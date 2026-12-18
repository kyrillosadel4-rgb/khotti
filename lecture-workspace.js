(()=>{
const $=id=>document.getElementById(id), STORE="khotti_lecture_workspace_v1";
let S={docName:"",subject:"",totalPages:0,pages:[],explained:[],weak:[],plan:[],approved:false,activeSession:0,seconds:0,running:false,paused:false,quiz:[]},tick=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), toast=t=>showToast(t), status=t=>$("lwStatus").textContent=t;
function save(){try{localStorage.setItem(STORE,JSON.stringify({...S,running:false,seconds:0}))}catch(e){toast("مساحة التخزين المحلية ممتلئة.")}}
function load(){
 try{
  const raw=JSON.parse(localStorage.getItem(STORE)||"null");
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return;
  const pages=Array.isArray(raw.pages)?raw.pages.filter(p=>p&&Number.isInteger(+p.n)&&+p.n>0&&typeof p.text==="string").slice(0,300).map(p=>({n:+p.n,text:p.text.slice(0,9000)})):[];
  const validPages=new Set(pages.map(p=>p.n));
  S={
   ...S,
   docName:typeof raw.docName==="string"?raw.docName.slice(0,180):"",
   subject:typeof raw.subject==="string"?raw.subject.slice(0,100):"",
   totalPages:pages.length,
   pages,
   explained:Array.isArray(raw.explained)?[...new Set(raw.explained.map(Number).filter(n=>validPages.has(n)))]:[],
   weak:Array.isArray(raw.weak)?raw.weak.filter(w=>w&&validPages.has(+w.page)).slice(0,500).map(w=>({page:+w.page,question:String(w.question||"").slice(0,500),count:clamp(+w.count||1,1,999)})) :[],
   plan:Array.isArray(raw.plan)?raw.plan.filter(x=>x&&Number.isInteger(+x.from)&&Number.isInteger(+x.to)&&+x.from>0&&+x.to>=+x.from&&+x.to<=pages.length).slice(0,300).map(x=>({from:+x.from,to:+x.to,day:clamp(+x.day||0,0,365),minutes:clamp(+x.minutes||45,1,600),kind:x.kind==="review"?"review":"study",done:!!x.done})):[],
   approved:!!raw.approved,
   activeSession:clamp(+raw.activeSession||0,0,Math.max(0,(raw.plan||[]).length-1)),
   seconds:0,running:false,paused:false,quiz:[]
  };
 }catch(e){S={...S,running:false,seconds:0,paused:false}}
}
function fillSubjects(){let names=(cfg.courses||[]).map(x=>x.name);if(!names.length)names=["الفيزياء","الكيمياء","الرياضيات","اللغة العربية","اللغة الإنجليزية"];$("lwSubject").innerHTML='<option value="">اختر المادة</option>'+[...new Set(names)].map(x=>'<option>'+esc(x)+'</option>').join("");if(S.subject)$("lwSubject").value=S.subject}
function tabs(t){document.querySelectorAll("[data-lw-tab]").forEach(b=>b.classList.toggle("active",b.dataset.lwTab===t));["explanation","summary","quiz","essay","flashcards","mindmap","weak"].forEach(k=>{if($("lwPanel-"+k))$("lwPanel-"+k).hidden=k!==t})}
function range(){let a=clamp(+$("lwFrom").value||1,1,S.totalPages||1),b=clamp(+$("lwTo").value||S.totalPages,a,S.totalPages||1);return {a,b}}
function chosen(){let r=range();return S.pages.filter(p=>p.n>=r.a&&p.n<=r.b&&(!$("lwUnexplained").checked||!S.explained.includes(p.n)))}
function docUI(){let ok=S.totalPages>0;$("lwDocInfo").textContent=ok?S.docName+" · "+S.totalPages+" صفحة":"ارفع ملف PDF نصي أو TXT";$("lwFrom").max=S.totalPages||1;$("lwTo").max=S.totalPages||1;if(ok){$("lwFrom").value=1;$("lwTo").value=S.totalPages}$("lwBuild").disabled=!ok;$("lwExplain").disabled=!ok;$("lwRun").disabled=!ok;$("lwAsk").disabled=!ok;renderPlan();renderWeak()}
async function readFile(f){
 if(!f)return;
 const previous=JSON.parse(JSON.stringify(S));
 status("جاري قراءة الملف…");
 try{
  if(f.size>25*1024*1024)throw Error("حجم الملف أكبر من 25 ميجابايت. قلّل حجم الملف أو قسّمه.");
  S.docName=f.name;S.pages=[];S.explained=[];S.weak=[];S.plan=[];S.approved=false;if(f.name.toLowerCase().endsWith(".txt")||f.type==="text/plain"){let t=await f.text();S.pages=t.split(/\f|\n\s*={3,}\s*\n/).map((x,i)=>({n:i+1,text:x.trim().slice(0,9000)}));if(!S.pages.length)S.pages=[{n:1,text:t.slice(0,9000)}]}else{if(!window.pdfjsLib)throw Error("تعذر تحميل قارئ PDF. تأكد من الإنترنت.");pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";let pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;if(pdf.numPages>300)throw Error("الحد الأقصى 300 صفحة.");for(let n=1;n<=pdf.numPages;n++){let p=await pdf.getPage(n),c=await p.getTextContent();S.pages.push({n,text:c.items.map(x=>x.str||"").join(" ").replace(/\s+/g," ").slice(0,9000)});if(n%10===0)status("قرأت "+n+" من "+pdf.numPages+" صفحة…")}}S.totalPages=S.pages.length;if(!S.pages.some(p=>p.text.trim()))throw Error("الملف مصوّر ولا يحتوي على نص قابل للاستخراج. استخدم PDF نصي أو TXT.");S.subject=$("lwSubject").value||S.subject;save();fillSubjects();$("lwSubject").value=S.subject;docUI();status("الملف جاهز ✓")}catch(e){S=previous;fillSubjects();docUI();renderWeak();next();$("lwFile").value="";status("تعذرت قراءة الملف");toast(e.message)}}
function makePlan(){let r=range(),rate=+$("lwRateCustom").value||({relaxed:3,balanced:5,fast:8}[$("lwRate").value]||5),daily=clamp(+$("lwDaily").value||3,.5,16),len=+$("lwSession").value||45,br=+$("lwBreak").value||10;let pages=Array.from({length:r.b-r.a+1},(_,i)=>r.a+i).filter(n=>!$("lwUnexplained").checked||!S.explained.includes(n)),per=Math.max(1,Math.floor(rate*len/60)),sessions=[],day=0,slot=0,maxDays=$("lwPlanType").value==="day"?1:365,cap=Math.max(1,Math.floor(daily*60/len)),windowSlots=Math.max(1,Math.floor((($("lwEnd").value||"22:00").split(":").reduce((a,x,i)=>a+(i?+x:60*+x),0)-($("lwStart").value||"16:00").split(":").reduce((a,x,i)=>a+(i?+x:60*+x),0))/(len+br)));for(let i=0;i<pages.length&&sessions.length<300;){if(slot>=Math.min(cap,windowSlots)){day++;slot=0}if(day>=maxDays)break;let j=Math.min(pages.length-1,i+per-1);sessions.push({from:pages[i],to:pages[j],day,minutes:len,kind:"study",done:false});i=j+1;slot++}if($("lwFinalReview").checked&&pages.length&&sessions.reduce((n,x)=>n+(x.to-x.from+1),0)===pages.length)sessions.push({from:r.a,to:r.b,day,minutes:len,kind:"review",done:false});S.plan=sessions;const coveredPages=sessions.filter(x=>x.kind==="study").reduce((n,x)=>n+x.to-x.from+1,0);if(coveredPages<pages.length)toast("خطة اليوم تغطي "+coveredPages+" صفحة؛ باقي "+(pages.length-coveredPages)+" صفحة خارج خطة اليوم.");S.approved=false;S.activeSession=0;save();$("lwPlanPreview").hidden=false;renderPlan()}
function renderPlan(){if(!$("lwPlanList"))return;if(!S.plan.length){$("lwPlanList").innerHTML='<p class="lw-muted">حدّد الإعدادات ثم أنشئ المعاينة.</p>';$("lwPlanMeta").textContent="";return}let study=S.plan.filter(x=>x.kind==="study"),pages=study.reduce((a,x)=>a+x.to-x.from+1,0);$("lwPlanMeta").textContent=pages+" صفحة · "+study.length+" جلسة · "+(Math.max(...S.plan.map(x=>x.day))+1)+" يوم";$("lwPlanList").innerHTML=S.plan.map((x,i)=>'<div class="lw-row"><b>'+(i+1)+'. '+(x.kind==="review"?"مراجعة نهائية":"صفحات "+x.from+"–"+x.to)+'</b><small>اليوم '+(x.day+1)+' · '+x.minutes+' دقيقة'+(x.done?" · مكتملة":"")+'</small></div>').join("");$("lwApprove").disabled=S.approved;$("lwApprove").textContent=S.approved?"تم اعتماد الخطة ✓":"اعتماد الخطة"}
function next(){let i=S.plan.findIndex(x=>!x.done),x=S.plan[i];$("lwNext").innerHTML=x?'<b>'+(x.kind==="review"?"المراجعة النهائية":"صفحات "+x.from+"–"+x.to)+'</b><small>اليوم '+(x.day+1)+' · '+x.minutes+' دقيقة</small><button class="btn lw-gold-btn" id="lwStart">ابدأ الجلسة</button>':'<b>لا توجد جلسات متبقية.</b>';$("lwStart")?.addEventListener("click",()=>start(i));let d=S.plan.filter(x=>x.done).length;$("lwProgressText").textContent="تقدم الخطة "+d+"/"+S.plan.length;$("lwProgressFill").style.width=(S.plan.length?100*d/S.plan.length:0)+"%"}
function timerUI(){let m=Math.floor(S.seconds/60),s=S.seconds%60;$("lwTimer").textContent=String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");$("lwPause").textContent=S.paused?"استكمال":"إيقاف مؤقت";$("lwPause").disabled=!S.running;$("lwFinish").disabled=!S.running;let x=S.plan[S.activeSession];$("lwPacing").textContent=x?"الصفحة الحالية: "+x.from+" · التالية: "+(x.from<x.to?x.from+1:"انتهت صفحات الجلسة"):"ابدأ جلسة لعرض تقدم الصفحات."}
function start(i){if(!S.approved)return toast("اعتمد الخطة أولاً.");if(!Number.isInteger(i)||i<0||i>=S.plan.length||S.plan[i].done)return toast("الجلسة دي مش متاحة.");S.activeSession=i;S.seconds=S.plan[i].minutes*60;S.running=true;S.paused=false;timerUI();if(tick)clearInterval(tick);tick=setInterval(()=>{if(S.paused)return;if(S.seconds>0){S.seconds--;timerUI()}else{S.paused=true;toast("انتهى وقت الجلسة.")}},1000)}
function finish(){let x=S.plan[S.activeSession];if(!S.approved||!x||x.done)return;if(!confirm("تأكيد إنهاء الجلسة؟"))return;x.done=true;S.running=false;S.paused=true;if(x.kind==="study")for(let n=x.from;n<=x.to;n++)if(!S.explained.includes(n))S.explained.push(n);clearInterval(tick);save();timerUI();renderPlan();next();toast("تم تسجيل الجلسة ✓")}
async function ai(task,extra={}){let c=window.khottiSupabase;if(!c)throw Error("خدمة الحسابات غير جاهزة.");let {data:{session}}=await c.auth.getSession();if(!session?.access_token)throw Error("سجّل دخولك الأول لاستخدام الشرح الذكي.");let res=await fetch("https://brgxtciiizvcuawcveeu.supabase.co/functions/v1/khotti-ai",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token,"apikey":"sb_publishable_figMXHyybCTUelWU876jXg_Smn_VMh1"},body:JSON.stringify({mode:"workspace",workspaceTask:task,subject:S.subject,documentName:S.docName,pages:extra.pages||[],question:extra.question||"",weakPoints:extra.weakPoints||[],count:+$("lwCount").value||5})});let d=await res.json().catch(()=>({}));if(!res.ok)throw Error(d.error||"تعذر الاتصال بخدمة الشرح.");return d.reply||""}
function pagePayload(){let p=chosen();if(!p.length)throw Error("اختار صفحات صالحة.");if(p.length>8)throw Error("اختار 8 صفحات أو أقل في المرة الواحدة.");return p.filter(x=>x.text.trim()).map(x=>({page:x.n,text:x.text}))}
function output(t){$("lwOutput").hidden=false;$("lwOutput").innerHTML='<div class="lw-ai-content">'+esc(t).replace(/\n/g,"<br>")+'</div>'}
function parseJSON(t){try{let m=t.match(/\{[\s\S]*\}/);return m?JSON.parse(m[0]):null}catch(e){return null}}
function quiz(t){
 let parsed=parseJSON(t),raw=parsed&&parsed.questions;
 if(!Array.isArray(raw)){output(t);return}
 const qs=raw.filter(q=>q&&typeof q.question==="string"&&Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=6&&q.options.every(v=>typeof v==="string")&&Number.isInteger(+q.answer)&&+q.answer>=0&&+q.answer<q.options.length).slice(0,12).map(q=>({...q,answer:+q.answer,page:Math.max(1,Number(q.page)||1)}));
 if(!qs.length){output("الاختبار وصل بصيغة غير مكتملة. جرّب إنشاء الاختبار مرة أخرى.");return}
 S.quiz=qs;
 $("lwOutput").innerHTML=qs.map((q,i)=>'<div class="lw-q"><b>'+(i+1)+'. '+esc(q.question)+'</b><small>صفحة '+esc(q.page)+'</small>'+q.options.map((v,j)=>'<label><input type="radio" name="lwq'+i+'" value="'+j+'"> '+esc(v)+'</label>').join("")+'</div>').join("")+'<button class="btn lw-gold-btn" id="lwGrade">صحح إجاباتي</button><div id="lwGradeResult"></div>';
 $("lwGrade").onclick=()=>{
  let correct=0,errors=[],reviews=[];
  qs.forEach((q,i)=>{
   const selected=document.querySelector('input[name="lwq'+i+'"]:checked'),right=!!selected&&+selected.value===q.answer;
   if(right)correct++;else errors.push({page:q.page,question:q.question,count:1});
   reviews.push('<div class="lw-answer-review '+(right?"is-correct":"is-wrong")+'"><b>'+(i+1)+'. '+(right?"إجابة صحيحة ✓":"راجع الإجابة")+'</b><p>الإجابة الصحيحة: '+esc(q.options[q.answer])+'</p>'+(q.explanation?'<small>'+esc(q.explanation)+'</small>':"")+'<small>صفحة '+esc(q.page)+'</small></div>');
  });
  errors.forEach(e=>{let old=S.weak.find(x=>x.page===e.page&&x.question===e.question);if(old)old.count++;else S.weak.push(e)});
  const score=Math.round(100*correct/qs.length);
  $("lwGradeResult").innerHTML='<h3 class="lw-gold">'+score+'% · '+correct+' من '+qs.length+'</h3>'+reviews.join("");
  save();renderWeak();
 };
}
function renderWeak(){$("lwWeakCount").textContent=S.weak.length;$("lwReviewQuiz").disabled=!S.weak.length||!S.totalPages;$("lwWeakList").innerHTML=S.weak.length?S.weak.map(w=>'<div class="lw-row"><div><b>صفحة '+w.page+'</b><small>'+esc(w.question||"نقطة تحتاج مراجعة")+' · '+w.count+' خطأ</small></div><button class="btn sm" data-page="'+w.page+'">افتح الصفحة</button></div>').join(""):'<p class="lw-muted">لا توجد نقاط ضعف مسجلة بعد. حل اختبارًا لتحديدها.</p>';$("lwWeakList").querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{$("lwFrom").value=b.dataset.page;$("lwTo").value=b.dataset.page;$("lwFrom").scrollIntoView({behavior:"smooth"})})}
async function run(task){
 let replies=[],donePages=[];
 const controls=["lwRun","lwExplain","lwReviewQuiz","lwAsk"];
 try{
  let pages=task==="review_quiz"?[...new Set(S.weak.map(w=>+w.page))].map(n=>S.pages.find(x=>x.n===n)).filter(Boolean).map(x=>({page:x.n,text:x.text})):chosen().filter(x=>x.text.trim()).map(x=>({page:x.n,text:x.text}));
  if(!pages.length)throw Error(task==="review_quiz"?"لا توجد صفحات مرتبطة بالأخطاء بعد.":"اختار صفحات فيها نص قابل للقراءة.");
  const batches=[];for(let i=0;i<pages.length;i+=8)batches.push(pages.slice(i,i+8));
  controls.forEach(id=>{if($(id))$(id).disabled=true});
  for(let i=0;i<batches.length;i++){
   status("جاري معالجة الدفعة "+(i+1)+" من "+batches.length+" · الصفحات "+batches[i][0].page+"–"+batches[i][batches[i].length-1].page);
   const reply=await ai(task,{pages:batches[i],weakPoints:S.weak});
   replies.push(reply);donePages.push(...batches[i].map(x=>x.page));
   if(task==="explanation"){batches[i].forEach(x=>{if(!S.explained.includes(x.page))S.explained.push(x.page)});save()}
  }
  const joined=replies.join("\n\n────────────\n\n");
  if(task==="quiz"||task==="review_quiz"){
   const questions=replies.flatMap(t=>{const j=parseJSON(t);return Array.isArray(j?.questions)?j.questions:[]});
   if(questions.length)quiz(JSON.stringify({questions}));else output(joined);
  }else if(task==="flashcards"){
   const cards=replies.flatMap(t=>{try{const a=JSON.parse(t);return Array.isArray(a)?a:[]}catch(e){return[]}});
   if(cards.length)$("lwOutput").innerHTML=cards.map((x,i)=>'<details class="lw-row"><summary>بطاقة '+(i+1)+' · '+esc(x.front)+'</summary><p>'+esc(x.back)+'</p></details>').join("");
   else output(joined);
  }else output(joined);
  save();renderWeak();status("اكتمل المحتوى ✓ · "+donePages.length+" صفحة");
 }catch(e){
  if(replies.length){output(replies.join("\n\n────────────\n\n")+"\n\nتم إنجاز "+donePages.length+" صفحة قبل توقف الطلب. تقدر تعيد المحاولة للصفحات المتبقية.");}
  toast(e.message);status(replies.length?"اكتمل جزء من المحتوى":"تعذر إكمال الطلب");
 }finally{controls.forEach(id=>{if($(id))$(id).disabled=false})}
}
function initLectureWorkspace(){if(!$("tab-lectures"))return;load();fillSubjects();$("lwSubject").onchange=e=>{S.subject=e.target.value;save()};$("lwFile").onchange=e=>readFile(e.target.files[0]);$("lwRate").onchange=e=>$("lwRateCustom").value=({relaxed:3,balanced:5,fast:8})[e.target.value];$("lwBuild").onclick=makePlan;$("lwApprove").onclick=()=>{S.approved=true;save();renderPlan();next();toast("تم اعتماد الخطة ✓")};$("lwFrom").onchange=renderPlan;$("lwTo").onchange=renderPlan;$("lwPause").onclick=()=>{S.paused=!S.paused;timerUI()};$("lwFinish").onclick=finish;$("lwExplain").onclick=()=>run("explanation");$("lwRun").onclick=()=>run($("lwAction").value);$("lwAsk").onclick=async()=>{let q=$("lwQuestion").value.trim();if(!q)return;$("lwAsk").disabled=true;status("جاري تجهيز الإجابة…");try{let t=await ai("ask",{pages:pagePayload(),question:q});output(t);$("lwQuestion").value="";status("وصلت الإجابة ✓")}catch(e){toast(e.message);status("تعذر إرسال السؤال")}finally{$("lwAsk").disabled=!S.totalPages}};$("lwReviewQuiz").onclick=()=>run("review_quiz");$("lwClear").onclick=()=>{if(!confirm("مسح ملف المحاضرة والخطة والنتائج؟"))return;localStorage.removeItem(STORE);if(tick)clearInterval(tick);tick=null;$("lwFile").value="";S={docName:"",subject:"",totalPages:0,pages:[],explained:[],weak:[],plan:[],approved:false,activeSession:0,seconds:0,running:false,paused:false,quiz:[]};$("lwPlanPreview").hidden=true;$("lwOutput").hidden=true;docUI();next();timerUI();status("ارفع ملفًا جديدًا")};document.querySelectorAll("[data-lw-tab]").forEach(b=>b.onclick=()=>{tabs(b.dataset.lwTab);let map={explanation:"explanation",summary:"summary",quiz:"quiz",essay:"essay",flashcards:"flashcards",mindmap:"mindmap"};if(map[b.dataset.lwTab])run(map[b.dataset.lwTab]);else $("lwWeakList").scrollIntoView({behavior:"smooth",block:"center"})});if(S.totalPages){docUI();$("lwPlanPreview").hidden=false;next()}renderWeak();tabs("explanation");timerUI()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initLectureWorkspace,{once:true});else initLectureWorkspace();
})();