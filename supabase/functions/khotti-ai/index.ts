// Khotti AI agent — Supabase Edge Function powered by Gemini API.
// Keep GEMINI_API_KEY in Supabase Function secrets. Never expose it in index.html.
const allowedOrigins = new Set([
  "https://kyrillosadel4-rgb.github.io",
  "https://localhost",       // Capacitor 6+ Android
  "capacitor://localhost",   // Capacitor iOS
]);
const corsHeadersFor = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://kyrillosadel4-rgb.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeadersFor(origin), "Content-Type": "application/json" } });

const functionDeclarations = [
  {
    name: "add_task",
    description: "Propose adding one study task to the user's plan.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        subject_code: { type: "STRING", enum: ["P", "C", "A", "D", "E", "O"] },
        minutes: { type: "INTEGER" },
        due_date: { type: "STRING", description: "Date in YYYY-MM-DD format, or empty string when no due date is specified." },
      },
      required: ["title", "subject_code", "minutes", "due_date"],
    },
  },
  {
    name: "complete_task",
    description: "Propose marking an existing task complete. Use only an exact task id from the supplied task list.",
    parameters: { type: "OBJECT", properties: { id: { type: "STRING" } }, required: ["id"] },
  },
  {
    name: "reschedule_task",
    description: "Propose changing the due date of an existing task. Use only an exact task id from the supplied task list.",
    parameters: {
      type: "OBJECT",
      properties: { id: { type: "STRING" }, due_date: { type: "STRING", description: "New date in YYYY-MM-DD format." } },
      required: ["id", "due_date"],
    },
  },
  {
    name: "update_task",
    description: "Propose editing the title, subject, duration or due date of an existing task. Use only an exact task id from the supplied task list.",
    parameters: {
      type: "OBJECT",
      properties: {
        id: { type: "STRING" },
        title: { type: "STRING" },
        subject_code: { type: "STRING", enum: ["P", "C", "A", "D", "E", "O"] },
        minutes: { type: "INTEGER" },
        due_date: { type: "STRING", description: "Date in YYYY-MM-DD format, or empty string when no due date is specified." },
      },
      required: ["id", "title", "subject_code", "minutes", "due_date"],
    },
  },
  {
    name: "delete_task",
    description: "Propose deleting an existing task. Use only an exact task id from the supplied task list. The app will ask the user to confirm.",
    parameters: { type: "OBJECT", properties: { id: { type: "STRING" } }, required: ["id"] },
  },
];

const validDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const respond = (body: unknown, status = 200) => json(body, status, origin);
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403, headers: corsHeadersFor("") });
    return new Response("ok", { headers: corsHeadersFor(origin) });
  }
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  if (origin && !allowedOrigins.has(origin)) return respond({ error: "Origin not allowed" }, 403);

  // Supabase verifies the access token at the Edge Function gateway (verify_jwt = true).
  // Verify it again here to confirm the user session before any Gemini-backed operation.
  const authorization = req.headers.get("authorization") || "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!accessToken) return respond({ error: "سجّل دخولك الأول لاستخدام المساعد." }, 401);
  if (!supabaseUrl || !supabaseAnonKey) return respond({ error: "إعدادات التحقق من الحساب غير مكتملة." }, 503);
  const supabaseBase = supabaseUrl.replace(/\/+$/, "");
  const userHeaders = { "Authorization": "Bearer " + accessToken, "apikey": supabaseAnonKey };
  let userId = "";
  try {
    const authResponse = await fetch(supabaseBase + "/auth/v1/user", { headers: userHeaders });
    if (!authResponse.ok) return respond({ error: "جلسة الدخول غير صالحة أو انتهت. سجّل دخولك مرة أخرى." }, 401);
    const user = await authResponse.json();
    if (!user?.id) return respond({ error: "تعذر التحقق من الحساب." }, 401);
    userId = String(user.id);
  } catch (_error) {
    return respond({ error: "تعذر التحقق من جلسة الدخول حاليًا." }, 503);
  }

  // Enforce entitlement at the server boundary; hiding the AI button is not access control.
  try {
    const rest = supabaseBase + "/rest/v1";
    const [adminResponse, profileResponse] = await Promise.all([
      fetch(rest + "/admins?id=eq." + encodeURIComponent(userId) + "&select=id&limit=1", { headers: userHeaders }),
      fetch(rest + "/profiles?id=eq." + encodeURIComponent(userId) + "&select=status&limit=1", { headers: userHeaders }),
    ]);
    if (!adminResponse.ok || !profileResponse.ok) {
      return respond({ error: "تعذر التحقق من صلاحية الحساب حاليًا." }, 503);
    }
    const [adminRows, profileRows] = await Promise.all([adminResponse.json(), profileResponse.json()]);
    const isAdmin = Array.isArray(adminRows) && adminRows.length > 0;
    const profile = Array.isArray(profileRows) ? profileRows[0] : null;

    if (!isAdmin) {
      if (!profile || profile.status !== "approved") {
        return respond({ error: "حسابك لم يتم تفعيله بعد. اشترك أو انتظر موافقة الإدارة." }, 403);
      }

      const entitlementResponse = await fetch(
        rest + "/khotti_entitlements?user_id=eq." + encodeURIComponent(userId) +
          "&select=access_status,trial_ends_at,current_period_end&limit=1",
        { headers: userHeaders },
      );
      if (!entitlementResponse.ok) {
        return respond({ error: "تعذر التحقق من الاشتراك حاليًا." }, 503);
      }
      const entitlementRows = await entitlementResponse.json();
      const entitlement = Array.isArray(entitlementRows) ? entitlementRows[0] : null;
      const now = Date.now();
      const trialValid = entitlement?.access_status === "trialing" &&
        !!entitlement.trial_ends_at && Date.parse(entitlement.trial_ends_at) > now;
      const paidValid = entitlement?.access_status === "active" &&
        !!entitlement.current_period_end && Date.parse(entitlement.current_period_end) > now;
      if (!trialValid && !paidValid) {
        return respond({ error: "انتهت التجربة أو الاشتراك. افتح صفحة الاشتراك لتجديد الوصول." }, 403);
      }
    }
  } catch (_error) {
    return respond({ error: "تعذر التحقق من صلاحية الاشتراك حاليًا." }, 503);
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return respond({ error: "الخدمة لم تُفعّل بعد: أضف GEMINI_API_KEY في Supabase Edge Function Secrets." }, 503);
  // Upgrade reasoning quality by default; retain a server-side override for cost/latency tuning.
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.8-flash";

  const reserveAiQuota = async () => {
    const quotaResponse = await fetch(supabaseBase + "/rest/v1/rpc/consume_khotti_ai_quota", {
      method: "POST",
      headers: { ...userHeaders, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(8000),
    });
    if (!quotaResponse.ok) return { ok: false, allowed: false, retryAfterSeconds: 0 };
    const quotaPayload = await quotaResponse.json();
    const quota = Array.isArray(quotaPayload) ? quotaPayload[0] : quotaPayload;
    return { ok: !!quota, allowed: quota?.allowed === true, retryAfterSeconds: Math.max(0, Number(quota?.retry_after_seconds) || 0) };
  };

  try {
    const body = await req.json();
    const isWorkspace = body.mode === "workspace";
    const message = String(body.message || "").trim().slice(0, 2000);
    if (!isWorkspace && !message) return respond({ error: "اكتب طلبك الأول." }, 400);

    if (isWorkspace) {
      const task = String(body.workspaceTask || "explanation").slice(0, 40);
      const subject = String(body.subject || "غير محدد").slice(0, 80);
      const docName = String(body.documentName || "المحاضرة").slice(0, 120);
      const question = String(body.question || "").slice(0, 1200);
      const allowedTasks = ["explanation", "summary", "quiz", "review_quiz", "essay", "flashcards", "mindmap", "ask"];
      if (!allowedTasks.includes(task)) return respond({ error: "نوع طلب المذاكرة غير مدعوم." }, 400);
      const pageItems = Array.isArray(body.pages) ? body.pages.slice(0, 8).map((p: any) => ({ page: Math.max(1, Math.min(10000, Number(p.page) || 1)), text: String(p.text || "").slice(0, 4500) })).filter((p: any) => p.text.trim()) : [];
      if (!pageItems.length) return respond({ error: "لم يصل نص صفحات قابل للشرح." }, 400);
      if (pageItems.reduce((total: number, p: any) => total + p.text.length, 0) > 36000) {
        return respond({ error: "حجم الصفحات كبير. اختار صفحات أقل أو قسّم المحاضرة إلى أجزاء أصغر." }, 413);
      }
      const quota = await reserveAiQuota();
      if (!quota.ok) return respond({ error: "تعذر التحقق من حد استخدام المساعد حاليًا. حاول بعد قليل." }, 503);
      if (!quota.allowed) return respond({ error: "وصلت لحد استخدام المساعد المسموح لحسابك. جرّب بعد " + quota.retryAfterSeconds + " ثانية.", retryAfterSeconds: quota.retryAfterSeconds }, 429);
      const prompts: Record<string, string> = {
        explanation: "اشرح كل صفحة على حدة وبالترتيب: الفكرة العامة، شرح تفصيلي منظم، أهم النقاط والقوانين والتعريفات، ومثال عند الحاجة. لا تدمج الصفحات ولا تخترع معلومات. وضح ما لا يظهر في النص.",
        summary: "لخّص كل صفحة منفصلة ثم استخرج أهم النقاط والقوانين والمصطلحات للمراجعة.",
        quiz: "أنشئ اختبار اختيار من متعدد. أخرج JSON صالحًا فقط بالشكل {\"questions\":[{\"page\":1,\"question\":\"...\",\"options\":[\"...\",\"...\",\"...\",\"...\"],\"answer\":0,\"explanation\":\"...\"}]}. answer رقم من 0 إلى 3.",
        review_quiz: "أنشئ اختبار اختيار من متعدد مخصصًا لنقاط الضعف السابقة. أخرج JSON صالحًا فقط بالشكل {\"questions\":[{\"page\":1,\"question\":\"...\",\"options\":[\"...\",\"...\",\"...\",\"...\"],\"answer\":0,\"explanation\":\"...\"}]}.",
        essay: "أنشئ أسئلة مقالية متنوعة من الصفحات مع عناصر الإجابة النموذجية.",
        flashcards: "أنشئ بطاقات مراجعة قصيرة. أخرج JSON صالحًا فقط كمصفوفة [{\"front\":\"سؤال أو مصطلح\",\"back\":\"الإجابة\"}].",
        mindmap: "حوّل المحتوى إلى خريطة ذهنية نصية متدرجة بعناوين رئيسية وفرعية وروابط بين الأفكار.",
        ask: "أجب عن سؤال الطالب اعتمادًا على الصفحات فقط. إذا لم توجد المعلومة فقل ذلك بوضوح."
      };
      const system = [
        "أنت مدرس خبير لطلاب الثانوية العامة في مصر. اشرح بالعربية التعليمية الواضحة، واستخدم المصطلحات الإنجليزية بين قوسين عند الحاجة.",
        "اعتمد على الصفحات المرفقة فقط ولا تنسب للمنهج معلومة غير موجودة. لا تختلق أرقام صفحات أو قوانين. اذكر رقم الصفحة.",
        "المادة: " + subject + ". الملف: " + docName + ".",
        prompts[task] || prompts.explanation,
        "عدد أسئلة الاختبار المطلوب: " + Math.max(3, Math.min(12, Number(body.count) || 5)) + ".",
        "نقاط الضعف السابقة: " + JSON.stringify(Array.isArray(body.weakPoints) ? body.weakPoints.slice(0, 20) : []) + "."
      ].join("\n");
      const contents = [{ role: "user", parts: [
        { text: "نص الصفحات:\n" + pageItems.map((p: any) => "=== PAGE " + p.page + " ===\n" + p.text).join("\n\n") },
        ...(question ? [{ text: "سؤال الطالب: " + question }] : [])
      ] }];
      const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents,
          generationConfig: { thinkingConfig: { thinkingLevel: "MEDIUM" }, maxOutputTokens: task === "explanation" ? 7000 : 4500,
            ...(task === "quiz" || task === "review_quiz" || task === "flashcards" ? { responseMimeType: "application/json" } : {}) } })
      });
      let result: any;
      try { result = await upstream.json(); }
      catch (_error) { return respond({ error: "استجابة خدمة الذكاء الاصطناعي غير مفهومة. جرّب مرة أخرى." }, 502); }
      if (!upstream.ok) {
        const detail = result?.error?.message || "";
        if (upstream.status === 429) return respond({ error: "وصلت لحد الاستخدام الحالي في Gemini. جرّب بعد تجدد الحصة." }, 429);
        return respond({ error: "تعذر توليد المحتوى الدراسي. " + detail.slice(0, 200) }, 502);
      }
      const parts = result?.candidates?.[0]?.content?.parts || [];
      const reply = parts.filter((p: any) => typeof p.text === "string").map((p: any) => p.text).join("\n").trim();
      return respond({ reply: reply || "لم يصل محتوى من النموذج. جرّب مرة أخرى." });
    }

    const tasksIn = Array.isArray(body.tasks) ? body.tasks.slice(0, 80) : [];
    const safeTasks: Array<{ id: string; title: string; subject: string; subject_code: string; minutes: number; due_date: string | null; completed: boolean }> = tasksIn.map((t: any) => ({
      id: String(t.id || "").slice(0, 80),
      title: String(t.title || "").slice(0, 120),
      subject: String(t.subject || "").slice(0, 50),
      subject_code: String(t.subject_code || "O"),
      minutes: Math.max(0, Math.min(600, Number(t.minutes) || 0)),
      due_date: t.due_date ? String(t.due_date).slice(0, 10) : null,
      completed: !!t.completed,
    }));

    const quota = await reserveAiQuota();
    if (!quota.ok) return respond({ error: "تعذر التحقق من حد استخدام المساعد حاليًا. حاول بعد قليل." }, 503);
    if (!quota.allowed) return respond({ error: "وصلت لحد استخدام المساعد المسموح لحسابك. جرّب بعد " + quota.retryAfterSeconds + " ثانية.", retryAfterSeconds: quota.retryAfterSeconds }, 429);

    const system = [
      "أنت مساعد خطتي الدراسي داخل تطبيق تنظيم مذاكرة لطالب في مصر. تحدث بالعربية المصرية الواضحة وباختصار وبدون تهويل.",
      "حلل قائمة المهام الفعلية المرفقة فقط. لا تخترع مهام أو مواعيد أو بيانات. لو الطلب مبهم اسأل سؤال توضيحي ولا تنشئ إجراء.",
      "استفد من سجل المحادثة السابق للحفاظ على السياق، لكن اعتبر بيانات المهام الحالية هي المصدر الوحيد للحقيقة عن حالة الخطة.",
      "عند وضع خطة: راعِ المواعيد الأقرب والمتأخرة، مجموع الدقائق، وتوزيع الجهد على المواد. لا تفترض أن الطالب يستطيع إنجاز كل شيء في يوم واحد.",
      "عند الشرح: ابدأ بإجابة مباشرة، ثم خطوات قصيرة ومثال عند الحاجة. ميّز بوضوح بين المعلومة المؤكدة والافتراض، وقل لا أعرف إذا كانت البيانات غير كافية.",
      "لا تعطِ إجابة منهجية جازمة إذا لم تتوفر بيانات الدرس أو المصدر؛ اطلب نص السؤال أو صورة/صفحة المنهج بدل اختراع معلومة.",
      "يمكنك اقتراح إجراء واحد فقط باستخدام دالة واحدة. الدالة لا تنفذ بنفسها؛ التطبيق سيعرض معاينة ويطلب موافقة المستخدم.",
      "لا تقترح حذف أو إكمال أو تعديل مهمة إلا إذا حددتها من القائمة بمعرفها الصحيح. لا تدّعِ أنك نفذت شيئًا.",
      "في إضافة مهمة، استنتج المادة من الطلب: P فيزياء، C كيمياء، A عربي، D رياضيات، E إنجليزي، O أخرى. لو المادة غير واضحة اسأل بدل التخمين.",
      "عند عدم وجود موعد للمهمة أرسل due_date كسلسلة فارغة.",
      "لو المستخدم يسأل عن التراكم، احسب عدد المهام غير المكتملة وإجمالي دقائقها لكل مادة من البيانات. فرّق بين تاريخ الاستحقاق غير الموجود والتاريخ المؤكد.",
      "لو المستخدم يطلب خطة، اعرض اقتراحًا نصيًا واقعيًا بناءً على المهام والوقت، ولا تعدّل الجدول إلا لو طلب إجراء واضح.",
      "معلومات الملف الدراسي: " + JSON.stringify(body.profile || {}) + ".",
      "طريقة مخاطبة الطالب: " + (body.profile?.gender === "female" ? "خاطبها بصيغة المؤنث" : "خاطبه بصيغة المذكر") + ".",
      "مستوى الطالب: " + (body.profile?.learning_level === "beginner" ? "مبتدئ يحتاج شرحًا بسيطًا جدًا وخطوة واحدة واضحة في كل مرة، مع تقسيم العمل إلى أجزاء صغيرة وعدم إغراقه بالمهام." : body.profile?.learning_level === "advanced" ? "متقدم؛ قدّم تحديًا مناسبًا، وركز على الإتقان والاسترجاع النشط والمراجعة المتباعدة دون افتراض معرفة غير مذكورة." : "متوسط؛ استخدم شرحًا واضحًا وخطة متوازنة ومهامًا قابلة للتنفيذ.") + ".",
      "استخدم صيغة المخاطبة المختارة في كل رد، وتجنب السخرية أو وصف الطالب بالكسل أو ضعف الذكاء.",
      "قائمة المهام الحالية (JSON): " + JSON.stringify(safeTasks),
    ].join("\n");

    const history = Array.isArray(body.history) ? body.history.slice(-8).map((item: any) => ({
      role: item?.role === "model" ? "model" : "user",
      text: String(item?.text || "").trim().slice(0, 1800),
    })).filter((item: any) => item.text) : [];
    const contents = [...history.map((item: any) => ({ role: item.role, parts: [{ text: item.text }] })),
      { role: "user", parts: [{ text: message }] }];
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        tools: [{ functionDeclarations }],
        toolConfig: { functionCallingConfig: { mode: "AUTO" } },
        generationConfig: { thinkingConfig: { thinkingLevel: "MEDIUM" }, maxOutputTokens: 1200 },
      }),
    });

    let result: any;
    try { result = await upstream.json(); }
    catch (_error) { return respond({ error: "استجابة Gemini غير مفهومة. جرّب مرة أخرى." }, 502); }
    if (!upstream.ok) {
      const detail = result?.error?.message || "";
      if (upstream.status === 429) return respond({ error: "وصلت لحد الاستخدام المجاني الحالي في Gemini. جرّب بعد تجدد الحصة." }, 429);
      if (upstream.status === 400 || upstream.status === 403 || upstream.status === 404) {
        return respond({ error: "Gemini رفض الطلب أو المفتاح أو النموذج. راجع أن المفتاح من Google AI Studio وأن Gemini API مفعّل. التفاصيل: " + detail.slice(0, 240) }, 502);
      }
      return respond({ error: "تعذر على Gemini الرد حاليًا. " + detail.slice(0, 180) }, 502);
    }

    const parts = result?.candidates?.[0]?.content?.parts || [];
    const call = parts.find((part: any) => part.functionCall)?.functionCall;
    const textReply = parts.filter((part: any) => typeof part.text === "string").map((part: any) => part.text).join("\n").trim();

    if (!call) return respond({ reply: textReply || "ممكن توضح طلبك أكتر؟", action: null });

    const args = call.args || {};
    const action: any = { type: call.name, ...args };
    if (action.type !== "add_task" && !safeTasks.some((t) => t.id === action.id)) {
      return respond({ reply: "مش لاقي المهمة المطلوبة في قائمتك الحالية. اختارها بالاسم بشكل أوضح.", action: null });
    }

    if (action.type === "add_task") {
      action.title = String(action.title || "").trim().slice(0, 120);
      action.due_date = action.due_date === "" ? null : action.due_date;
      if (!action.title || !["P", "C", "A", "D", "E", "O"].includes(action.subject_code) ||
          !Number.isInteger(action.minutes) || action.minutes < 5 || action.minutes > 600) {
        return respond({ reply: "بيانات المهمة مش واضحة كفاية. اكتب المادة والمدة.", action: null });
      }
      if (action.due_date !== null && !validDate(action.due_date)) {
        return respond({ reply: "التاريخ مش واضح؛ اكتب التاريخ بشكل محدد.", action: null });
      }
    }
    if (action.type === "reschedule_task" && !validDate(action.due_date)) {
      return respond({ reply: "التاريخ الجديد مش واضح.", action: null });
    }
    if (action.type === "update_task") {
      action.title = String(action.title || "").trim().slice(0, 120);
      action.due_date = action.due_date === "" ? null : action.due_date;
      if (!action.title || !["P", "C", "A", "D", "E", "O"].includes(action.subject_code) ||
          !Number.isInteger(action.minutes) || action.minutes < 5 || action.minutes > 600 ||
          (action.due_date !== null && !validDate(action.due_date))) {
        return respond({ reply: "بيانات التعديل مش واضحة كفاية.", action: null });
      }
    }

    const labels: Record<string, string> = {
      add_task: "جهزت إضافة المهمة",
      complete_task: "جهزت تحديد المهمة كمكتملة",
      reschedule_task: "جهزت تغيير الموعد",
      update_task: "جهزت تعديل المهمة",
      delete_task: "جهزت حذف المهمة",
    };
    if (!labels[action.type]) return respond({ reply: "العملية دي مش متاحة حاليًا.", action: null });
    return respond({ reply: labels[action.type] + ". راجع المعاينة واضغط موافق لو التغيير مناسب.", action });
  } catch (_error) {
    return respond({ error: "حصل خطأ أثناء معالجة الطلب." }, 500);
  }
});
