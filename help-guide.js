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
    <article class="help-guide help-guide-quick">
      <header class="help-guide-head"><div><span class="help-guide-kicker">خطتي في 3 خطوات</span><h2 id="helpGuideTitle">مش محتاج شرح طويل 👋</h2><p>ابدأ من هنا، والباقي هتلاقيه قدامك.</p></div><button type="button" class="help-guide-close" id="helpGuideClose" aria-label="إغلاق">×</button></header>
      <div class="help-guide-content help-guide-quick-content">
        <p><b>1.</b> اختار مرحلتك ومستواك، واكتب المواد والهدف.</p>
        <p><b>2.</b> ضيف اللي عليك في «مهامي» وحدد وقتًا واقعيًا لكل مهمة.</p>
        <p><b>3.</b> افتح المهمة التالية، ذاكر، وعلّمها «تم» بعد ما تخلص؛ خطتك وتقدمك هيتحدثوا تلقائيًا.</p>
      </div><footer class="help-guide-foot"><button type="button" class="btn" id="helpGuideDone">تمام، يلا نبدأ</button></footer>
    </article>`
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