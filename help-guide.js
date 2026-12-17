(() => {
  const button = document.getElementById("helpGuideBtn");
  if (!button) return;
  const modal = document.createElement("section");
  modal.className = "help-guide-backdrop";
  modal.id = "helpGuideModal";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "helpGuideTitle");
  modal.innerHTML = `
    <article class="help-guide">
      <header class="help-guide-head">
        <div><span class="help-guide-kicker">دليل الاستخدام</span><h2 id="helpGuideTitle">أهلاً بيك في خطتي 👋</h2><p>شرح سريع لكل جزء، خطوة بخطوة ومن غير تعقيد.</p></div>
        <button type="button" class="help-guide-close" id="helpGuideClose" aria-label="إغلاق">×</button>
      </header>
      <nav class="help-guide-index" aria-label="أقسام الدليل">
        <a href="#hg-start">البداية</a><a href="#hg-tasks">المهام</a><a href="#hg-schedule">الجدول</a><a href="#hg-focus">التركيز</a><a href="#hg-lectures">مذاكرة المحاضرات</a><a href="#hg-tools">الأدوات والذكاء الاصطناعي</a><a href="#hg-settings">الإعدادات</a>
      </nav>
      <div class="help-guide-content">
        <section id="hg-start"><h3>🚀 1) ابدأ من هنا</h3><ol><li>من زر <b>«اختر مرحلتك»</b> حدّد مرحلتك وشعبتك.</li><li>اكتب هدفك الدراسي في خانة <b>«حلمي / هدفي»</b>.</li><li>لفّ على الأقسام مرة واحدة عشان تعرف مكان كل حاجة. بياناتك وخطتك بتتسجل على نفس الجهاز؛ استخدم تصدير النسخة الاحتياطية من أدوات المذاكرة المتقدمة، واحتفظ بالملف في مكان آمن.</li></ol></section>
        <section id="hg-tasks"><h3>✅ 2) المهام والمخطط</h3><ol><li>افتح <b>«المهام والمخطط»</b> واضغط إضافة مهمة.</li><li>اختار المادة، واكتب المطلوب بوضوح، وحدد الوقت والتاريخ لو محتاج.</li><li>علّم المهمة كمكتملة بعد ما تخلصها فعلًا؛ كده تقدر تتابع المتبقي وإنجازك.</li><li>استخدم تشغيل المؤقت بجوار المهمة لو عايز تحسب وقت مذاكرتها.</li></ol><p class="help-guide-note">نصيحة: قسّم «محاضرة الفيزياء» لمهام أصغر زي مشاهدة الشرح، حل الواجب، ومراجعة الأخطاء.</p></section>
        <section id="hg-schedule"><h3>📅 3) الجدول الدراسي والتقويم</h3><ul><li><b>الجدول الدراسي:</b> رتّب مواعيد الحصص أو جلسات المذاكرة خلال الأسبوع.</li><li><b>التقويم:</b> راجع التواريخ والمهام المرتبطة بالأيام، وانتقل بين الأيام لمتابعة اللي عليك.</li><li><b>الخطة والمعدل:</b> سجّل بياناتك الدراسية وتابع التقدم حسب الأدوات الموجودة في القسم.</li></ul></section>
        <section id="hg-focus"><h3>🍅 4) بومودورو ووضع العزل</h3><ul><li><b>بومودورو:</b> افتح القسم، اضبط وقت التركيز والراحة، واضغط ابدأ. تقدر توقف المؤقت أو تعيد ضبطه.</li><li><b>وضع العزل:</b> اختار المهام والمدة ثم ابدأ. استخدمه كمساحة تركيز، واخرج منه من زر الإنهاء.</li><li>خلي مدة الجلسة مناسبة للمهمة، وخد راحة فعلية بين الجلسات.</li></ul></section>
        <section id="hg-lectures"><h3>📖 5) مذاكرة المحاضرات بالـ PDF</h3><ol><li>افتح <b>«مذاكرة المحاضرات»</b> وارفع ملف PDF نصّي أو ملف TXT.</li><li>بعد قراءة الملف، اضبط عدد الصفحات وسرعة المذاكرة وساعاتك ومدة الجلسة.</li><li>راجع معاينة الخطة، وبعدها وافق عليها عشان تبدأ.</li><li>افتح الجلسة التالية، شغّل المؤقت، واتبع نطاق الصفحات وسجّل تقدمك.</li><li>من مساحة الذكاء الاصطناعي اختار شرح صفحة، ملخص، اختبار، أسئلة مقالية، كروت، خريطة ذهنية أو اسأل عن نقطة مش واضحة.</li><li>الأخطاء في الاختبارات بتساعدك تجمع نقاط الضعف وتعمل لها اختبار مراجعة.</li></ol><p class="help-guide-warning">مهم: الملف لازم يكون فيه نص قابل للتحديد والقراءة. ملفات السكان أو الصور فقط والرسومات المضمنة قد لا تُقرأ بشكل صحيح حاليًا. واستخدام أدوات AI يحتاج تسجيل دخول وتوفر خدمة الذكاء الاصطناعي.</p></section>
        <section id="hg-tools"><h3>🧰 6) الأدوات والمساعد الذكي</h3><ul><li><b>الآلة الحاسبة:</b> افتحها من الأدوات، اكتب العملية واختار DEG أو RAD للزوايا قبل حساب الدوال المثلثية.</li><li><b>المساعد الذكي:</b> اكتب سؤالك بشكل محدد، واذكر المادة والدرس. راجع أي اقتراح لتعديل المهام قبل الموافقة عليه.</li><li><b>المراجع:</b> أضف اسم الكتاب أو المذكرة وحدد المادة، ويمكنك حفظ رابط المرجع لو عندك.</li></ul></section>
        <section id="hg-settings"><h3>⚙️ 7) الإعدادات وحل المشاكل</h3><ul><li>من الإعدادات راجع بيانات حسابك وتفضيلات التطبيق وأدوات النسخ الاحتياطي المتاحة.</li><li>لو التحديث ظهر أعلى التطبيق، اضغط <b>«تحديث الآن»</b> وانتظر إعادة التحميل.</li><li>لو ملف المحاضرة مش بيتقرأ، جرّب نسخة PDF نصية أو TXT.</li><li>لو AI مش بيرد، تأكد إنك مسجل دخولك وإن الاتصال بالإنترنت شغال؛ ممكن تكون الخدمة غير متاحة مؤقتًا.</li></ul></section>
        <div class="help-guide-end">ابدأ بخطوة واحدة: سجّل مهمة واضحة، وحدد لها وقت، وبعدها تابع إنجازك. بالتوفيق! 💚</div>
      </div>
      <footer class="help-guide-foot"><button type="button" class="btn" id="helpGuideDone">تمام، فهمت</button></footer>
    </article>`;
  const videoSection = document.createElement("section");
  videoSection.className = "help-video-hub";
  videoSection.setAttribute("aria-label", "فيديوهات شرح الاستخدام");
  videoSection.innerHTML = `
    <div class="help-video-heading"><div><span class="help-guide-kicker">شرح بالفيديو</span><h3>🎬 اتفرّج واتعلّم من داخل خطتي</h3><p>فيديوهات قصيرة لكل جزء، ومع كل فيديو ملخص مكتوب.</p></div><span class="help-video-live">داخل التطبيق</span></div>
    <div class="help-video-player-wrap" id="helpVideoPlayerWrap" hidden>
      <video id="helpGuideVideo" controls playsinline preload="metadata"></video>
      <div class="help-video-now"><b id="helpVideoTitle"></b><span id="helpVideoDuration"></span></div>
      <p id="helpVideoSummary" class="help-video-summary"></p>
    </div>
    <div class="help-video-status" id="helpVideoStatus" role="status" aria-live="polite">جاري تحميل قائمة الفيديوهات…</div>
    <div class="help-video-list" id="helpVideoList"></div>
    <p class="help-video-footnote">الفيديوهات تُحمّل عند تشغيلها، ولا تُضاف إلى حجم ملف التطبيق.</p>
  `;
  const guideContent = modal.querySelector(".help-guide-content");
  if (guideContent) guideContent.prepend(videoSection);

  const videoEl = videoSection.querySelector("#helpGuideVideo");
  const playerWrap = videoSection.querySelector("#helpVideoPlayerWrap");
  const videoStatus = videoSection.querySelector("#helpVideoStatus");
  const videoList = videoSection.querySelector("#helpVideoList");
  const videoTitle = videoSection.querySelector("#helpVideoTitle");
  const videoDuration = videoSection.querySelector("#helpVideoDuration");
  const videoSummary = videoSection.querySelector("#helpVideoSummary");
  const fallbackVideos = [
    {id:"welcome",title:"جولة سريعة في خطتي",category:"البداية",duration:"60 ثانية",src:"",summary:"تعرّف على أقسام التطبيق، وابدأ بتحديد مرحلتك وهدفك الدراسي."},
    {id:"tasks",title:"إضافة المهام ومتابعة الإنجاز",category:"المهام",duration:"45–60 ثانية",src:"",summary:"اختار المادة، اكتب المهمة، حدّد وقتها، وعلّمها كمكتملة بعد تنفيذها."},
    {id:"schedule",title:"تنظيم الجدول والتقويم",category:"الجدول",duration:"45–60 ثانية",src:"",summary:"رتّب مواعيدك الأسبوعية واستخدم التقويم لمراجعة المهام حسب التاريخ."},
    {id:"focus",title:"مؤقت التركيز ووضع العزل",category:"التركيز",duration:"30–60 ثانية",src:"",summary:"اضبط جلسة تركيز مناسبة، وحدد المهام التي ستعمل عليها قبل البدء."},
    {id:"lectures",title:"مذاكرة المحاضرات وملفات PDF",category:"المحاضرات",duration:"60–90 ثانية",src:"",summary:"ارفع ملفًا نصيًا قابلًا للقراءة، جهّز خطة الجلسات، وتابع تقدمك."},
    {id:"ai",title:"استخدام المساعد الذكي",category:"الأدوات والذكاء الاصطناعي",duration:"45–60 ثانية",src:"",summary:"اكتب سؤالًا محددًا، وراجع أي اقتراح لتغيير مهامك قبل الموافقة."},
    {id:"settings",title:"الحساب والإعدادات وحل المشاكل",category:"الإعدادات",duration:"45–60 ثانية",src:"",summary:"راجع إعداداتك، واستخدم التحديث والنسخ الاحتياطي عند الحاجة."}
  ];
  const safeVideoUrl = value => {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const parsed = new URL(value.trim(), document.baseURI);
      return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
    } catch (_) { return ""; }
  };
  function renderVideoGuides(videos) {
    videoList.textContent = "";
    videos.forEach(item => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "help-video-card";
      const title = document.createElement("b");
      title.textContent = item.title || "فيديو شرح";
      const meta = document.createElement("small");
      meta.textContent = (item.category || "شرح") + " · " + (item.duration || "فيديو قصير");
      const summary = document.createElement("span");
      summary.textContent = item.summary || "";
      const src = safeVideoUrl(item.src);
      const state = document.createElement("em");
      state.textContent = src ? "▶ تشغيل الفيديو" : "الفيديو قيد التجهيز";
      card.append(title, meta, summary, state);
      card.disabled = !src;
      if (src) {
        card.addEventListener("click", () => {
          videoEl.pause();
          videoEl.src = src;
          const poster = safeVideoUrl(item.poster);
          if (poster) videoEl.poster = poster; else videoEl.removeAttribute("poster");
          videoTitle.textContent = item.title || "شرح الاستخدام";
          videoDuration.textContent = item.duration || "";
          videoSummary.textContent = item.summary || "";
          playerWrap.hidden = false;
          videoStatus.textContent = "الفيديو جاهز للتشغيل.";
          videoEl.load();
          videoEl.play().catch(() => { videoStatus.textContent = "اضغط تشغيل داخل مشغّل الفيديو."; });
          playerWrap.scrollIntoView({behavior:"smooth",block:"nearest"});
        });
      }
      videoList.append(card);
    });
    const ready = videos.filter(v => safeVideoUrl(v.src)).length;
    videoStatus.textContent = ready
      ? "متاح حاليًا " + ready + " من " + videos.length + " فيديوهات."
      : "قائمة الشروحات جاهزة، وسيظهر زر التشغيل هنا بمجرد رفع ملفات الفيديو.";
  }
  fetch("./help-videos.json", {cache:"no-store"})
    .then(response => { if (!response.ok) throw new Error("catalog unavailable"); return response.json(); })
    .then(data => renderVideoGuides(Array.isArray(data.videos) ? data.videos : fallbackVideos))
    .catch(() => renderVideoGuides(fallbackVideos));

  videoEl.addEventListener("error", () => {
    videoStatus.textContent = "تعذر تشغيل الفيديو. راجع رابط الملف أو صيغة MP4 / WebM.";
  });
  document.body.appendChild(modal);
  let previousFocus = null;
  let previousOverflow = "";
  const getFocusable = () => [...modal.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )].filter(el => !el.hidden && el.getAttribute("aria-hidden") !== "true");
  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = previousOverflow;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
    else button.focus();
  };
  button.addEventListener("click", () => {
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.hidden = false;
    document.getElementById("helpGuideClose").focus();
  });
  modal.addEventListener("click", e => {
    if (e.target === modal || e.target.closest("#helpGuideClose") || e.target.closest("#helpGuideDone")) close();
  });
  modal.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const focusable = getFocusable();
    if (!focusable.length) { e.preventDefault(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
      e.preventDefault(); first.focus();
    }
  });
  modal.querySelectorAll(".help-guide-index a").forEach(a => a.addEventListener("click", () => {
    const target = modal.querySelector(a.getAttribute("href"));
    if (target) target.scrollIntoView({behavior:"smooth",block:"start"});
  }));
})();