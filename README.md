# なるほドリル

考えて、なるほど。小学3年生向けの、考える力を育てる算数・国語の問題集です。

- サイト: https://naruhodrill.yukiyuriweb.com/
- 運営: YUKiYURi WEB

ログインはなく、解いた記録は使う人のブラウザ（IndexedDB）にだけ保存します。サーバーにも外部のサービスにもデータを送りません。

## 問題のまちがいを見つけたら

[Issue](https://github.com/yukiyuriweb/naruhodrill/issues) で教えてください。

## 構成

- `site/` … 静的サイト（HTML・CSS・JS）と問題データ（`site/data/<教科>/NNN.json`）
- `functions/_middleware.js` … Cloudflare Pages Functions（外部送信・Cookie なしでアクセスログを D1 に記録）
- `wrangler.toml` / `schema.sql` … Cloudflare Pages・D1（`naruhodrill-logs`）の設定とスキーマ
- `site/tools/build.py` … 問題の検算・形式チェックと、公開する問題だけを `dist/` に書き出す処理
- `site/tools/accesslog.py` … Cloudflare D1 からアクセスログを取得して `logs/access/` に集計保存
- `.githooks/pre-push` … `main` を push すると、検算して Cloudflare Pages に公開する
- `site/tools/merge.sh` … PR を squash でマージして、そのまま Cloudflare Pages に公開する（`sh site/tools/merge.sh <PR番号>`）

```sh
git config core.hooksPath .githooks   # 最初に一度だけ
uv run site/tools/build.py            # 検算と index.json の作成（下書きも含む）
uv run site/tools/serve.py            # ローカルで確認（http://localhost:8002/）。review.html・access.html もこれで動く
task deploy                           # Cloudflare Pages へ手動デプロイ
```

問題の `status` が `published` のものだけが公開されます。

論理・空間の問題をまとめて追加するとき、問題数の指定がなければ各5問を作ります。
