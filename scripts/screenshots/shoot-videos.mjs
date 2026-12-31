/**
 * ホームページの「できること」に載せる短い動画の絵を撮る（2026-12-06 本人：見本のデータで撮り直す）。
 *
 * 検証環境の撮影用の団体（100010。部員は見本の名前・app/scripts/seed-homepage-shots.mjs）にログインして撮る。
 * 端末の控えに見本を入れるだけの撮り方（shoot.mjs。2027-01-01 に外した）は、今のアプリでは雲に無い団体として入り口に戻されるので使えない。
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

/**
 * 見せる() の間、絵を連写して .video-raw/<名>/ に置く（ファイル名に撮った時刻。まとめるときの 1 枚の長さになる）。
 * 見せる(詰める) で、待ちの間（読み取り・AI の考え中）を { から, まで, 長さ }（秒・Date.now()/1000）で足すと、
 * make-videos.mjs がその間を「長さ」秒に縮める（tsumeru.json）
 */
async function 連写して撮る(p, 名, 見せる) {
  const 絵 = [];
  const 詰める = [];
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
    await 見せる(詰める);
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
  if (詰める.length) fs.writeFileSync(path.join(置き場, "tsumeru.json"), JSON.stringify(詰める));
  const 詰めた = 詰める.reduce((s, x) => s + Math.max(0, x.まで - x.から - x.長さ), 0);
  console.log(`  ✓ ${名}（絵 ${絵.length} 枚・${(絵.at(-1).時 - 絵[0].時).toFixed(1)} 秒・待ちを ${詰めた.toFixed(1)} 秒詰める）`);
}

/** 中継（AI）への OPTIONS に返す許し */
const 許す = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, PUT, OPTIONS",
  "access-control-allow-headers": "*",
};

/** 改善のための保存（中継の /hozon。写真と読んだ結果・AI のやり取り）は、撮影では送らずに手元で「受けた」と返す */
async function 保存を止める(c) {
  await c.route(/workers\.dev\/hozon/, (r) =>
    r.request().method() === "OPTIONS"
      ? r.fulfill({ status: 204, headers: 許す })
      : r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }),
  );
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
  const 人たち = 立ち.map(([名], k) => {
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
  // 紙と同じ形に、チーム名の区切りと計・総計も置く（12/7 本人「計などを書いて」。並びは右から）
  const 共通 = { marks: Array(8).fill(""), arrowLocations: Array(8).fill(""), lockedBlocks: {}, gender: "未設定", grade: 0, isGuest: false, lastModified: Date.now() };
  const archers = [
    { ...共通, id: "sep-a", name: "Aチーム", teamName: "Aチーム", marks: [], isSeparator: true, isTotalCalculator: false },
    ...人たち,
    { ...共通, id: "total-a", name: "計", isTotalCalculator: true, またぐ合計: false, isSeparator: false },
    { ...共通, id: "total-all", name: "総計", isTotalCalculator: true, またぐ合計: true, isSeparator: false },
  ];
  await p.evaluate(() => globalThis.__弓道の控えを書く?.());
  await c.addInitScript((archers) => {
    if (sessionStorage.getItem("撮影の記録表")) return;
    sessionStorage.setItem("撮影の記録表", "1");
    const j = JSON.parse(localStorage.getItem("archery-score-storage") || "{}");
    if (!j.state) return;
    j.state.archers = archers;
    j.state.shotsPerRound = 8;
    // 75%：区切り・5 人・計・総計が一度に入る（いちばん上の写しと同じ）
    j.state.viewScale = 0.75;
    j.state.表示の大きさを決めた = true;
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

// 写真から読み取り：画像 → 紙の記録 → 板が2つ → 写真を選ぶ → 解析 → 確認 → 記録表に反映する。
// 写真は app の docs/ocr-samples の板（名前の欄を塗った公開の見本。ホームページの board_photo の元）。
// ○×は端末が本当に読む（この写真は 320 射のうち 318 が記録と合う・app の e2e/ocrTanmatsu.spec.mjs）。
// 名前の読み取り（Gemini）だけは、撮影の団体の見本の名前を返す（写真の名前は塗ってあって読めない）。中継には何も送らない
// 12/7 から、元の写真を描き直した板（make-ban-2mai.mjs。並び・印・数字は元と同じ。端末の読み取りで 320/320）
const 板の写真 = path.join(ここ, "ban-2mai.jpg");
動画.video_shashin = async (c, p) => {
  const 名 = ((await 控えを読む(p)).members || []).map((m) => m.name).slice(0, 16);
  if (名.length < 16) throw new Error("名簿が 16 人に足りない");
  const 返事 = {
    teams: [0, 1].map((i) => ({
      name: "",
      cellStyle: "2射",
      tachiPeople: 4,
      rows: 名.slice(i * 8, i * 8 + 8).map((n) => ({ name: n, roster: n, cells: Array(10).fill("") })),
    })),
  };
  await 保存を止める(c);
  await c.route(/workers\.dev\/v1beta\/|generativelanguage\.googleapis\.com/, (r) =>
    r.request().method() === "OPTIONS"
      ? r.fulfill({ status: 204, headers: 許す })
      : r.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(返事) }] }, finishReason: "STOP" }] }),
        }),
  );
  await p.waitForFunction(() => window.端末の読み取り != null, null, { timeout: 60_000 });
  // 記録表の表示は 75%。撮る前に合わせておく（12/6 本人：50% は字が小さくて読みづらい。100% は 4 人ぶんしか見えない。
  // 75% なら 1 立と合計の列が読める大きさで入る。図の電話は幅 186px と小さいので、これより縮めない）
  await p.getByText("表示", { exact: true }).first().click();
  await p.getByText("75%", { exact: true }).first().click();
  await p.waitForTimeout(1500);
  await 連写して撮る(p, "video_shashin", async (詰める) => {
    await 指で押す(p, p.getByText("画像", { exact: true }).first(), 1000);
    await 指で押す(p, p.getByText("紙の記録", { exact: true }), 700);
    await 指で押す(p, p.getByText("板が2つ（外側が大前）", { exact: true }), 700);
    const 選ぶ = p.waitForEvent("filechooser");
    await 指で押す(p, p.getByText("画像を選択", { exact: true }), 0);
    await (await 選ぶ).setFiles(板の写真);
    await p.getByText("1枚目", { exact: true }).waitFor({ timeout: 30_000 });
    await p.waitForTimeout(1100);
    await 指で押す(p, p.getByText("この画像で解析する", { exact: true }), 0);
    const 待ち始め = Date.now() / 1000 + 0.9;
    await p.getByText("記録表に反映する", { exact: true }).waitFor({ timeout: 180_000 });
    詰める.push({ から: 待ち始め, まで: Date.now() / 1000, 長さ: 1.6 });
    await p.waitForTimeout(1700);
    // 1 つ目の立の終わり（記録表で「合計」の列が入る線と、2 つ目の立の見出し）が見えるところまで送る。
    // 確認画面の目印（4 射ずつ・大前〜落・合計の線。アプリ 12/6）を見せるため
    const 送る量 = await p
      .getByText("ここに「合計」の列が入ります")
      .first()
      .evaluate((線) => {
        let 箱 = 線.parentElement;
        while (箱 && !(箱.scrollHeight > 箱.clientHeight + 20)) 箱 = 箱.parentElement;
        const 枠 = 箱.getBoundingClientRect();
        return Math.round(線.getBoundingClientRect().top - 枠.top - 枠.height * 0.6);
      });
    await なめらかに送る(p, 送る量, { 時間: 1600, y: 600 });
    await p.waitForTimeout(1500);
    await 指で押す(p, p.getByText("記録表に反映する", { exact: true }), 2400);
  });
};

// AI に聞く：履歴 → AI アシスタント → 例の「山田太郎さんの最近の調子は？」を押して入れる → 送る → 本物の AI の答え。
// 中継へ聞くのはこの 1 問だけ（道具を使うと 2〜3 回の呼び出しになる。本番と枠を共有しているので夜に撮る）。
// 改善のための保存（/hozon）は送らない。考え中の間は詰める
動画.video_ai = async (c, p) => {
  await 保存を止める(c);
  const 中継 = { 待ち: 0, 見た: 0 };
  const 中継か = (r) => /\/v1beta\//.test(r.url());
  p.on("request", (r) => 中継か(r) && (中継.待ち++, 中継.見た++));
  p.on("requestfinished", (r) => 中継か(r) && 中継.待ち--);
  p.on("requestfailed", (r) => 中継か(r) && 中継.待ち--);
  const 字の量 = () => p.evaluate(() => document.body.innerText.length);
  await p.getByText("履歴", { exact: true }).first().click();
  await p.waitForTimeout(2500);
  await 連写して撮る(p, "video_ai", async (詰める) => {
    await 指で押す(p, p.getByTestId("AIを開く"), 1500);
    await 指で押す(p, p.getByText("山田太郎さんの最近の調子は？", { exact: true }), 900);
    await 指で押す(p, p.getByTestId("AIに送る"), 0);
    const 送った = Date.now() / 1000;
    await p.waitForTimeout(1000);
    const 前 = await 字の量();
    // 答えの字が出始めるまで（「考え中...」「成績を集計中...」の間）
    const 始め = Date.now();
    while ((await 字の量()) < 前 + 20) {
      if (Date.now() - 始め > 120_000) throw new Error("AI の答えが 2 分出てこない");
      await p.waitForTimeout(200);
    }
    詰める.push({ から: 送った + 1.0, まで: Date.now() / 1000 - 0.1, 長さ: 1.4 });
    // 呼び出しが全部終わり、字が 3 秒増えなくなるまで
    let 量 = await 字の量();
    let 変わった = Date.now();
    while (!(中継.見た > 0 && 中継.待ち <= 0 && Date.now() - 変わった > 3000)) {
      if (Date.now() - 始め > 180_000) throw new Error("AI の答えが 3 分で終わらない");
      await p.waitForTimeout(250);
      const 今 = await 字の量();
      if (今 !== 量) (量 = 今), (変わった = Date.now());
    }
    console.log(`  中継の呼び出し ${中継.見た} 回`);
    await p.waitForTimeout(1500);
    // 答えの図まで送られて文が隠れるので、聞いた吹き出しが窓の上に来るところまで戻す（最後の絵に、問いと答えの文と図の頭が入る）
    const 問い = await p.getByText("山田太郎さんの最近の調子は？", { exact: true }).last().boundingBox();
    if (問い && 問い.y < 330) {
      await なめらかに送る(p, 問い.y - 330, { 時間: 1400, y: 600 });
      await p.waitForTimeout(2600);
    }
  });
};

// 出欠：出欠 → 練習日設定 → 予定表の写真を選ぶ → 本物の AI が読む → これらを保存する → カレンダーに練習日が入る → 出席統計（12/7 本人）。
// 予定表は make-yoteihyou.mjs の絵（撮影の団体の 2026 年 8 月の練習日と同じ火・木・土の 13 日）。撮る前に 8 月の練習日を外しておき、
// 読んだ結果で入れ直す（読んだ日が 13 日と違えば保存せず、外した日を戻して止める）。中継へ聞くのはこの 1 回（本番と枠を共有しているので夜に撮る）。
// 改善のための保存（/hozon）は送らない。読み取り中の間は詰める
const 予定表の写真 = path.join(ここ, "yoteihyou-2026-08.png");
const 八月の練習日 = [1, 4, 6, 8, 11, 13, 15, 18, 20, 22, 25, 27, 29];
const 写す月 = "2026年 8月";
async function 月を合わせる(p) {
  for (let 回 = 0; 回 < 24; 回++) {
    if (await p.getByText(写す月, { exact: true }).count()) return;
    await p.getByLabel("前の月へ").first().click();
    await p.waitForTimeout(400);
  }
  throw new Error(写す月 + " まで戻れませんでした");
}
const 練習日数 = async (p) => Number(((await p.getByText(/^\d+ 日$/).first().textContent()) || "").replace(/\D/g, ""));
/** カレンダーのその日のマスの真ん中（曜日の並びの下のマス） */
const 日のマス = (p, 日) =>
  p.evaluate((日) => {
    const 枠 = [...document.querySelectorAll("div")]
      .filter((d) => (d.innerText || "").startsWith("日\n月\n火\n水\n木\n金\n土\n"))
      .sort((a, b) => a.innerText.length - b.innerText.length)[0];
    const 字 = 枠 && [...枠.querySelectorAll("div")].find((d) => d.children.length === 0 && d.textContent.trim() === String(日));
    if (!字) return null;
    const r = 字.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, 日);
/** 8 月の練習日を全部外す（入っていなかった日は押し直して元に戻す） */
async function 八月を空にする(p) {
  for (const 日 of 八月の練習日) {
    const 前 = await 練習日数(p);
    const 所 = await 日のマス(p, 日);
    if (!所) throw new Error(`カレンダーに ${日} 日が無い`);
    await p.mouse.click(所.x, 所.y);
    await p.waitForTimeout(700);
    if ((await 練習日数(p)) > 前) {
      await p.mouse.click(所.x, 所.y);
      await p.waitForTimeout(700);
    }
  }
}
/** 外した 8 月の練習日を入れ直す（読み取りがうまくいかなかったとき） */
async function 八月を戻す(p) {
  for (const 日 of 八月の練習日) {
    const 前 = await 練習日数(p);
    const 所 = await 日のマス(p, 日);
    await p.mouse.click(所.x, 所.y);
    await p.waitForTimeout(700);
    if ((await 練習日数(p)) < 前) {
      await p.mouse.click(所.x, 所.y);
      await p.waitForTimeout(700);
    }
  }
}
動画.video_shukketsu = async (c, p) => {
  await 保存を止める(c);
  await p.getByText("出欠", { exact: true }).first().click();
  await p.waitForTimeout(1500);
  await p.getByText("練習日設定", { exact: true }).click();
  await p.waitForTimeout(1200);
  await 月を合わせる(p);
  await p.getByText(/月の練習日数/).waitFor({ timeout: 15_000 });
  await 八月を空にする(p);
  if ((await 練習日数(p)) !== 0) throw new Error("8 月の練習日を外しきれない");
  // 撮るのは出席統計の画面から
  await p.getByText("出席統計", { exact: true }).click();
  await p.waitForTimeout(1500);
  let 読んだ日 = null;
  try {
    await 連写して撮る(p, "video_shukketsu", async (詰める) => {
      await 指で押す(p, p.getByText("練習日設定", { exact: true }), 1200);
      const 選ぶ = p.waitForEvent("filechooser");
      await 指で押す(p, p.getByText("ファイルを選択", { exact: true }), 0);
      await (await 選ぶ).setFiles(予定表の写真);
      const 待ち始め = Date.now() / 1000 + 0.9;
      await p.getByText("これらを保存する", { exact: true }).waitFor({ timeout: 180_000 });
      詰める.push({ から: 待ち始め, まで: Date.now() / 1000, 長さ: 1.6 });
      読んだ日 = await p.evaluate(() => (document.body.innerText.match(/2026[-\/年]\s*0?8[-\/月]\s*\d{1,2}/g) || []).length);
      await p.waitForTimeout(1800);
      await 指で押す(p, p.getByText("これらを保存する", { exact: true }), 1800);
      // 保存は 1 日ずつ届くので、数え終わるまで待つ（12/7：すぐに数えて 8 日で止めてしまった）
      for (let 回 = 0; 回 < 30 && (await 練習日数(p)) < 八月の練習日.length; 回++) await p.waitForTimeout(500);
      if ((await 練習日数(p)) !== 八月の練習日.length) throw new Error(`読んだ練習日が ${await 練習日数(p)} 日（13 日のはず）`);
      await 指で押す(p, p.getByText("出席統計", { exact: true }), 1600);
      await p.getByText(/^\d+\.\d%$/).first().waitFor({ timeout: 30_000 });
      await p.waitForTimeout(1200);
      await なめらかに送る(p, 260, { 時間: 1400, y: 600 });
      await p.waitForTimeout(1200);
    });
  } catch (e) {
    // うまくいかなかったら、外した 8 月の練習日を戻す（ほかの写真と出席率がずれないように）
    await p.getByText("練習日設定", { exact: true }).click().catch(() => {});
    await p.waitForTimeout(1200);
    if ((await 練習日数(p).catch(() => -1)) !== 八月の練習日.length) await 八月を戻す(p).catch(() => {});
    throw e;
  }
  console.log(`  読み取りの一覧に 8 月の日付が ${読んだ日} 個・保存して 8 月の練習日は ${八月の練習日.length} 日`);
};

/**
 * 流れの確かめだけをするとき（OTAMESHI=1）。アプリのお試しモードで入る（ログインしない・雲へ送らない。予定表の読み取りは見本の答え）。
 * 撮った絵は本物ではないので、確かめたら消す
 */
async function お試しで入る(c, p) {
  await c.addInitScript(() => sessionStorage.setItem("kyudo-otameshi", "大学"));
  await p.goto("http://127.0.0.1:8091/");
  await p.getByText("スキップ", { exact: true }).click({ timeout: 60_000 });
  await p.waitForTimeout(1500);
}

const 頼まれ = process.argv.slice(2);
const b = await chromium.launch();
for (const [名, 撮る] of Object.entries(動画)) {
  if (頼まれ.length && !頼まれ.includes(名)) continue;
  const c = await 器を作る(b);
  const p = await c.newPage();
  try {
    if (process.env.OTAMESHI) await お試しで入る(c, p);
    else await 団体で入る(p);
    await 撮る(c, p);
  } catch (e) {
    console.log("  × " + 名 + " : " + String(e).split("\n")[0].slice(0, 200));
    await p.screenshot({ path: path.join(絵の置き場, 名 + "-しくじり.png") }).catch(() => {});
  }
  await c.close();
}
await b.close();
