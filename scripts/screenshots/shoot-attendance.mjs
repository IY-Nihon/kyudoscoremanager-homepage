/**
 * 出欠の 2 枚（attendance_ui・attendance_calendar_ui）を撮る。
 *
 * 出席率の分母は雲の「公式練習日」なので、shoot.mjs のように通信なしで見本を入れると 0/0 になる。
 * こちらは検証環境の撮影用の団体（100010。部員はほかの写真と同じ見本の名前）にログインして撮る。
 *
 * 下ごしらえ:
 *   1. アプリ側で団体の中身をそろえる（流すたびに同じ中身に戻る）
 *        cd ../app && node scripts/seed-homepage-shots.mjs
 *   2. アプリ側で検証環境向けに書き出して、8091 番で配る（shoot.mjs と同じ）
 *        npm run build:stg
 *        npx http-server dist -p 8091 -s -c-1 --proxy "http://127.0.0.1:8091?"
 *
 * 走らせ方（このホームページの folder で）:
 *   node scripts/screenshots/shoot-attendance.mjs
 *   撮ったものは assets/ に直接入る。そのあと npm run build。
 *
 * ログインの部分（パスワードの読み方も）は stg-login.mjs（shoot-videos.mjs と共通）
 */
import { chromium } from "playwright";
import path from "node:path";
import url from "node:url";
import { 器を作る, 団体で入る } from "./stg-login.mjs";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 出し先 = process.env.SHOT_OUT || path.join(ここ, "..", "..", "assets");
// 練習日と記録を置いた月（app/scripts/seed-homepage-shots.mjs）
const 写す月 = "2026年 8月";

/** 見出しの月が 写す月 になるまで、前の月へ送る */
async function 月を合わせる(p) {
  for (let 回 = 0; 回 < 24; 回++) {
    if (await p.getByText(写す月, { exact: true }).count()) return;
    await p.getByLabel("前の月へ").first().click();
    await p.waitForTimeout(400);
  }
  throw new Error(写す月 + " まで戻れませんでした");
}

const b = await chromium.launch();
const c = await 器を作る(b);
const p = await c.newPage();
// 団体でログインして、起動の全件の読み込み（名簿・記録）が終わるまで待つ
await 団体で入る(p);

await p.getByText("出欠", { exact: true }).first().click();
await p.waitForTimeout(1500);
await 月を合わせる(p);
await p
  .getByText(/^\d+\.\d%$/)
  .first()
  .waitFor({ timeout: 30_000 });
await p.waitForTimeout(1500);
await p.screenshot({ path: path.join(出し先, "attendance_ui.png") });
console.log("  ✓ attendance_ui");

await p.getByText("練習日設定", { exact: true }).click();
await p.waitForTimeout(1500);
await 月を合わせる(p);
await p.getByText(/月の練習日数/).waitFor({ timeout: 15_000 });
await p.waitForTimeout(1500);
await p.screenshot({ path: path.join(出し先, "attendance_calendar_ui.png") });
console.log("  ✓ attendance_calendar_ui");

await b.close();
