// Cloudflare Pages Functions ミドルウェア
// 外部サービスへの送信や Cookie を使わず、サーバー側でアクセスログだけを D1 に記録する。
// IP アドレスはそのまま保存せず、ソルトを混ぜた SHA-256 ハッシュ（先頭 16 文字）だけを残す。

const PAGES = new Set([
  "/",
  "/index.html",
  "/problem.html",
  "/problem",
  "/dashboard.html",
  "/dashboard",
  "/records.html",
  "/records",
  "/about.html",
  "/about",
]);

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function nowJstIso() {
  const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 19) + "+09:00";
}

export async function onRequest(context) {
  const res = await context.next();
  const db = context.env && context.env.DB;
  if (!db) return res;

  const req = context.request;
  const url = new URL(req.url);
  const status = res.status;
  const isPage = req.method === "GET" && (status === 200 || status === 304) && PAGES.has(url.pathname);
  const isNotFound = status === 404;
  if (!isPage && !isNotFound) return res;

  const ip = req.headers.get("CF-Connecting-IP") || "";
  const ua = req.headers.get("User-Agent") || "";
  const ref = req.headers.get("Referer") || "";
  const salt = context.env.LOG_SALT || "naruhodrill";
  const target = url.pathname + url.search;
  const t = nowJstIso();
  const h = crypto.randomUUID().replace(/-/g, "").slice(0, 20);

  context.waitUntil(
    (async () => {
      try {
        const vid = (await sha256Hex(`${salt}|${ip}|${ua}`)).slice(0, 16);
        await db
          .prepare(
            "INSERT OR IGNORE INTO access_logs (h, t, vid, method, target, status, ref, ua) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .bind(h, t, vid, req.method, target, status, ref, ua)
          .run();
      } catch {
        // ログ記録の失敗でサイトの表示を止めない
      }
    })()
  );

  return res;
}
