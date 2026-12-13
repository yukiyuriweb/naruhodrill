// Cloudflare Worker（静的ファイルは dist/ を Workers Static Assets で配信する）
// ページの HTML と存在しないパスへのリクエストだけがここを通る（wrangler.toml の run_worker_first）。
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

// Worker が返す応答には _headers が効かないので、ここで付ける
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export default {
  async fetch(req, env, ctx) {
    const asset = await env.ASSETS.fetch(req);
    const res = new Response(asset.body, asset);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);

    const db = env.DB;
    if (!db) return res; // プレビューには D1 をつながないので記録しない

    const url = new URL(req.url);
    const status = res.status;
    const isPage = req.method === "GET" && (status === 200 || status === 304) && PAGES.has(url.pathname);
    const isNotFound = status === 404;
    if (!isPage && !isNotFound) return res;

    const ip = req.headers.get("CF-Connecting-IP") || "";
    const ua = req.headers.get("User-Agent") || "";
    const ref = req.headers.get("Referer") || "";
    const salt = env.LOG_SALT || "naruhodrill";
    const target = url.pathname + url.search;
    const t = nowJstIso();
    const h = crypto.randomUUID().replace(/-/g, "").slice(0, 20);

    ctx.waitUntil(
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
  },
};
