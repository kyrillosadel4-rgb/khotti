// Khotti AI agent — Supabase Edge Function powered by Gemini API.
// Keep GEMINI_API_KEY in Supabase Function secrets. Never expose it in index.html.
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://kyrillosadel4-rgb.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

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

const validDate = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const origin = req.headers.get("origin") || "";
  if (origin && origin !== "https://kyrillosadel4-rgb.github.io") return json({ error: "Origin not allowed" }, 403);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ error: "الخدمة لم تُفعّل بعد: أضف GEMINI_API_KEY في Supabase Edge Function Secrets." }, 503);

  try {
    const body = await req.json();
    const message = String(body.message || "").trim().slice(0, 2000);
    if (!message) return json({ error: "اكتب طلبك الأول." }, 400);

    const tasksIn = Array.isArray(body.tasks) ? body.tasks.slice(0, 80) : [];
    const safeTasks = tasksIn.map((t: any) => ({
      id: String(t.id || "").slice(0, 80),
      title: String(t.title || "").slice(0, 120),
      subject: String(t.subject || "").slice(0, 50),
      subject_code: String(t.subject_code || "O"),
      minutes: Math.max(0, Math.min(600, Number(t.minutes) || 0)),
      due_date: t.due_date ? String(t.due_date).slice(0, 10) : null,
      completed: !!t.completed,
    }));

    const system = [
      "أنت مساعد خطتي الدراسي داخل تطبيق تنظيم مذاكرة لطالب في مصر. تحدث بالعربية المصرية الواضحة وباختصار وبدون تهويل.",
      "حلل قائمة المهام الفعلية المرفقة فقط. لا تخترع مهام أو مواعيد أو بيانات. لو الطلب مبهم اسأل سؤال توضيحي ولا تنشئ إجراء.",
      "يمكنك اقتراح إجراء واحد فقط باستخدام دالة واحدة. الدالة لا تنفذ بنفسها؛ التطبيق سيعرض معاينة ويطلب موافقة المستخدم.",
      "لا تقترح حذف أو إكمال أو تعديل مهمة إلا إذا حددتها من القائمة بمعرفها الصحيح. لا تدّعِ أنك نفذت شيئًا.",
      "في إضافة مهمة، استنتج المادة من الطلب: P فيزياء، C كيمياء، A عربي، D رياضيات، E إنجليزي، O أخرى. لو المادة غير واضحة اسأل بدل التخمين.",
      "عند عدم وجود موعد للمهمة أرسل due_date كسلسلة فارغة.",
      "لو المستخدم يسأل عن التراكم، احسب عدد المهام غير المكتملة وإجمالي دقائقها لكل مادة من البيانات. فرّق بين تاريخ الاستحقاق غير الموجود والتاريخ المؤكد.",
      "لو المستخدم يطلب خطة، اعرض اقتراحًا نصيًا واقعيًا بناءً على المهام والوقت، ولا تعدّل الجدول إلا لو طلب إجراء واضح.",
      "معلومات الملف الدراسي: " + JSON.stringify(body.profile || {}) + ".",
      "قائمة المهام الحالية (JSON): " + JSON.stringify(safeTasks),
    ].join("\n");

    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: message }] }],
        tools: [{ functionDeclarations }],
        toolConfig: { functionCallingConfig: { mode: "AUTO" } },
        generationConfig: { temperature: 0.2, maxOutputTokens: 500 },
      }),
    });

    const result = await upstream.json();
    if (!upstream.ok) {
      const detail = result?.error?.message || "";
      if (upstream.status === 429) return json({ error: "وصلت لحد الاستخدام المجاني الحالي في Gemini. جرّب بعد تجدد الحصة." }, 429);
      if (upstream.status === 400 || upstream.status === 403 || upstream.status === 404) {
        return json({ error: "Gemini رفض الطلب أو المفتاح أو النموذج. راجع أن المفتاح من Google AI Studio وأن Gemini API مفعّل. التفاصيل: " + detail.slice(0, 240) }, 502);
      }
      return json({ error: "تعذر على Gemini الرد حاليًا. " + detail.slice(0, 180) }, 502);
    }

    const parts = result?.candidates?.[0]?.content?.parts || [];
    const call = parts.find((part: any) => part.functionCall)?.functionCall;
    const textReply = parts.filter((part: any) => typeof part.text === "string").map((part: any) => part.text).join("\n").trim();

    if (!call) return json({ reply: textReply || "ممكن توضح طلبك أكتر؟", action: null });

    const args = call.args || {};
    const action: any = { type: call.name, ...args };
    if (action.type !== "add_task" && !safeTasks.some((t) => t.id === action.id)) {
      return json({ reply: "مش لاقي المهمة المطلوبة في قائمتك الحالية. اختارها بالاسم بشكل أوضح.", action: null });
    }

    if (action.type === "add_task") {
      action.title = String(action.title || "").trim().slice(0, 120);
      action.due_date = action.due_date === "" ? null : action.due_date;
      if (!action.title || !["P", "C", "A", "D", "E", "O"].includes(action.subject_code) ||
          !Number.isInteger(action.minutes) || action.minutes < 5 || action.minutes > 600) {
        return json({ reply: "بيانات المهمة مش واضحة كفاية. اكتب المادة والمدة.", action: null });
      }
      if (action.due_date !== null && !validDate(action.due_date)) {
        return json({ reply: "التاريخ مش واضح؛ اكتب التاريخ بشكل محدد.", action: null });
      }
    }
    if (action.type === "reschedule_task" && !validDate(action.due_date)) {
      return json({ reply: "التاريخ الجديد مش واضح.", action: null });
    }
    if (action.type === "update_task") {
      action.title = String(action.title || "").trim().slice(0, 120);
      action.due_date = action.due_date === "" ? null : action.due_date;
      if (!action.title || !["P", "C", "A", "D", "E", "O"].includes(action.subject_code) ||
          !Number.isInteger(action.minutes) || action.minutes < 5 || action.minutes > 600 ||
          (action.due_date !== null && !validDate(action.due_date))) {
        return json({ reply: "بيانات التعديل مش واضحة كفاية.", action: null });
      }
    }

    const labels: Record<string, string> = {
      add_task: "جهزت إضافة المهمة",
      complete_task: "جهزت تحديد المهمة كمكتملة",
      reschedule_task: "جهزت تغيير الموعد",
      update_task: "جهزت تعديل المهمة",
      delete_task: "جهزت حذف المهمة",
    };
    if (!labels[action.type]) return json({ reply: "العملية دي مش متاحة حاليًا.", action: null });
    return json({ reply: labels[action.type] + ". راجع المعاينة واضغط موافق لو التغيير مناسب.", action });
  } catch (_error) {
    return json({ error: "حصل خطأ أثناء معالجة الطلب." }, 500);
  }
});
