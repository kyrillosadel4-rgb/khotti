/* Khotti manual payments: Vodafone Cash + InstaPay, admin-reviewed only. */
(() => {
  const sb = window.khottiSupabase;
  if (!sb || document.getElementById("khottiBillingEntry")) return;
  const style = document.createElement("style");
  style.textContent = `
    #khottiBillingEntry{position:fixed;left:14px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:44;border:0;border-radius:999px;padding:11px 16px;background:var(--acc,#22c55e);color:#041b0c;font:700 13px inherit;box-shadow:0 5px 18px #0005}
    #khottiBillingLayer{position:fixed;inset:0;z-index:90;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px}
    #khottiBillingPanel{width:min(560px,100%);max-height:88vh;overflow:auto;background:var(--card,#131922);color:var(--ink,#eef3f8);border:1px solid var(--line,#333);border-radius:18px;padding:18px;font:14px/1.6 system-ui,sans-serif}
    #khottiBillingPanel input,#khottiBillingPanel select{width:100%;padding:9px;border-radius:9px;border:1px solid var(--line,#555);background:var(--card2,#222);color:inherit;margin:4px 0 10px}
    #khottiBillingPanel button{padding:8px 12px;border:0;border-radius:9px;margin:4px;cursor:pointer}
    #khottiBillingPanel .primary{background:var(--acc,#22c55e);color:#041b0c;font-weight:700}
    #khottiBillingPanel .muted{background:var(--card2,#222);color:inherit;border:1px solid var(--line,#555)}
    #khottiBillingPanel .billrow{padding:10px;border:1px solid var(--line,#444);border-radius:10px;margin:8px 0}
  `;
  document.head.append(style);
  const btn=document.createElement("button");
  btn.id="khottiBillingEntry";btn.textContent="💳 الاشتراك والدفع";
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const field=(label,id,type="text",value="")=>`<label>${label}<input id="${id}" type="${type}" value="${esc(value)}"></label>`;
  async function open(){
    const {data:{session}}=await sb.auth.getSession();
    if(!session){alert("سجّل الدخول أولًا.");return;}
    const [{data:settings},{data:own},{data:admin}]=await Promise.all([
      sb.from("khotti_payment_settings").select("*").eq("id",true).maybeSingle(),
      sb.from("khotti_payment_requests").select("*").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(5),
      sb.from("admins").select("id").eq("id",session.user.id).maybeSingle()
    ]);
    const layer=document.createElement("div");layer.id="khottiBillingLayer";
    const panel=document.createElement("section");panel.id="khottiBillingPanel";
    const destination=settings?.receiver_phone||"لم يضبط الأدمن رقم الاستلام بعد";
    panel.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center"><h2>الاشتراك والدفع</h2><button class="muted" id="billClose">إغلاق</button></div>
      <div class="billrow"><b>رقم الاستلام</b><div dir="ltr" style="font-size:20px;margin:6px 0">${esc(destination)}</div><small>التحويل متاح عبر Vodafone Cash أو InstaPay إلى نفس الرقم، حسب إمكانية البحث عنه داخل تطبيق الدفع.</small></div>
      <label>مدة الاشتراك<select id="billPlan"><option value="monthly">شهري — ${settings?.monthly_price_egp?esc(settings.monthly_price_egp)+" جنيه":"السعر غير محدد"}</option><option value="yearly">سنوي — ${settings?.yearly_price_egp?esc(settings.yearly_price_egp)+" جنيه":"السعر غير محدد"}</option></select></label>
      <label>وسيلة التحويل<select id="billMethod"><option value="vodafone_cash">Vodafone Cash</option><option value="instapay">InstaPay</option></select></label>
      ${field("رقم مرجع العملية (اختياري)","billReference")}
      <button class="primary" id="billSubmit" ${!settings?.receiver_phone?"disabled":""}>أرسلت التحويل — إرسال طلب مراجعة</button>
      <p style="font-size:12px;opacity:.75">لن يتفعّل الاشتراك بمجرد إرسال الطلب. الأدمن يتحقق من وصول المبلغ فعليًا ثم يوافق.</p>
      <h3>طلباتي السابقة</h3><div id="billOwn">${(own||[]).map(x=>`<div class="billrow">${x.plan_interval==="monthly"?"شهري":"سنوي"} · ${x.payment_method==="instapay"?"InstaPay":"Vodafone Cash"} · ${x.amount_egp} جنيه · ${x.status==="pending"?"قيد المراجعة":x.status==="approved"?"مقبول":"مرفوض"}</div>`).join("")||"لا توجد طلبات بعد."}</div>
      ${admin? `<hr><h3>إعدادات الأدمن</h3>${field("رقم المحفظة/الاستلام المصري","billPhone","tel",settings?.receiver_phone||"")}${field("السعر الشهري بالجنيه","billMonthly","number",settings?.monthly_price_egp||"")}${field("السعر السنوي بالجنيه","billYearly","number",settings?.yearly_price_egp||"")}<button class="primary" id="billSaveSettings">حفظ إعدادات الدفع</button><h3>طلبات تنتظر المراجعة</h3><div id="billPending">تحميل…</div>`:""}`;
    layer.append(panel);document.body.append(layer);
    const close=()=>layer.remove();panel.querySelector("#billClose").onclick=close;layer.addEventListener("click",e=>{if(e.target===layer)close()});
    panel.querySelector("#billSubmit")?.addEventListener("click",async()=>{
      const b=panel.querySelector("#billSubmit");b.disabled=true;
      const {error}=await sb.rpc("khotti_submit_payment_request",{p_payment_method:panel.querySelector("#billMethod").value,p_plan_interval:panel.querySelector("#billPlan").value,p_transfer_reference:panel.querySelector("#billReference").value});
      if(error){alert(error.message);b.disabled=false;return;}
      alert("تم إرسال طلب المراجعة. لن يُفتح الاشتراك إلا بعد تأكيد الأدمن وصول التحويل.");close();
    });
    if(admin){
      panel.querySelector("#billSaveSettings").onclick=async()=>{
        const {error}=await sb.rpc("khotti_set_payment_settings",{p_receiver_phone:panel.querySelector("#billPhone").value.trim(),p_monthly_price_egp:Number(panel.querySelector("#billMonthly").value),p_yearly_price_egp:Number(panel.querySelector("#billYearly").value)});
        if(error)alert(error.message);else{alert("تم حفظ إعدادات الدفع.");close();}
      };
      const {data:pending,error}=await sb.from("khotti_payment_requests").select("id,user_id,payment_method,plan_interval,amount_egp,transfer_reference,created_at").eq("status","pending").order("created_at",{ascending:true});
      const list=panel.querySelector("#billPending");
      if(error)list.textContent="تعذر تحميل الطلبات: "+error.message;
      else if(!pending?.length)list.textContent="لا توجد طلبات معلقة.";
      else list.innerHTML=pending.map(x=>`<div class="billrow"><b>${esc(x.user_id)}</b><div>${x.payment_method==="instapay"?"InstaPay":"Vodafone Cash"} · ${x.plan_interval==="monthly"?"شهري":"سنوي"} · ${x.amount_egp} جنيه</div><small>مرجع التحويل: ${esc(x.transfer_reference||"غير مضاف")}</small><div><button class="primary" data-approve="${x.id}">تأكيد الاستلام وتفعيل</button><button class="muted" data-reject="${x.id}">رفض</button></div></div>`).join("");
      list.querySelectorAll("[data-approve]").forEach(b=>b.onclick=async()=>{
        if(!confirm("تحققت بنفسك من وصول المبلغ إلى المحفظة؟"))return;
        b.disabled=true;const {error}=await sb.rpc("khotti_review_payment_request",{p_request_id:b.dataset.approve,p_approve:true,p_admin_note:"تم التحقق من وصول التحويل"});
        if(error){alert(error.message);b.disabled=false;}else{alert("تم تفعيل الاشتراك.");location.reload();}
      });
      list.querySelectorAll("[data-reject]").forEach(b=>b.onclick=async()=>{
        const note=prompt("سبب الرفض (اختياري):")||"";b.disabled=true;
        const {error}=await sb.rpc("khotti_review_payment_request",{p_request_id:b.dataset.reject,p_approve:false,p_admin_note:note});
        if(error){alert(error.message);b.disabled=false;}else{alert("تم رفض الطلب.");close();}
      });
    }
  }
  btn.addEventListener("click",open);
  window.khottiOpenBilling=open;
  const mount=()=>{if(!document.body.contains(btn))document.body.append(btn);};
  const remove=()=>btn.remove();
  sb.auth.onAuthStateChange((_event,session)=>{if(session)mount();else remove();});
  sb.auth.getSession().then(({data})=>{if(data.session)mount();});
})();
