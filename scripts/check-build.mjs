/**
 * 配る直前に、ビルドした dist/ を実際のブラウザで開いて確かめる。
 *
 *   npm run check          （dist/ を作ってから走らせる）
 *
 * ■ なぜこの検査が要るか
 *
 * 2026-09-05、公開中のサイトで写真10枚（分析・履歴・設定・AIなど）が
 * 空白のままになっていた。原因は2つ重なっていた。
 *
 *   1. vite.config.js の input に script.js を入口として書いていた。
 *      各 HTML は <script type="module" src="/script.js"> で読んでおり、
 *      vite が自動で束ねる。そこへ入口として足すと HTML と結び付かない
 *      孤立した束ができ、配信物の HTML から script.js が丸ごと落ちた。
 *   2. script.js が全体を DOMContentLoaded で包んでいた。module は defer と
 *      同じ扱いで、その行事が済んだあとに走ることがある。すると中身が
 *      一度も動かない。
 *
 * どちらも「ソースを読むだけ」では分からない。ビルドして、実際に開いて、
 * 写真が出るかを見るまで気づけなかった。だからここで見る。
 *
 * ■ 何を見るか
 *   1. 配信物の HTML から JS がちゃんと読み込まれ、実際に動いているか
 *   2. 遅延読み込みの写真が、端まで送ったときに全部出るか
 *   3. 取得に失敗した通信（404 など）が無いか
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { execFileSync } from 'node:child_process';
import { ページたち, 住所 } from './pages.mjs';

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 配信物 = path.join(ここ, '..', 'dist');
const 港 = 4199;

if (!fs.existsSync(path.join(配信物, 'index.html'))) {
  console.error('停止：dist/index.html がありません。先に npm run build を実行してください');
  process.exit(1);
}

const 型 = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

const 台 = http.createServer((req, res) => {
  const 道 = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(配信物, 道 === '/' ? 'index.html' : 道.replace(/^\//, ''));
  // 拡張子が無ければ .html を足して探す（Netlify の きれいな住所 と同じ）
  if (!fs.existsSync(f) && !path.extname(f)) f += '.html';
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': 型[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => 台.listen(港, '127.0.0.1', r));

let 誤り = 0;

// 倉庫に入っていない物が、配る物に混ざっていないか（2026-12-06）。
// assets/ は vite の publicDir で、中身が丸ごと dist に写される。gitignore した assets/未整理/ の画面写真 34 枚
// （本番の団体 ID・部員の実名・個人 ID が写っていた）が、9/18 からずっと dist に入り、公開中のサイトで開けた。
// 配るのは倉庫にある物だけ。公開してよい物は commit し、そうでない物は assets/ の外へ移す。
// dist の物を 1 つずつ、倉庫の assets/ にあるか（vite が作るページの HTML と束ねた assets/ は除く）で見る
{
  const 根 = path.join(ここ, '..');
  let 倉庫の物 = null;
  try {
    倉庫の物 = new Set(
      execFileSync('git', ['ls-files', '-z', '--', 'assets'], { cwd: 根, encoding: 'utf8' })
        .split('\0')
        .filter(Boolean)
        .map((f) => f.replace(/^assets\//, ''))
    );
  } catch {
    console.log('（git が使えないので、倉庫に無い物の見張りは飛ばした）');
  }
  if (倉庫の物) {
    const 混ざった = fs
      .readdirSync(配信物, { recursive: true })
      .map((f) => String(f).split(path.sep).join('/'))
      .filter((f) => fs.statSync(path.join(配信物, f)).isFile())
      .filter((f) => !f.startsWith('assets/') && !ページたち.includes(f))
      .filter((f) => !倉庫の物.has(f));
    if (混ざった.length) {
      console.error(`✗ 倉庫に入っていない物が dist に入っている（${混ざった.length} 件）：${混ざった.slice(0, 6).join(', ')}`);
      console.error('   assets/ の中身はそのまま公開される。公開してよい物は commit し、そうでない物は assets/ の外へ移す');
      誤り++;
    } else {
      console.log('■ dist の物は、みな倉庫にある物');
    }
  }
}

// CHROMIUM_PATH を置くと、その Chromium で開く（playwright の版と入っているブラウザが合わない手元のため）
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

for (const [名, 幅, 高] of [
  ['パソコン', 1280, 800],
  ['スマホ', 390, 844],
]) {
  const c = await b.newContext({ viewport: { width: 幅, height: 高 }, locale: 'ja-JP' });
  const p = await c.newPage();
  const 取得失敗 = [];
  const 台本の誤り = [];
  p.on('response', (r) => {
    if (r.status() >= 400) 取得失敗.push(r.status() + ' ' + r.url().replace('http://127.0.0.1:' + 港, ''));
  });
  p.on('pageerror', (e) => 台本の誤り.push(String(e).split('\n')[0]));

  await p.goto('http://127.0.0.1:' + 港 + '/', { waitUntil: 'load' });
  await p.waitForTimeout(1200);

  // 端まで、ゆっくり送る。速く送ると遅延読み込みが追いつかない
  const 高さ = await p.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < 高さ; y += 300) {
    await p.evaluate((n) => window.scrollTo(0, n), y);
    await p.waitForTimeout(220);
  }
  // まだ読めていない写真があれば、その場所まで送って待つ。
  // 遅延読み込みは「視野に入って初めて」読むので、上へ戻したまま数えると
  // 下のほうにある写真（QRなど）を「出ない」と誤って数えてしまう
  for (let 回 = 0; 回 < 3; 回++) {
    const 残り = await p.evaluate(() =>
      [...document.querySelectorAll('img')].findIndex(
        (i) => !(i.naturalWidth > 0) && i.getBoundingClientRect().height > 0
      )
    );
    if (残り < 0) break;
    await p.evaluate((n) => {
      const el = [...document.querySelectorAll('img')][n];
      el?.scrollIntoView({ block: 'center' });
    }, 残り);
    await p.waitForTimeout(1500);
  }

  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(2000);

  const r = await p.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')];
    return {
      画像数: imgs.length,
      // 画面に出ている（幅か高さを持つ）のに読めていないものだけを数える。
      // スマホ幅では QR のように display:none で隠すものがある
      壊れ: imgs
        .filter((i) => !(i.naturalWidth > 0) && i.getBoundingClientRect().height > 0)
        .map((i) => (i.getAttribute('src') || '').split('/').pop()),
      動画: [...document.querySelectorAll('video')].map((v) => ({
        src: v.querySelector('source')?.getAttribute('src') || '',
        poster: v.getAttribute('poster') || '',
      })),
      演出が動いた: document.querySelectorAll('.fade-up.visible').length,
      演出の総数: document.querySelectorAll('.fade-up').length,
      ローディングが消えた:
        document.getElementById('loading-screen')?.classList.contains('loaded') ?? null,
    };
  });

  console.log(`■ ${名}（${幅}x${高}）`);
  console.log(`   写真 ${r.画像数} 枚 / 出なかった ${r.壊れ.length} 枚`);
  console.log(`   スクロールの演出 ${r.演出が動いた}/${r.演出の総数}`);
  // 動画と止まっているときの絵が届くか（Playwright の Chromium は H.264 を流せないので、流れるかは見ない）
  const 動画の誤り = [];
  for (const { src, poster } of r.動画) {
    for (const 道 of [src, poster]) {
      const 返事 = 道 ? await fetch('http://127.0.0.1:' + 港 + 道).catch(() => null) : null;
      if (!返事 || 返事.status !== 200) 動画の誤り.push(道 || '（住所なし）');
    }
  }
  if (r.動画.length) console.log(`   動画 ${r.動画.length} 本 / 届かない ${動画の誤り.length}`);
  if (動画の誤り.length) {
    console.error(`   ✗ 届かない動画・絵: ${動画の誤り.join(', ')}`);
    誤り++;
  }

  if (r.壊れ.length) {
    console.error(`   ✗ 画面に出ているのに読めない写真: ${r.壊れ.join(', ')}`);
    誤り++;
  }
  // JS が動いていれば、演出が1つは動き、ローディングも消える。
  // ここが 0 のときは、配信物から台本が落ちている疑いが濃い
  if (r.演出の総数 > 0 && r.演出が動いた === 0) {
    console.error('   ✗ スクロールの演出が1つも動いていない（JS が読み込まれていない疑い）');
    誤り++;
  }
  if (r.ローディングが消えた === false) {
    console.error('   ✗ ローディング画面が消えていない（JS が動いていない疑い）');
    誤り++;
  }
  if (取得失敗.length) {
    console.error(`   ✗ 取得に失敗: ${取得失敗.slice(0, 8).join(' / ')}`);
    誤り++;
  }
  if (台本の誤り.length) {
    console.error(`   ✗ 台本の誤り: ${台本の誤り.slice(0, 3).join(' / ')}`);
    誤り++;
  }
  await c.close();
}

// ほかのページ（法務・404）も、拡張子なしの住所で開けるか（Cloudflare Pages と同じ。scripts/pages.mjs）
const p2 = await (await b.newContext()).newPage();
for (const 道 of ページたち.filter((p) => p !== 'index.html').map(住所)) {
  const res = await p2.goto('http://127.0.0.1:' + 港 + 道, { waitUntil: 'domcontentloaded' });
  if (!res || res.status() >= 400) {
    console.error(`✗ ${道} が開けません（${res ? res.status() : '応答なし'}）`);
    誤り++;
  }
}
// Service Worker が入り、事前の控えの一覧を全部控えられるか（2026-11-04。前は一覧の /style.css・/script.js が
// 本番で 404 になり、一度も入らなかった。一覧は scripts/after-build.mjs が作る）
{
  const 字 = fs.readFileSync(path.join(配信物, 'sw.js'), 'utf8');
  const 合う = 字.match(/const PRECACHE_URLS = (\[[^\]]*\]);/);
  const 名の合う = 字.match(/const CACHE_NAME = '([^']*)';/);
  const 一覧 = 合う ? JSON.parse(合う[1]) : [];
  if (!合う || !名の合う || 名の合う[1] === 'kyudo-hp-dev' || !一覧.length) {
    console.error('✗ dist/sw.js の控えの一覧が作られていない（scripts/after-build.mjs が走っていない）');
    誤り++;
  } else {
    for (const 道 of 一覧) {
      const 返り = await fetch('http://127.0.0.1:' + 港 + 道);
      if (!返り.ok) {
        console.error(`✗ 事前に控える ${道} が無い（${返り.status}）`);
        誤り++;
      }
    }
    const c3 = await b.newContext();
    const p3 = await c3.newPage();
    await p3.goto('http://127.0.0.1:' + 港 + '/', { waitUntil: 'load' });
    const 控えた = await p3.evaluate(async (名) => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const 控え = await caches.open(名);
      return (await 控え.keys()).length;
    }, 名の合う[1]);
    console.log(`■ Service Worker：控え ${名の合う[1]} に ${控えた}/${一覧.length} 件`);
    if (控えた !== 一覧.length) {
      console.error('   ✗ 事前の控えが一覧どおりに入っていない');
      誤り++;
    }
    await c3.close();
  }
}

await b.close();
台.close();

console.log('');
if (誤り === 0) {
  console.log('配ってよい状態です。');
  process.exit(0);
}
console.error(`直すところが ${誤り} 件あります。`);
process.exit(1);
