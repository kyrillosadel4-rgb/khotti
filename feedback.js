(()=> {
const $=id=>document.getElementById(id),modal=$("feedbackModal"),form=$("feedbackForm"),open=$("feedbackOpen"),close=$("feedbackClose");
if(!modal||!form||!open||!close)return;
const endpoint="https://brgxtciiizvcuawcveeu.supabase.co/functions/v1/khotti-feedback",message=$("feedbackMessage"),count=$("feedbackCount"),status=$("feedbackStatus"),submit=$("feedbackSubmit");
const show=(t,k="")=>{status.textContent=t;status.className="feedback-status "+k};
function hide(){modal.hidden=true;document.body.style.overflow=""}
open.onclick=()=>{modal.hidden=false;document.body.style.overflow="hidden";setTimeout(()=>message.focus(),50)};
close.onclick=hide;modal.onclick=e=>{if(e.target===modal)hide()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden)hide()});
message.oninput=()=>count.textContent=String(message.value.length);
form.onsubmit=async e=>{
e.preventDefault();const text=message.value.trim();if(text.length<5)return show("اكتب تفاصيل أكتر شوية.","error");if($("feedbackWebsite").value)return;
submit.disabled=true;show("جاري إرسال رسالتك…");
try{const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({category:$("feedbackType").value,message:text,contact:$("feedbackContact").value.trim(),website:$("feedbackWebsite").value,appVersion:"2026-12-17"})});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||"تعذر إرسال الرسالة.");
show("وصلت رسالتك واتسجلت بنجاح في صندوق Feedback على GitHub. 💚","success");form.reset();count.textContent="0";setTimeout(hide,2200);
}catch(err){show("مقدرتش أبعت الرسالة: "+err.message+" — جرّب تاني.","error")}finally{submit.disabled=false}
};
})();
