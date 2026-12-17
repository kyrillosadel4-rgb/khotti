(()=> {
  if(window.__khottiSocialCommunityLoaded)return;
  const sb=window.khottiSupabase;
  if(!sb)return;
  window.__khottiSocialCommunityLoaded=true;
  const $=id=>document.getElementById(id);
  const el=(tag,txt,parent,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;if(parent)parent.append(n);return n};
  const btn=(parent,label,fn,cls="btn sm")=>{const b=el("button",label,parent,cls);b.type="button";b.onclick=fn;return b};
  const overlay=()=>{const bg=el("div","",document.body,"modal-bg");const box=el("div","",bg,"modal social-modal");const cleanup=()=>{if(bg._cleanup){bg._cleanup();bg._cleanup=null}};const close=btn(box,"إغلاق ×",()=>{cleanup();bg.remove()},"btn sm gh");close.style.float="left";bg.addEventListener("click",e=>{if(e.target===bg){cleanup();bg.remove()}});return {bg,box}};
  const notice=t=>{let n=$("khottiSocialNotice");if(!n){n=el("div","",document.body);n.id="khottiSocialNotice";n.className="social-notice";}n.textContent=t;n.hidden=false;setTimeout(()=>{n.hidden=true},4200)};
  const getSession=async()=>{const {data}=await sb.auth.getSession();return data.session};
  let currentProfile=null,isAdmin=false;
  function addTopButtons(){
    const host=$("topActions");if(!host)return;
    const specs=[
      ["khottiProfileBtn","👤 ملفي",openProfile,true],
      ["khottiGroupsBtn","👥 شلتي",openGroups,true],
      ["khottiAccountsBtn","⚙️ الحسابات",openAccounts,isAdmin]
    ];
    const normalize=value=>String(value||"").replace(/\s+/g," ").trim();
    for(const [id,label,handler,enabled] of specs){
      const matches=[...document.querySelectorAll("button")].filter(node=>
        node.id===id || node.dataset.khottiControl===id || normalize(node.textContent)===label
      );
      if(!enabled){
        matches.forEach(node=>node.remove());
        continue;
      }
      let control=matches.find(node=>host.contains(node))||matches[0];
      matches.forEach(node=>{if(node!==control)node.remove()});
      if(!control)control=btn(host,label,handler,"pill-btn");
      if(control.parentElement!==host)host.append(control);
      control.id=id;
      control.dataset.khottiControl=id;
      control.type="button";
      control.onclick=handler;
    }
  }
  function watchTopButtons(){
    if(window.__khottiTopButtonsObserver||!document.documentElement)return;
    window.__khottiTopButtonsObserver=new MutationObserver(()=>addTopButtons());
    window.__khottiTopButtonsObserver.observe(document.documentElement,{childList:true,subtree:true});
    addTopButtons();
  }
  async function refreshProfile(){
    const session=await getSession();if(!session)return;
    const {data,error}=await sb.from("profiles").select("*").eq("id",session.user.id).maybeSingle();
    if(!error){currentProfile=data;const spn=$("settingsProfileName");if(spn&&data?.name)spn.textContent=data.name;}
    const {data:admin}=await sb.from("admins").select("id").eq("id",session.user.id).maybeSingle();
    isAdmin=!!admin;addTopButtons();
  }
  async function openProfile(){
    await refreshProfile();
    const session=await getSession();if(!session)return;
    const {box}=overlay();el("h2","👤 ملفي الشخصي",box);
    const p=currentProfile||{};
    const avatarWrap=el("div","",box,"social-avatar-wrap");
    const avatar=el("img","",avatarWrap,"social-avatar");
    avatar.alt="صورتك الشخصية";
    avatar.src="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#777" opacity=".15"/><text x="50" y="63" text-anchor="middle" font-size="48">👤</text></svg>');
    const loadAvatar=async(path)=>{
      if(!path){avatar.src="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#777" opacity=".15"/><text x="50" y="63" text-anchor="middle" font-size="48">👤</text></svg>');return}
      const {data,error}=await sb.storage.from("photos").createSignedUrl(path,3600);
      if(!error&&data?.signedUrl)avatar.src=data.signedUrl;
    };
    loadAvatar(p.photo);
    const photoInput=el("input","",box,"social-photo-input");
    photoInput.type="file";photoInput.accept="image/png,image/jpeg,image/webp";
    const photoActions=el("div","",box,"social-photo-actions");
    btn(photoActions,"📷 اختار صورة",()=>photoInput.click(),"btn sm");
    btn(photoActions,"إزالة الصورة",async()=>{
      if(!currentProfile?.photo)return notice("مفيش صورة مرفوعة لإزالتها.");
      const oldPath=currentProfile.photo;
      const {error}=await sb.from("profiles").update({photo:null}).eq("id",session.user.id);
      if(error)return notice("تعذر إزالة الصورة. راجع إعدادات قاعدة البيانات.");
      currentProfile={...currentProfile,photo:null};await loadAvatar(null);
      await sb.storage.from("photos").remove([oldPath]);
      notice("اتشالت صورة البروفايل ✓");
    },"btn sm gh");
    photoInput.onchange=async()=>{
      const file=photoInput.files?.[0];if(!file)return;
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)){notice("اختار صورة JPG أو PNG أو WEBP.");photoInput.value="";return}
      if(file.size>5*1024*1024){notice("حجم الصورة لازم يكون 5 ميجابايت أو أقل.");photoInput.value="";return}
      const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
      const path=session.user.id+"/avatar-"+Date.now()+"."+ext;
      const upload=await sb.storage.from("photos").upload(path,file,{upsert:true,contentType:file.type,cacheControl:"3600"});
      if(upload.error){notice("فشل رفع الصورة. تأكد من تطبيق تحديث التخزين في Supabase.");photoInput.value="";return}
      const oldPath=currentProfile?.photo||null;
      const {error}=await sb.from("profiles").update({photo:path}).eq("id",session.user.id);
      if(error){await sb.storage.from("photos").remove([path]);notice("الصورة اترفعت لكن تعذر حفظها في الحساب.");photoInput.value="";return}
      currentProfile={...currentProfile,photo:path};await loadAvatar(path);
      if(oldPath)await sb.storage.from("photos").remove([oldPath]);
      photoInput.value="";notice("اتحدثت صورة البروفايل ✓");
    };
    const id=el("div","",box,"social-id");el("small","معرّف الحساب الثابت",id);
    const code=p.account_code||("KHT-"+session.user.id.replace(/-/g,"").slice(0,8).toUpperCase());
    const codeRow=el("div",code,id,"social-code");
    btn(id,"نسخ المعرّف",()=>{navigator.clipboard?.writeText(code).then(()=>notice("تم نسخ المعرّف")).catch(()=>notice("انسخ المعرّف يدويًا"))},"btn sm gh");
    const uuid=el("small","ID: "+session.user.id,box,"social-muted");
    const name=el("input","",box);name.value=p.name||"";name.maxLength=60;name.placeholder="اسم العرض";
    const bio=el("textarea","",box);bio.value=p.bio||"";bio.maxLength=240;bio.rows=3;bio.placeholder="اكتب نبذة قصيرة عنك (اختياري)";
    const opt=el("label","",box,"social-opt");const check=el("input","",opt);check.type="checkbox";check.checked=!!p.weekly_report_opt_in;el("span","أوافق على تحليل ملخص مذاكرتي وإرسال تقرير تحفيزي أسبوعي بالذكاء الاصطناعي.",opt);
    btn(box,"حفظ الملف",async()=>{
      const patch={name:name.value.trim(),bio:bio.value.trim(),weekly_report_opt_in:check.checked};
      if(!patch.name)return notice("اكتب اسم العرض الأول.");
      const {data,error}=await sb.rpc("update_own_khotti_profile",{
        p_name:patch.name,p_bio:patch.bio,p_weekly_report_opt_in:patch.weekly_report_opt_in
      });
      const saved=Array.isArray(data)?data[0]:data;
      if(error||!saved)return notice("تعذر حفظ الملف الشخصي. حدّث التطبيق وقاعدة البيانات وحاول مرة أخرى.");
      currentProfile={...p,name:saved.profile_name,bio:saved.profile_bio,weekly_report_opt_in:saved.weekly_report_opt_in,weekly_report_last_sent_at:saved.weekly_report_last_sent_at};
      notice("اتحفظ ملفك الشخصي ✓");
    });
    el("h3","📈 تقاريرك الأسبوعية",box);
    const reports=el("div","",box,"social-reports");
    const {data,error}=await sb.from("weekly_study_reports").select("week_start,completed_tasks,study_minutes,ai_message,created_at").eq("user_id",session.user.id).order("week_start",{ascending:false}).limit(5);
    if(error)el("p","فعّل تحديث قاعدة البيانات لعرض التقارير.",reports,"social-muted");
    else if(!data?.length)el("p","أول تقرير هيظهر بعد أسبوع من تفعيل الموافقة ووجود نشاط مذاكرة.",reports,"social-muted");
    else data.forEach(x=>{const card=el("article","",reports,"social-report");el("b","أسبوع "+x.week_start,card);el("p",x.completed_tasks+" مهمة مكتملة · "+x.study_minutes+" دقيقة مذاكرة",card);el("p",x.ai_message,card)});
  }
  async function openAccounts(){
    if(!isAdmin)return;
    const {box}=overlay();el("h2","⚙️ إدارة الحسابات",box);
    el("p","فعّل الحسابات أو أوقفها مؤقتًا. إيقاف الحساب يمنع صاحبه من الدخول ولا يحذف بياناته.",box,"social-muted");
    const list=el("div","",box,"social-account-list");
    const {data,error}=await sb.from("profiles").select("id,name,phone,status,account_code,created_at").order("created_at",{ascending:false}).limit(250);
    if(error){el("p","تعذر تحميل الحسابات. تأكد من صلاحيات الأدمن.",list);return}
    el("p","عدد الحسابات: "+data.length,list,"social-muted");
    data.forEach(p=>{
      const card=el("div","",list,"social-account");
      el("b",p.name||"بدون اسم",card);el("small",(p.account_code||p.id.slice(0,12))+" · "+(p.phone||"بدون هاتف")+" · "+(p.status||"غير محدد"),card,"social-muted");
      const actions=el("div","",card,"row");
      if(p.status!=="approved")btn(actions,"تفعيل",()=>setStatus(p.id,"approved",card));
      if(p.status!=="suspended")btn(actions,"إيقاف مؤقت",()=>setStatus(p.id,"suspended",card),"btn sm gh");
      if(p.status==="suspended")btn(actions,"إعادة التفعيل",()=>setStatus(p.id,"approved",card));
      if(p.status!=="rejected")btn(actions,"رفض",()=>setStatus(p.id,"rejected",card),"btn sm gh");
    });
  }
  async function setStatus(id,status,card){
    const {data,error}=await sb.rpc("admin_set_account_status",{target_user:id,new_status:status});
    if(error||data!==true){notice("تعذر تغيير الحالة. طبّق تحديث قاعدة البيانات أولًا.");return}
    notice("تم تحديث حالة الحساب.");card.remove();
  }
  async function openGroups(){
    await refreshProfile();
    const session=await getSession();
    if(!session)return notice("سجّل دخولك الأول عشان تستخدم شلل المذاكرة.");
    const {bg,box}=overlay();el("h2","👥 شلة المذاكرة",box);
    el("p","اعمل مجموعة خاصة بأصحابك وشاركوا رسائل التشجيع والتقدم. الانضمام بكود دعوة فقط.",box,"social-muted");
    const name=el("input","",box);name.placeholder="اسم الشلة";
    const desc=el("input","",box);desc.placeholder="وصف بسيط (اختياري)";
    btn(box,"＋ إنشاء شلة",async()=>{
      if(name.value.trim().length<2)return notice("اسم الشلة لازم يكون حرفين على الأقل.");
      const {data,error}=await sb.rpc("create_study_group",{group_name:name.value.trim(),group_description:desc.value.trim()});
      if(error){notice("فشل إنشاء الشلة: "+(error.message||"راجع اتصالك وقاعدة البيانات."));return}
      const invite=data?.[0]?.invite_code||data?.invite_code;
      if(!invite){notice("الشلة اتعملت لكن تعذر قراءة كود الدعوة. افتح القائمة وحدّثها.");}
      else notice("اتعملت الشلة! كود الدعوة: "+invite);
      bg.remove();await openGroups();
    });
    const joinRow=el("div","",box,"row");const code=el("input","",joinRow);code.placeholder="كود دعوة الشلة";
    btn(joinRow,"انضمام",async()=>{
      const {error}=await sb.rpc("join_study_group",{code:code.value.trim()});
      if(error){notice(error.message?.includes("كود")?"كود الدعوة غير صحيح.":"فشل الانضمام: "+(error.message||"راجع الكود والاتصال."));return}
      notice("انضممت للشلة ✓");bg.remove();await openGroups();
    });
    el("h3","شِلَلك",box);
    const list=el("div","",box,"social-groups");
    const {data,error}=await sb.from("study_group_members").select("group_id,role,study_groups(id,name,description,invite_code)").order("joined_at",{ascending:false});
    if(error){el("p","ميزة المجموعات تحتاج تطبيق ملف تحديث قاعدة البيانات الموجود في مستودع GitHub.",list,"social-muted");return}
    if(!data?.length)el("p","لسه مش في أي شلة. أنشئ واحدة أو استخدم كود دعوة صاحبك.",list,"social-muted");
    (data||[]).forEach(m=>{const g=m.study_groups;if(!g)return;const card=el("article","",list,"social-group");el("b",g.name,card);el("p",g.description||"مجموعة مذاكرة",card,"social-muted");el("small","كود الدعوة: "+g.invite_code,card);btn(card,"افتح الشلة والمحادثة",()=>openGroup(g),"btn sm")});
  }
  async function openGroup(g){
    const {bg,box}=overlay();
    el("h2","📚 "+g.name,box);
    const code=el("div","كود الدعوة: "+g.invite_code,box,"social-id");
    btn(code,"نسخ الكود",()=>navigator.clipboard?.writeText(g.invite_code).then(()=>notice("تم نسخ الكود")),"btn sm gh");

    el("h3","⏱️ غرفة المذاكرة المشتركة",box);
    const online=el("p","جاري معرفة الموجودين…",box,"social-muted");
    let channel=null,sessionTick=null,sessionPoll=null,messageTick=null;
    let disposed=false,loadingSession=false,loadingMessages=false,namesLoaded=false;
    let memberNames={};
    const cleanup=()=>{
      disposed=true;
      if(channel)channel.unsubscribe();
      [sessionTick,sessionPoll,messageTick].forEach(timer=>{if(timer)clearInterval(timer)});
    };
    bg._cleanup=cleanup;

    const presenceSession=await getSession();
    if(disposed)return;
    if(presenceSession&&sb.channel){
      channel=sb.channel("khotti-study-room-"+g.id,{config:{presence:{key:presenceSession.user.id}}});
      channel.on("presence",{event:"sync"},()=>{
        const state=channel.presenceState();
        online.textContent="🟢 موجودون الآن في الغرفة: "+Object.keys(state).length;
      });
      channel.subscribe(status=>{
        if(status==="SUBSCRIBED"&&!disposed)channel.track({name:currentProfile?.name||"طالب",state:"مذاكرة"});
      });
    }

    const subject=el("input","",box);subject.placeholder="المادة (مثلاً: فيزياء)";
    const goal=el("input","",box);goal.placeholder="هدف الجلسة (مثلاً: حل 20 سؤال)";
    const duration=el("select","",box);
    duration.innerHTML='<option value="25">25 دقيقة</option><option value="45">45 دقيقة</option><option value="60">60 دقيقة</option><option value="90">90 دقيقة</option>';
    const sessionInfo=el("div","",box,"social-report");
    const loadSession=async()=>{
      if(disposed||loadingSession)return;
      loadingSession=true;
      try{
        const {data,error}=await sb.from("study_group_sessions").select("*").eq("group_id",g.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
        if(disposed)return;
        sessionInfo.textContent="";
        if(error){el("p","غرفة المذاكرة تحتاج تحديث قاعدة البيانات أو التحقق من الاتصال.",sessionInfo,"social-muted");return}
        if(!data){el("p","مفيش جلسة شغالة حاليًا. ابدأ واحدة وخلي أصحابك يدخلوا الغرفة.",sessionInfo,"social-muted");return}
        const ends=new Date(data.ends_at).getTime(),active=ends>Date.now();
        el("b",active?"🟢 جلسة شغالة الآن":"انتهت آخر جلسة",sessionInfo);
        el("p",data.subject+" · "+data.duration_minutes+" دقيقة",sessionInfo);
        if(data.goal)el("p","الهدف: "+data.goal,sessionInfo);
        const clock=el("strong",active?"متبقي…":"تمت الجلسة ✓",sessionInfo);
        if(sessionTick)clearInterval(sessionTick);
        if(active)sessionTick=setInterval(()=>{
          if(disposed)return;
          const left=Math.max(0,Math.ceil((ends-Date.now())/1000));
          clock.textContent=left?("متبقي "+Math.floor(left/60)+" د "+String(left%60).padStart(2,"0")+" ث"):"انتهت الجلسة ✓";
        },1000);
      }finally{loadingSession=false}
    };
    btn(box,"ابدأ جلسة مذاكرة مشتركة",async()=>{
      const mins=Number(duration.value)||25;
      const {error}=await sb.rpc("start_study_group_session",{target_group:g.id,study_subject:subject.value.trim()||"مذاكرة عامة",study_goal:goal.value.trim(),duration:mins});
      if(error)return notice("تعذر بدء الجلسة. تأكد من تطبيق تحديث قاعدة البيانات.");
      notice("بدأت الجلسة! أصحابك هيشوفوا الجلسة عند تحديث الغرفة.");
      await loadSession();
    });
    await loadSession();
    if(disposed)return;
    sessionPoll=setInterval(loadSession,15000);

    el("h3","💬 دردشة الشلة",box);
    const feed=el("div","",box,"social-chat");
    const load=async()=>{
      if(disposed||loadingMessages)return;
      loadingMessages=true;
      try{
        const nearBottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<48;
        const {data,error}=await sb.from("study_group_messages").select("id,user_id,body,created_at").eq("group_id",g.id).order("created_at",{ascending:false}).limit(80);
        if(disposed)return;
        if(error){feed.textContent="تعذر تحميل الرسائل.";return}
        if(!namesLoaded){
          const {data:members,error:membersError}=await sb.rpc("get_study_group_member_names",{target_group:g.id});
          if(!membersError)(members||[]).forEach(x=>{memberNames[x.user_id]=x.display_name});
          namesLoaded=true;
        }
        feed.textContent="";
        [...(data||[])].reverse().forEach(m=>{
          const item=el("div","",feed,"social-message");
          el("b",memberNames[m.user_id]||"طالب",item);
          el("p",m.body,item);
          el("small",new Date(m.created_at).toLocaleString("ar-EG"),item,"social-muted");
        });
        if(nearBottom)feed.scrollTop=feed.scrollHeight;
      }finally{loadingMessages=false}
    };
    await load();
    if(disposed)return;
    const row=el("div","",box,"row");
    const input=el("input","",row);input.placeholder="اكتب رسالة تشجيع أو تحديث مذاكرتك…";input.maxLength=1200;input.style.flex="1";
    const sendMessage=async()=>{
      const body=input.value.trim();if(!body||disposed)return;
      const session=await getSession();if(!session||disposed)return;
      const sendButton=row.querySelector("button");if(sendButton)sendButton.disabled=true;
      try{
        const {error}=await sb.from("study_group_messages").insert({group_id:g.id,user_id:session.user.id,body});
        if(error)return notice("تعذر إرسال الرسالة.");
        input.value="";await load();
      }finally{if(sendButton)sendButton.disabled=false}
    };
    btn(row,"إرسال",sendMessage,"btn sm");
    input.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();sendMessage()}});
    btn(box,"تحديث الرسائل",load,"btn sm gh");
    messageTick=setInterval(load,12000);
  }
  async function weeklyReport(){
    const session=await getSession();if(!session||!currentProfile?.weekly_report_opt_in)return;
    const last=currentProfile.weekly_report_last_sent_at;
    if(!last||Date.now()-new Date(last).getTime()<7*86400000)return;
    if(!window.khottiGetWeeklySnapshot)return;
    const snap=window.khottiGetWeeklySnapshot();
    const {data:{session:auth}}=await sb.auth.getSession();if(!auth?.access_token)return;
    const res=await fetch("https://brgxtciiizvcuawcveeu.supabase.co/functions/v1/khotti-ai",{
      method:"POST",headers:{"Authorization":"Bearer "+auth.access_token,"apikey":"sb_publishable_figMXHyybCTUelWU876jXg_Smn_VMh1","Content-Type":"application/json"},
      body:JSON.stringify({message:"اكتب تقرير مذاكرة أسبوعي لطالب: عدد المهام المكتملة "+snap.completed+"، المهام المتبقية "+snap.pending+"، دقائق المذاكرة المسجلة "+snap.minutes+". اعرض ملاحظة واقعية عن التقدم ونقطة تحسين واحدة ورسالة تحفيزية قصيرة. لا تخترع بيانات ولا توبخ الطالب.",tasks:snap.tasks,profile:{name:currentProfile.name,weekly_summary:true}})
    });
    const result=await res.json().catch(()=>({}));
    if(!res.ok||!result.reply)return;
    const start=new Date();start.setDate(start.getDate()-7);
    const weekStart=start.toISOString().slice(0,10);
    const {error}=await sb.from("weekly_study_reports").upsert({user_id:session.user.id,week_start:weekStart,completed_tasks:snap.completed,study_minutes:snap.minutes,ai_message:String(result.reply).slice(0,4000)},{onConflict:"user_id,week_start"});
    if(error)return;
    const {data:marked,error:markError}=await sb.rpc("mark_khotti_weekly_report_sent");
    if(markError||marked!==true)return;
    currentProfile.weekly_report_last_sent_at=new Date().toISOString();
    notice("📩 تقريرك الأسبوعي جاهز! افتح ملفك الشخصي وشوف تقدمك.");
  }
  async function init(){
    const session=await getSession();if(!session)return;
    await refreshProfile();weeklyReport();
  }
  sb.auth.onAuthStateChange((_event,session)=>{if(session)setTimeout(init,250)});
  init();
  watchTopButtons();
})();
