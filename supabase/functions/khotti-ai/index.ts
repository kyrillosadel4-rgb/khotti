// Khotti AI agent — deploy as Supabase Edge Function: khotti-ai
// Keep OPENAI_API_KEY in Supabase Function secrets. Never expose it in index.html.
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://kyrillosadel4-rgb.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const tools = [
  { type: "function", function: { name: "add_task", description: "Propose adding one study task to the user's plan.", strict: true, parameters: { type: "object", additionalProperties: false, properties: { title: { type: "string" }, subject_code: { type: "string", enum: ["P","C","A","D","E","O"] }, minutes: { type: "integer", minimum: 5, maximum: 600 }, due_date: { type: ["string","null"] } }, required: ["title","subject_code","minutes","due_date"] } } },
  { type: "function", function: { name: "complete_task", description: "Propose marking an existing task complete. Use only an exact task id from the supplied task list.", strict: true, parameters: { type: "object", additionalProperties: false, properties: { id: { type: "string" } }, required: ["id"] } } },
  { type: "function", function: { name: "reschedule_task", description: "Propose changing the due date of an existing task. Use only an exact task id from the supplied task list.", strict: true, parameters: { type: "object", additionalProperties: false, properties: { id: { type: "string" }, due_date: { type: "string" } }, required: ["id","due_date"] } } },
  { type: "function", function: { name: "update_task", description: "Propose editing the title, subject, duration or due date of an existing task. Use only an exact task id from the supplied task list.", strict: true, parameters: { type: "object", additionalProperties: false, properties: { id: { type: "string" }, title: { type: "string" }, subject_code: { type: "string", enum: ["P","C","A","D","E","O"] }, minutes: { type: "integer", minimum: 5, maximum: 600 }, due_date: { type: ["string","null"] } }, required: ["id","title","subject_code","minutes","due_date"] } } },
  { type: "function", function: { name: "delete_task", description: "Propose deleting an existing task. Use only an exact task id from the supplied task list. The app will ask the user to confirm.", strict: true, parameters: { type: "object", additionalProperties: false, properties: { id: { type: "string" } }, required: ["id"] } } }
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const origin = req.headers.get("origin") || "";
  if (origin && origin !== "https://kyrillosadel4-rgb.github.io") return json({ error: "Origin not allowed" }, 403);
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "الخدمة لم تُفعّل بعد: مفتاح الذكاء الاصطناعي غير مضبوط على الخادم." }, 503);
  try {
    const body = await req.json();
    const message = String(body.message || "").trim().slice(0, 2000);
    if (!message) return json({ error: "اكتب طلبك الأول." }, 400);
    const tasksIn = Array.isArray(body.tasks) ? body.tasks.slice(0, 80) : [];
    const safeTasks = tasksIn.map((t: any) => ({
      id: String(t.id || "").slice(0, 80), title: String(t.title || "").slice(0, 120),
      subject: String(t.subject || "").slice(0, 50), subject_code: String(t.subject_code || "O"),
      minutes: Math.max(0, Math.min(600, Number(t.minutes) || 0)),
      due_date: t.due_date ? String(t.due_date).slice(0, 10) : null, completed: !!t.completed
    }));
    const system = [
      "أنت مساعد خطتي الدراسي داخل تطبيق تنظيم مذاكرة لطالب في مصر. تحدث بالعربية المصرية الواضحة وباختصار وبدون تهويل.",
      "حلل قائمة المهام الفعلية المرفقة فقط. لا تخترع مهام أو مواعيد أو بيانات. لو الطلب مبهم اسأل سؤال توضيحي ولا تنشئ إجراء.",
      "يمكنك اقتراح إجراء واحد فقط باستخدام أداة واحدة. الأداة لا تنفذ بنفسها؛ التطبيق سيعرض معاينة ويطلب موافقة المستخدم.",
      "لا تقترح حذف أو إكمال أو تعديل مهمة إلا إذا حددتها من القائمة بمعرفها الصحيح. لا تدّعِ أنك نفذت شيئًا.",
      "في إضافة مهمة، استنتج المادة من الطلب: P فيزياء، C كيمياء، A عربي، D رياضيات، E إنجليزي، O أخرى. لو المادة غير واضحة اسأل بدل التخمين.",
      "لو المستخدم يسأل عن التراكم، احسب عدد المهام غير المكتملة وإجمالي دقائقها لكل مادة من البيانات. فرّق بين تاريخ الاستحقاق غير الموجود والتاريخ المؤكد.",
      "لو المستخدم يطلب خطة، اعرض اقتراحًا نصيًا واقعيًا بناءً على المهام والوقت، ولا تعدّل الجدول إلا لو طلب إجراء واضح.",
      "معلومات الملف الدراسي: " + JSON.stringify(body.profile || {}) + ".",
      "قائمة المهام الحالية (JSON): " + JSON.stringify(safeTasks)
    ].join("\n");
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-4.1-mini", messages: [{ role: "system", content: system }, { role: "user", content: message }], tools, tool_choice: "auto", parallel_tool_calls: false, temperature: 0.2, max_tokens: 500 })
    });
    const result = await upstream.json();
    if (!upstream.ok) return json({ error: result?.error?.message || "تعذر على نموذج الذكاء الاصطناعي الرد." }, 502);
    const choice = result.choices?.[0]?.message;
    const call = choice?.tool_calls?.[0];
    if (!call) return json({ reply: choice?.content || "ممكن توضح طلبك أكتر؟", action: null });
    let args: any;
    try { args = JSON.parse(call.function.arguments); } catch { return json({ reply: "ملحقتش أفهم الإجراء المطلوب بدقة. وضّح طلبك.", action: null }); }
    const action = { type: call.function.name, ...args };
    if (action.type !== "add_task" && !safeTasks.some((t) => t.id === action.id)) return json({ reply: "مش لاقي المهمة المطلوبة في قائمتك الحالية. اختارها بالاسم بشكل أوضح.", action: null });
    if (action.type === "add_task") {
      action.title = String(action.title || "").slice(0, 120);
      if (!action.title || !["P","C","A","D","E","O"].includes(action.subject_code) || !Number.isInteger(action.minutes) || action.minutes < 5 || action.minutes > 600) return json({ reply: "بيانات المهمة مش واضحة كفاية. اكتب المادة والمدة.", action: null });
      if (action.due_date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(action.due_date)) return json({ reply: "التاريخ مش واضح؛ اكتب التاريخ بشكل محدد.", action: null });
    }
    if (action.type === "reschedule_task" && !/^\d{4}-\d{2}-\d{2}$/.test(action.due_date)) return json({ reply: "التاريخ الجديد مش واضح.", action: null });
    if (action.type === "update_task" && (!String(action.title || "").trim() || !["P","C","A","D","E","O"].includes(action.subject_code) || !Number.isInteger(action.minutes) || action.minutes < 5 || action.minutes > 600 || (action.due_date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(action.due_date)))) return json({ reply: "بيانات التعديل مش واضحة كفاية.", action: null });
    const labels: Record<string,string> = { add_task: "جهزت إضافة المهمة", complete_task: "جهزت تحديد المهمة كمكتملة", reschedule_task: "جهزت تغيير الموعد", update_task: "جهزت تعديل المهمة", delete_task: "جهزت حذف المهمة" };
    if (!labels[action.type]) return json({ reply: "العملية دي مش متاحة حاليًا.", action: null });
    return json({ reply: labels[action.type] + ". راجع المعاينة واضغط موافق لو التغيير مناسب.", action });
  } catch (error) {
    return json({ error: "حصل خطأ أثناء معالجة الطلب." }, 500);
  }
});
