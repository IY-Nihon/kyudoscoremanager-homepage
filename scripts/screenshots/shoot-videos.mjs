/**
 * ホームページの「できること」に載せる短い動画の絵を撮る（2026-12-06 本人：見本のデータで撮り直す）。
 *
 * 検証環境の撮影用の団体（100010。部員は見本の名前・app/scripts/seed-homepage-shots.mjs）にログインして撮る。
 * 端末の控えに見本を入れるだけの撮り方（shoot.mjs）は、今のアプリでは雲に無い団体として入り口に戻されるので使えない。
 *
 * 下ごしらえは shoot-attendance.mjs と同じ（検証環境向けの束を 8091 番で配る）。
 *
 * 走らせ方（このホームページの folder で）:
 *   node scripts/screenshots/shoot-videos.mjs [video_kiroku video_bunseki ...]   … 絵を .video-raw/<名>/ に撮る
 *   node scripts/screenshots/make-videos.mjs [名 ...]                            … 絵を assets/video/<名>.mp4 にまとめる
 *
 * 絵は写真の連写で撮る（録画の機能は CSS の大きさでしか撮れず、字がにじむ。アプリの「使い方を見る」と同じ撮り方）。
 * 記録は保存しない（保存・リセットのような雲へ書く操作はしない）。
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { 器を作る, 団体で入る, 控えを読む } from "./stg-login.mjs";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 絵の置き場 = process.env.VIDEO_RAW || path.join(ここ, ".video-raw");

/** 押したところに指の丸を出す（紺の輪。ホームページの色に合わせた） */
async function 指の丸(p, x, y) {
  await p.evaluate(
    ([x, y]) => {
      const 丸 = document.createElement("div");
      丸.style.cssText = `position:fixed;left:${x - 21}px;top:${y - 21}px;width:42px;height:42px;border-radius:21px;background:rgba(28,44,69,.14);border:2px solid rgba(28,44,69,.72);z-index:2147483647;pointer-events:none;transition:transform .22s, opacity .35s;transform:scale(1.25)`;
      document.body.appendChild(丸);
      requestAnimationFrame(() => (丸.style.transform = "scale(1)"));
      setTimeout(() => (丸.style.opacity = "0"), 420);
      setTimeout(() => 丸.remove(), 900);
    },
    [x, y],
  );
}

/** その物の真ん中を、指の丸を出してから押す */
async function 指で押す(p, 物, 後 = 400) {
  await 物.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  const 箱 = await 物.boundingBox();
  if (!箱) throw new Error("押す物が見えない");
  const x = 箱.x + 箱.width / 2;
  const y = 箱.y + 箱.height / 2;
  await 指の丸(p, x, y);
  await p.waitForTimeout(140);
  await p.mouse.click(x, y);
  await p.waitForTimeout(後);
}

/** 画面の (x, y) の下の巻物を、なめらかに送る */
async function なめらかに送る(p, 量, { 時間 = 900, x = 195, y = 422 } = {}) {
  await p.evaluate(
    ([量, 時間, x, y]) =>
      new Promise((済) => {
        let el = document.elementFromPoint(x, y);
        while (el && !(el.scrollHeight > el.clientHeight + 20)) el = el.parentElement;
        if (!el) return 済(false);
        const 始め = el.scrollTop;
        const 時0 = performance.now();
        const 進む = (今) => {
          const t = Math.min(1, (今 - 時0) / 時間);
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          el.scrollTop = 始め + 量 * e;
          if (t < 1) requestAnimationFrame(進む);
          else 済(true);
        };
        requestAnimationFrame(進む);
      }),
    [量, 時間, x, y],
  );
  await p.waitForTimeout(250);
}

/** 見せる() の間、絵を連写して .video-raw/<名>/ に置く（ファイル名に撮った時刻。まとめるときの 1 枚の長さになる） */
async function 連写して撮る(p, 名, 見せる) {
  const 絵 = [];
  let 撮る中 = true;
  const 連写 = (async () => {
    while (撮る中) {
      const 時 = Date.now() / 1000;
      const 中身 = await p.screenshot({ type: "jpeg", quality: 90 }).catch(() => null);
      if (中身) 絵.push({ 時, 中身 });
    }
  })();
  try {
    await p.waitForTimeout(900);
    await 見せる();
    await p.waitForTimeout(1600);
  } finally {
    撮る中 = false;
    await 連写;
  }
  const 置き場 = path.join(絵の置き場, 名);
  fs.rmSync(置き場, { recursive: true, force: true });
  fs.mkdirSync(置き場, { recursive: true });
  絵.forEach((一枚, 番) =>
    fs.writeFileSync(path.join(置き場, `${String(番).padStart(4, "0")}_${一枚.時.toFixed(3)}.jpg`), 一枚.中身),
  );
  console.log(`  ✓ ${名}（絵 ${絵.length} 枚・${(絵.at(-1).時 - 絵[0].時).toFixed(1)} 秒）`);
}

// 記録表に並べる 5 人（右の大前から）と、1〜4 本目の ○×。○ は 1 回、× は 2 回押す
const 立ち = [
  ["山田太郎", "○×○○"],
  ["高橋蒼", "×○○×"],
  ["田中湊", "○○×○"],
  ["斎藤誠", "××○×"],
  ["渡辺樹", "○×××"],
];

/**
 * 記録表に 5 人を並べた控えにして読み込み直す（印は空。押して付けるところを撮るため）。
 * 動いているアプリの控えを書き換えても上書きされるので、次に読み込むときの頭で差し替える
 */
async function 記録表を用意する(c, p) {
  const s = await 控えを読む(p);
  const 名簿 = s.members || [];
  const archers = 立ち.map(([名], k) => {
    const 人 = 名簿.find((m) => m.name === 名);
    if (!人) throw new Error("名簿に居ない: " + 名);
    return {
      id: "hp-now-" + k,
      memberId: 人.id,
      name: 名,
      marks: Array(8).fill(""),
      arrowLocations: Array(8).fill(""),
      lockedBlocks: {},
      substitutions: {},
      substitutionIds: {},
      bowWeight: null,
      lastModified: Date.now(),
    };
  });
  await p.evaluate(() => globalThis.__弓道の控えを書く?.());
  await c.addInitScript((archers) => {
    if (sessionStorage.getItem("撮影の記録表")) return;
    sessionStorage.setItem("撮影の記録表", "1");
    const j = JSON.parse(localStorage.getItem("archery-score-storage") || "{}");
    if (!j.state) return;
    j.state.archers = archers;
    j.state.shotsPerRound = 8;
    j.state.enableArrowLocation = false;
    j.state.自動ロックする = false;
    localStorage.setItem("archery-score-storage", JSON.stringify(j));
  }, archers);
  await p.reload();
  await p.getByTestId("ます-hp-now-0-0").first().waitFor({ state: "visible", timeout: 60_000 });
  await p.waitForTimeout(2500);
}

const 動画 = {};

// 記録：空の記録表に、1 本目から 4 本目まで、立ち順（右の大前から）に付けていく
動画.video_kiroku = async (c, p) => {
  await 記録表を用意する(c, p);
  await 連写して撮る(p, "video_kiroku", async () => {
    for (let 射 = 0; 射 < 4; 射++) {
      for (const [k, [, 印]] of 立ち.entries()) {
        const マス = p.getByTestId(`ます-hp-now-${k}-${射}`).first();
        const 回 = 印[射] === "○" ? 1 : 2;
        for (let 何 = 0; 何 < 回; 何++) await 指で押す(p, マス, 何 + 1 < 回 ? 130 : 200);
      }
    }
  });
};

// 分析：学年で絞る → 的中率の順位 → 一人を開いて、推移を日ごとに → 下へ送って矢所と立ち順別
動画.video_bunseki = async (c, p) => {
  await p.getByText("分析", { exact: true }).first().click();
  await p.waitForTimeout(2500);
  await 連写して撮る(p, "video_bunseki", async () => {
    await 指で押す(p, p.getByText("2年", { exact: true }).first(), 900);
    await なめらかに送る(p, 330, { 時間: 800 });
    await p.waitForTimeout(500);
    await 指で押す(p, p.getByText("高橋蒼", { exact: true }).first(), 1500);
    await 指で押す(p, p.getByText("日", { exact: true }).locator("visible=true").first(), 1300);
    await なめらかに送る(p, 560, { 時間: 1400 });
  });
};

const 頼まれ = process.argv.slice(2);
const b = await chromium.launch();
for (const [名, 撮る] of Object.entries(動画)) {
  if (頼まれ.length && !頼まれ.includes(名)) continue;
  const c = await 器を作る(b);
  const p = await c.newPage();
  try {
    await 団体で入る(p);
    await 撮る(c, p);
  } catch (e) {
    console.log("  × " + 名 + " : " + String(e).split("\n")[0].slice(0, 200));
    await p.screenshot({ path: path.join(絵の置き場, 名 + "-しくじり.png") }).catch(() => {});
  }
  await c.close();
}
await b.close();
