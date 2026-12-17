(()=> {
const $=id=>document.getElementById(id),modal=$("feedbackModal"),form=$("feedbackForm"),open=$("feedbackOpen"),close=$("feedbackClose");
if(!modal||!form||!open||!close)return;
const endpoint="https://brgxtciiizvcuawcveeu.supabase.co/functions/v1/khotti-feedback",message=$("feedbackMessage"),count=$("feedbackCount"),status=$("feedbackStatus"),submit=$("feedbackSubmit");
const publishableKey="sb_publishable_figMXHyybCTUelWU876jXg_Smn_VMh1";
const show=(t,k="")=>{status.textContent=t;status.className="feedback-status "+k};
let previousFocus=null,previousOverflow="";
const focusable=()=>[...modal.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden&&el.getAttribute("aria-hidden")!=="true");
function hide(){
if(modal.hidden)return;
modal.hidden=true;document.body.style.overflow=previousOverflow;
if(previousFocus&&previousFocus.isConnected)previousFocus.focus();else open.focus();
}
open.onclick=()=>{
previousFocus=document.activeElement;previousOverflow=document.body.style.overflow;
modal.hidden=false;document.body.style.overflow="hidden";setTimeout(()=>message.focus(),0);
};
close.onclick=hide;modal.onclick=e=>{if(e.target===modal)hide()};
modal.addEventListener("keydown",e=>{
if(e.key==="Escape"){e.preventDefault();hide();return}
if(e.key!=="Tab")return;
const items=focusable();if(!items.length){e.preventDefault();return}
const first=items[0],last=items[items.length-1];
if(e.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){e.preventDefault();last.focus()}
else if(!e.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){e.preventDefault();first.focus()}
});
message.oninput=()=>count.textContent=String(message.value.length);
form.onsubmit=async e=>{
e.preventDefault();const text=message.value.trim();if(text.length<5)return show("اكتب تفاصيل أكتر شوية.","error");if($("feedbackWebsite").value)return;
const client=window.khottiSupabase;
if(!client)return show("خدمة الحسابات مش جاهزة في التطبيق.","error");
submit.disabled=true;show("جاري التحقق من حسابك…");
try{
const {data:{session},error:sessionError}=await client.auth.getSession();
if(sessionError||!session?.access_token)throw Error("سجّل دخولك الأول لإرسال الملاحظات.");
show("جاري إرسال رسالتك…");
const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token,"apikey":publishableKey},body:JSON.stringify({category:$("feedbackType").value,message:text,contact:$("feedbackContact").value.trim(),website:$("feedbackWebsite").value,appVersion:"2026-12-17"})});
const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||"تعذر إرسال الرسالة.");
show("وصلت رسالتك واتسجلت بنجاح في صندوق Feedback على GitHub. 💚","success");form.reset();count.textContent="0";setTimeout(hide,2200);
}catch(err){show("مقدرتش أبعت الرسالة: "+err.message+" — جرّب تاني.","error")}finally{submit.disabled=false}
};
})();
