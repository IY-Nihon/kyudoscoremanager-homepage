# 弓道部的中ノート ホームページ

紹介ページ（https://kyudo-note.pages.dev）。HTML・CSS・JS をそのまま書き、vite で組み立てる。

| 場所 | 中身 |
|---|---|
| `index.html`・`guide.html` | 紹介・使い方ガイド |
| `privacy.html`・`terms.html` | 方針と規約。**手で直さない**。アプリの `docs/legal/` を直して `node md-to-html.mjs`（sitemap の日付も合う） |
| `delete-account.html`・`404.html` | アカウントの消し方・ページが無いとき |
| `style.css`・`script.js` | 見た目・動き |
| `assets/` | そのまま配る物（画像・動画・`sw.js`・`_headers`・`sitemap.xml`）。丸ごと公開されるので、使わない物を置かない |
| `scripts/pages.mjs` | ページの一覧。ページを足すときは、ここと `assets/sitemap.xml` に足す |
| `scripts/screenshots/` | 画面写真・動画を撮る道具（検証環境の撮影用の団体に入る。使い方は各ファイルの頭） |

## 使い方

Node 24。

```
npm ci
npm run dev      # 手元で見る
npm test         # リンク・画像・住所の検査
npm run build    # 組み立て（下の 4 段）
```

`npm run build` は、①画像を webp・avif に（変わった画像だけ。`scripts/optimized-moto.json` も一緒にコミットする）②vite で組み立て ③画像の住所に中身の印を付け、`sw.js` の控えの一覧を書く ④できた物をブラウザで開いて確かめる。

## 公開

push では公開されない。`npm run build` のあと、手で出す：

```
npx wrangler pages deploy dist --project-name kyudo-note --branch main
```

- 住所に `.html` は付かない（Cloudflare Pages が `/privacy.html` を `/privacy` へ送る）
- 戻すときは、Cloudflare の Pages の画面で前の配信を「Rollback」する
