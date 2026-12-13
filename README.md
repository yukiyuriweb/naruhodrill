# なるほドリル

考えて、なるほど。小学3年生向けの、考える力を育てる算数・国語の問題集です。

- サイト: https://naruhodrill.yukiyuriweb.com/
- 運営: YUKiYURi WEB

ログインはなく、解いた記録は使う人のブラウザ（IndexedDB）にだけ保存します。サーバーにも外部のサービスにもデータを送りません。

## 問題のまちがいを見つけたら

[Issue](https://github.com/yukiyuriweb/naruhodrill/issues) で教えてください。

## 構成

- `site/` … 静的サイト（HTML・CSS・JS）と問題データ（`site/data/<教科>/NNN.json`）
- `src/index.js` … Cloudflare Worker（外部送信・Cookie なしでアクセスログを D1 に記録。静的ファイルは `dist/` を Workers Static Assets で配信）
- `wrangler.toml` / `schema.sql` … Cloudflare Workers・D1（`naruhodrill-logs`）の設定とスキーマ
- `site/tools/build.py` … 問題の検算・形式チェックと、公開する問題だけを `dist/` に書き出す処理
- `site/tools/accesslog.py` … Cloudflare D1 からアクセスログを取得して `logs/access/` に集計保存
- `site/tools/test_accesslog.py` … `accesslog.py` のテスト（`uv run site/tools/test_accesslog.py`）
- `site/_headers` … 静的ファイルのレスポンスヘッダー
- `package.json` … 使う wrangler のバージョンを固定する

```sh
npm ci                                # 最初に一度だけ（wrangler を入れる）
uv run site/tools/build.py            # 検算と index.json の作成（下書きも含む）
task serve                            # ローカルで確認（http://localhost:8002/）。review.html・access.html もこれで動く
```

公開は Cloudflare Workers Builds（GitHub 連携）が行う。`main` に push すると本番に、ほかのブランチはプレビューに公開される。プレビューには D1 をつながないので、アクセスログは記録されない。検算と `dist/` の作成は `wrangler.toml` の `[build]` で wrangler が行うので、Workers Builds のビルドコマンドは空でよい（デプロイコマンドは既定の `npx wrangler deploy`、プレビューは `npx wrangler preview`）。

問題の `status` が `published` のものだけが公開されます。

論理・空間の問題をまとめて追加するとき、問題数の指定がなければ各5問を作ります。
