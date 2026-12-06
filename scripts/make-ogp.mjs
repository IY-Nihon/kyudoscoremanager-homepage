/**
 * SNS に貼ったときのサムネイル（OGP 画像）を作る（2026-12-06 作り直し：新しいホームページの見た目に合わせた）。
 *
 *   node scripts/make-ogp.mjs
 *
 * ■ 作り方
 * ブラウザ（Playwright）で HTML を組んで撮る。ページと同じ書体（しっぽり明朝・Noto Sans JP。Google Fonts から読む）と
 * 色（style.css の :root）をそのまま使えるため。前の作り方（sharp の SVG）では、パソコンに入っている書体でしか字を組めなかった。
 *
 * ■ なぜ .webp を使わないのか
 * WebP はブラウザでは軽くてよいが、**SNS のクローラーが読めないことがある**。
 * LINE のアプリ内ブラウザや古い Facebook / X のクローラーは展開できず、貼っても画像が出ない。
 * 同じ絵を 2 つ作る：assets/og-image.png（og:image・twitter:image が指す）と assets/ogp.jpg（構造化データのロゴ）。
 *
 * ■ 1200×630 にする理由
 * SNS が想定している寸法（およそ 1.91:1）。ここから外れると、相手の側で勝手に切られ、字が欠ける。
 *
 * ■ 書いてよいこと
 * 絵に書けるのは、ページの最初の画面に書いてあることだけ（見出し「弓道部の的中記録を、部員みんなのスマホで。」（12/6 本人が選んだ）と 3 つの約束）。
 * SNS に貼る絵は最初に目に入るので、ここでの言い過ぎはそのまま「話が違う」になる。
 *
 * ■ 作りの考え方
 * 左に字（何のアプリか → 見出し → 約束）、右に実物の記録表の画面をスマホの枠で。スマホは下へはみ出させる
 * （収めきると「置いただけ」に見える）。地はページと同じ生成りに、的の輪を薄く敷く。
 */
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const 幅 = 1200;
const 高さ = 630;
const データ = (道, 型) => `data:${型};base64,${fs.readFileSync(道).toString('base64')}`;
const 画面 = データ(path.join('assets', 'record_ui.png'), 'image/png');
const 印 = データ(path.join('assets', 'icon-192.png'), 'image/png');
// 的の輪（style.css の --mato-light と同じ絵）
const 的 = fs.readFileSync('style.css', 'utf8').match(/--mato-light:\s*(url\("[^"]+"\))/)[1];

const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700&family=Shippori+Mincho:wght@700&display=block" rel="stylesheet">
<style>
  :root { --canvas:#fbfaf7; --navy:#1c2c45; --ink:#1b283d; --ink2:#435064; --kin:#9c8150; --kin-ink:#70582c; --line:#e9e5dc; }
  * { box-sizing: border-box; margin: 0; }
  html, body { width:${幅}px; height:${高さ}px; overflow:hidden; background:var(--canvas); font-family:'Noto Sans JP', sans-serif; }
  .的 { position:absolute; width:820px; height:820px; right:-230px; top:-95px; background:${的} center / contain no-repeat; opacity:0.2; }
  .線 { position:absolute; left:0; top:0; width:100%; height:4px; background:linear-gradient(90deg, var(--kin), rgba(156,129,80,0) 70%); }
  .左 { position:absolute; left:78px; top:66px; width:660px; }
  .名 { display:flex; align-items:center; gap:14px; font-size:27px; font-weight:700; color:var(--navy); letter-spacing:0.04em; }
  .名 img { width:46px; height:46px; border-radius:11px; }
  .名 small { font-size:19px; font-weight:700; color:var(--kin-ink); letter-spacing:0.1em; margin-left:6px; }
  h1 { margin-top:34px; font-family:'Shippori Mincho', serif; font-weight:700; font-size:56px; line-height:1.45; white-space:nowrap; color:var(--ink); letter-spacing:0.02em; }
  .約束 { position:absolute; left:78px; bottom:58px; display:flex; gap:32px; }
  .約束 b { display:block; font-family:'Shippori Mincho', serif; font-size:31px; font-weight:700; color:var(--kin); letter-spacing:0.02em; }
  .約束 span { display:block; margin-top:4px; font-size:17px; font-weight:500; color:var(--ink2); }
  .約束 div + div { padding-left:32px; border-left:1px solid var(--line); }
  .電話 { position:absolute; right:92px; top:86px; width:292px; padding:10px; background:#fff; border-radius:44px;
          box-shadow:0 34px 60px -30px rgba(28,44,69,0.5), 0 0 0 1px rgba(28,44,69,0.07); }
  .電話 img { display:block; width:100%; border-radius:35px; }
</style></head><body>
  <div class="的"></div><div class="線"></div>
  <div class="左">
    <p class="名"><img src="${印}" alt="">弓道部的中ノート<small>弓道部の記録アプリ</small></p>
    <h1>弓道部の的中記録を、<br>部員みんなのスマホで。</h1>
  </div>
  <div class="約束">
    <div><b>0円</b><span>ずっと無料・課金なし</span></div>
    <div><b>ブラウザで</b><span>iPhone・Android・パソコン</span></div>
    <div><b>圏外でも</b><span>付けた記録は消えない</span></div>
  </div>
  <div class="電話"><img src="${画面}" alt=""></div>
</body></html>`;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 幅, height: 高さ }, deviceScaleFactor: 1 });
await p.setContent(html, { waitUntil: 'networkidle' });
const 字がそろった = await p.evaluate(async () => {
  await document.fonts.ready;
  return document.fonts.check('700 56px "Shippori Mincho"', '弓道部の的中記録') && document.fonts.check('700 27px "Noto Sans JP"', '弓道部的中ノート');
});
if (!字がそろった) {
  console.error('停止：書体（しっぽり明朝・Noto Sans JP）が読めていません。ネットにつながっているか確かめてください');
  process.exit(1);
}
const 絵 = await p.screenshot({ type: 'png' });
await b.close();

const 出 = await sharp(絵).jpeg({ quality: 88, progressive: true, chromaSubsampling: '4:4:4' }).toBuffer();
fs.writeFileSync(path.join('assets', 'ogp.jpg'), 出);
await sharp(絵).png({ palette: true, colors: 256, compressionLevel: 9 }).toFile(path.join('assets', 'og-image.png'));
const 大きさ = (名) => (fs.statSync(path.join('assets', 名)).size / 1024).toFixed(0) + 'KB';
console.log(`assets/og-image.png（${大きさ('og-image.png')}）と assets/ogp.jpg（${大きさ('ogp.jpg')}）を作りました（${幅}×${高さ}）`);
for (const 名 of ['og-image.png', 'ogp.jpg'])
  if (fs.statSync(path.join('assets', 名)).size > 300 * 1024) console.log(`※ ${名} が 300KB を超えています。読まれないことがあります`);
