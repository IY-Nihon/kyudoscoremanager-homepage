/**
 * 出欠の動画（video_shukketsu）で読ませる予定表の絵を作る（12/7 本人「出欠も動画に。予定表の写真から」）。
 *
 * 撮影用の団体（検証環境 100010・app/scripts/seed-homepage-shots.mjs）の 2026 年 8 月の練習日と同じ日（火・木・土の 13 日）に
 * 「練習」を書いた、印刷した月の予定表の形。部の名前・人の名前は書かない。
 * 出す先：scripts/screenshots/yoteihyou-2026-08.png（ホームページには載せない。動画の中で選ぶ写真）
 *
 * 走らせ方（このホームページの folder で）：node scripts/screenshots/make-yoteihyou.mjs
 */
import { chromium } from "playwright";
import path from "node:path";
import url from "node:url";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 出 = path.join(ここ, "yoteihyou-2026-08.png");
const 年 = 2026;
const 月 = 8;
const 練習の曜日 = [2, 4, 6];
const 時間 = { 2: "16:30〜19:00", 4: "16:30〜19:00", 6: "9:00〜12:00" };
const 初日の曜日 = new Date(Date.UTC(年, 月 - 1, 1)).getUTCDay();
const 日数 = new Date(Date.UTC(年, 月, 0)).getUTCDate();

let マス = "";
for (let i = 0; i < 初日の曜日; i++) マス += `<td class="空"></td>`;
for (let 日 = 1; 日 <= 日数; 日++) {
  const 曜 = (初日の曜日 + 日 - 1) % 7;
  const 練習 = 練習の曜日.includes(曜);
  マス += `<td class="${曜 === 0 ? "日曜" : 曜 === 6 ? "土曜" : ""}"><b>${日}</b>${練習 ? `<span class="練">練習</span><small>${時間[曜]}</small>` : ""}</td>`;
  if (曜 === 6 && 日 < 日数) マス += "</tr><tr>";
}
const 残り = (7 - ((初日の曜日 + 日数) % 7)) % 7;
for (let i = 0; i < 残り; i++) マス += `<td class="空"></td>`;

const html = `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@500;700&display=block"></head>
<body style="margin:0;background:#fff">
<div id="紙">
  <h1>${年}年${月}月　練習予定</h1>
  <table><thead><tr>${["日", "月", "火", "水", "木", "金", "土"].map((d, i) => `<th class="${i === 0 ? "日曜" : i === 6 ? "土曜" : ""}">${d}</th>`).join("")}</tr></thead>
  <tbody><tr>${マス}</tr></tbody></table>
  <p class="注">※ 練習の時間は道場に集まる時間です。</p>
</div>
<style>
#紙{width:1000px;padding:56px 60px 48px;box-sizing:border-box;font-family:'Zen Kaku Gothic New',sans-serif;color:#1f2328;background:#fff}
h1{margin:0 0 28px;font-size:44px;font-weight:700;letter-spacing:.06em;text-align:center}
table{width:100%;border-collapse:collapse;table-layout:fixed}
th{font-size:22px;font-weight:700;padding:10px 0;border:2px solid #333;background:#f1f1ef}
td{height:118px;vertical-align:top;border:2px solid #333;padding:8px 10px;font-size:18px}
td b{display:block;font-size:26px;font-weight:700}
.日曜{color:#c0392b}.土曜{color:#1f5fae}
td.空{background:#fafafa}
.練{display:block;margin-top:8px;font-size:24px;font-weight:700;color:#1f2328}
small{display:block;font-size:15px;color:#444;margin-top:2px}
.注{margin:18px 0 0;font-size:18px;color:#444}
</style></body></html>`;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1000, height: 1400 }, deviceScaleFactor: 1.5 });
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
if (!(await p.evaluate(() => document.fonts.check("700 30px 'Zen Kaku Gothic New'", "練習")))) {
  console.error("停止：Zen Kaku Gothic New が読めませんでした");
  process.exit(1);
}
await p.locator("#紙").screenshot({ path: 出 });
await b.close();
console.log(`${path.relative(process.cwd(), 出)} を作りました（${年}年${月}月・練習 ${[...Array(日数)].filter((_, i) => 練習の曜日.includes((初日の曜日 + i) % 7)).length} 日）`);
