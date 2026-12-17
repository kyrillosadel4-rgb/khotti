const allowedOrigins = new Set([
  "https://kyrillosadel4-rgb.github.io",
  "https://localhost",
  "capacitor://localhost",
]);
const corsHeadersFor = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://kyrillosadel4-rgb.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeadersFor(origin), "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const respond = (body: unknown, status = 200) => json(body, status, origin);

  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return new Response("Origin not allowed", { status: 403, headers: corsHeadersFor("") });
    }
    return new Response("ok", { headers: corsHeadersFor(origin) });
  }
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  if (origin && !allowedOrigins.has(origin)) return respond({ error: "Origin not allowed" }, 403);

  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > 8192) return respond({ error: "حجم الرسالة أكبر من المسموح." }, 413);
  const contentType = req.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return respond({ error: "صيغة الطلب غير مدعومة." }, 415);
  }

  // The gateway also enforces verify_jwt=true. Resolve the user here so throttling
  // is tied to an authenticated account rather than a client-controlled IP header.
  const accessToken = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!accessToken) return respond({ error: "سجّل دخولك الأول لإرسال الملاحظات." }, 401);
  if (!supabaseUrl || !supabaseAnonKey) return respond({ error: "إعدادات التحقق من الحساب غير مكتملة." }, 503);

  try {
    const authResponse = await fetch(supabaseUrl.replace(/\/+$/, "") + "/auth/v1/user", {
      headers: { "Authorization": "Bearer " + accessToken, "apikey": supabaseAnonKey },
    });
    if (!authResponse.ok) return respond({ error: "جلسة الدخول غير صالحة أو انتهت. سجّل دخولك مرة أخرى." }, 401);
    const user = await authResponse.json();
    if (!user?.id) return respond({ error: "تعذر التحقق من الحساب." }, 401);
  } catch (_error) {
    return respond({ error: "تعذر التحقق من جلسة الدخول حاليًا." }, 503);
  }

  const token = Deno.env.get("KHOTTI_FEEDBACK_TOKEN");
  if (!token) return respond({ error: "صندوق استقبال الرسائل لم يتم تفعيله بعد. راجع إعدادات GitHub Actions Secrets." }, 503);

  try {
    const rawBody = await req.text();
    if (rawBody.length > 8192) return respond({ error: "حجم الرسالة أكبر من المسموح." }, 413);

    let body: any;
    try { body = JSON.parse(rawBody); }
    catch { return respond({ error: "تعذر قراءة الرسالة. راجع البيانات وحاول مرة أخرى." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond({ error: "بيانات الرسالة غير صالحة." }, 400);
    }
    if (String(body.website || "").trim()) return respond({ ok: true });

    const category = String(body.category || "أخرى").trim().slice(0, 40);
    const message = String(body.message || "").trim();

    if (message.length < 5 || message.length > 1500) {
      return respond({ error: "الرسالة لازم تكون بين 5 و1500 حرف." }, 400);
    }
    if (!["اقتراح", "مشكلة تقنية", "شكوى", "تقييم", "أخرى"].includes(category)) {
      return respond({ error: "نوع الرسالة غير صالح." }, 400);
    }

    const safeMessage = message
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[بريد محذوف]")
      .replace(/(?:\+?20|0)?1[0125](?:[\s-]?\d){8}/g, "[رقم محذوف]");
    const title = ("[Feedback] " + category + " — " + safeMessage.replace(/\s+/g, " ").slice(0, 65)).slice(0, 110);
    const issueBody = [
      "## رسالة جديدة من تطبيق خطتي", "",
      "**النوع:** " + category,
      "**الرسالة (بعد إزالة أرقام الهواتف والبريد الإلكتروني):**", safeMessage, "",
      "",
      "**وقت الإرسال (UTC):** " + new Date().toISOString(),
      "**نسخة التطبيق:** " + String(body.appVersion || "غير محددة").slice(0, 40),
      "",
      "---",
      "تم إنشاء هذه التذكرة تلقائيًا من نموذج Feedback داخل تطبيق خطتي.",
    ].join("\n");

    // Enforce a durable per-account limit in Postgres; Edge isolates may restart or scale horizontally.
    const quotaResponse = await fetch(supabaseUrl.replace(/\/+$/, "") + "/rest/v1/rpc/consume_khotti_feedback_quota", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + accessToken,
        "apikey": supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: AbortSignal.timeout(8000),
    });
    if (!quotaResponse.ok) {
      console.error("Feedback quota RPC failed:", quotaResponse.status);
      return respond({ error: "تعذر التحقق من حد إرسال الرسائل حاليًا. حاول بعد قليل." }, 503);
    }
    const quotaPayload = await quotaResponse.json().catch(() => null);
    const quota = Array.isArray(quotaPayload) ? quotaPayload[0] : quotaPayload;
    if (quota?.allowed !== true) {
      const retry = Math.max(1, Number(quota?.retry_after_seconds) || 1);
      return respond({ error: "تم استلام عدة رسائل من حسابك مؤخرًا. حاول مرة أخرى بعد " + retry + " ثانية." }, 429);
    }

    const response = await fetch("https://api.github.com/repos/kyrillosadel4-rgb/khotti/issues", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "Khotti-Feedback",
      },
      body: JSON.stringify({ title, body: issueBody }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("GitHub feedback issue failed:", response.status, result?.message);
      return respond({
        error: response.status === 401 || response.status === 403
          ? "تعذر الاتصال بصندوق GitHub. راجع صلاحية التوكن."
          : "حصل خطأ أثناء تسجيل الرسالة على GitHub.",
      }, 502);
    }

    return respond({ ok: true, issue: result.number, url: result.html_url });
  } catch (error) {
    console.error("Feedback handler error:", error);
    return respond({ error: "تعذر معالجة الرسالة. حاول مرة أخرى." }, 500);
  }
});
