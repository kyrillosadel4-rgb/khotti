const allowedOrigins=new Set(["https://kyrillosadel4-rgb.github.io","https://localhost","capacitor://localhost"]);
const corsHeadersFor=(origin:string)=>({"Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"https://kyrillosadel4-rgb.github.io","Access-Control-Allow-Headers":"content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const json=(body:unknown,status=200,origin="")=>new Response(JSON.stringify(body),{status,headers:{...corsHeadersFor(origin),"Content-Type":"application/json"}});
// Best-effort per-isolate throttling to reduce automated feedback spam.
const recentSubmissions=new Map<string,number[]>();
Deno.serve(async req=>{
const origin=req.headers.get("origin")||"";
const respond=(body:unknown,status=200)=>json(body,status,origin);
if(req.method==="OPTIONS"){
if(origin&&!allowedOrigins.has(origin))return new Response("Origin not allowed",{status:403,headers:corsHeadersFor("")});
return new Response("ok",{headers:corsHeadersFor(origin)});
}
if(req.method!=="POST")return respond({error:"Method not allowed"},405);
const declaredLength=Number(req.headers.get("content-length")||0);
if(declaredLength>8192)return respond({error:"حجم الرسالة أكبر من المسموح."},413);
const contentType=req.headers.get("content-type")||"";
if(!contentType.toLowerCase().includes("application/json"))return respond({error:"صيغة الطلب غير مدعومة."},415);
if(origin&&!allowedOrigins.has(origin))return respond({error:"Origin not allowed"},403);
const clientIp=(req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim().slice(0,80);
const now=Date.now(),recent=(recentSubmissions.get(clientIp)||[]).filter(t=>now-t<10*60*1000);
if(recent.length>=3)return respond({error:"تم استلام عدة رسائل مؤخرًا من هذا الاتصال. حاول مرة أخرى بعد قليل."},429);
const token=Deno.env.get("KHOTTI_FEEDBACK_TOKEN");if(!token)return respond({error:"صندوق استقبال الرسائل لم يتم تفعيله بعد. أضف KHOTTI_FEEDBACK_TOKEN في GitHub Actions Secrets."},503);
try{
const rawBody=await req.text();if(rawBody.length>8192)return respond({error:"حجم الرسالة أكبر من المسموح."},413);
let body:any;try{body=JSON.parse(rawBody)}catch{return respond({error:"تعذر قراءة الرسالة. راجع البيانات وحاول مرة أخرى."},400)}
if(!body||typeof body!=="object"||Array.isArray(body))return respond({error:"بيانات الرسالة غير صالحة."},400);
if(String(body.website||"").trim())return respond({ok:true});
const category=String(body.category||"أخرى").trim().slice(0,40),message=String(body.message||"").trim(),contact=String(body.contact||"").trim().slice(0,120);
if(message.length<5||message.length>1500)return respond({error:"الرسالة لازم تكون بين 5 و1500 حرف."},400);
if(!["اقتراح","مشكلة تقنية","شكوى","تقييم","أخرى"].includes(category))return respond({error:"نوع الرسالة غير صالح."},400);
const title=("[Feedback] "+category+" — "+message.replace(/\s+/g," ").slice(0,65)).slice(0,110);
const issueBody=["## رسالة جديدة من تطبيق خطتي","","**النوع:** "+category,"**الرسالة:**",message,"",contact?"**وسيلة التواصل (اختيارية):** "+contact:"**وسيلة التواصل:** لم يترك المستخدم وسيلة تواصل.","","**وقت الإرسال (UTC):** "+new Date().toISOString(),"**نسخة التطبيق:** "+String(body.appVersion||"غير محددة").slice(0,40),"","---","تم إنشاء هذه التذكرة تلقائيًا من نموذج Feedback داخل تطبيق خطتي."].join("\n");
const response=await fetch("https://api.github.com/repos/kyrillosadel4-rgb/khotti/issues",{method:"POST",headers:{"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json","User-Agent":"Khotti-Feedback"},body:JSON.stringify({title,body:issueBody})});
const result=await response.json().catch(()=>({}));if(!response.ok){console.error("GitHub feedback issue failed:",response.status,result?.message);return respond({error:response.status===401||response.status===403?"تعذر الاتصال بصندوق GitHub. راجع صلاحية التوكن.":"حصل خطأ أثناء تسجيل الرسالة على GitHub."},502)}
recent.push(now);recentSubmissions.set(clientIp,recent);return respond({ok:true,issue:result.number,url:result.html_url});
}catch(error){console.error("Feedback handler error:",error);return respond({error:"تعذر معالجة الرسالة. حاول مرة أخرى."},500)}
});
