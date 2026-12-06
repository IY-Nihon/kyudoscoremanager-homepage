/**
 * 紹介ページの小さな動き（2026-12-06 作り直し）。index・privacy・terms・404 の 4 枚で読む。
 *
 * - 出てくる演出：.fade-up が画面に入ったら .visible を付ける（隠すのは <html class="js"> のときだけ。
 *   台本が動かなければ、最初から全部見える）。動きを減らす設定のときは、すぐ全部出す
 * - 動画：data-auto の付いた <video> は、画面に入っている間だけ流す（電池と通信を使わない）
 * - Service Worker の登録（道場の弱い電波でも、一度見たページは開ける）
 *
 * module は defer と同じ扱いで、DOMContentLoaded より後に走ることがある。行事を待たずにすぐ動かす
 * （2026-09-05 に DOMContentLoaded で包んでいて、中身が一度も動かず写真が出なかった。scripts/check-build.mjs が見張る）。
 */

const 動きを減らす = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ─── 出てくる演出 ───
{
  const 対象 = [...document.querySelectorAll('.fade-up')];
  if (動きを減らす || !('IntersectionObserver' in window)) {
    対象.forEach((el) => el.classList.add('visible'));
  } else {
    const 見張り = new IntersectionObserver(
      (入ったもの) => {
        for (const e of 入ったもの) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('visible');
          見張り.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    対象.forEach((el) => 見張り.observe(el));
  }
}

// ─── 動画は見えている間だけ流す ───
{
  const 動画たち = [...document.querySelectorAll('video[data-auto]')];
  if (動画たち.length && 'IntersectionObserver' in window) {
    const 見張り = new IntersectionObserver(
      (入ったもの) => {
        for (const e of 入ったもの) {
          const v = e.target;
          if (e.isIntersecting && !動きを減らす) v.play().catch(() => {});
          else v.pause();
        }
      },
      { threshold: 0.35 }
    );
    動画たち.forEach((v) => 見張り.observe(v));
  }
}

// ─── 的中率の計算（読み物の頁 guide/hit-rate の箱。ほかの頁には無いので何もしない） ───
{
  const 箱 = document.querySelector('[data-keisan]');
  if (箱) {
    const 中り = 箱.querySelector('input[name="atari"]');
    const 射数 = 箱.querySelector('input[name="shasu"]');
    const 出 = 箱.querySelector('output');
    const 計る = () => {
      const a = Number(中り.value);
      const n = Number(射数.value);
      const 使える = Number.isInteger(a) && Number.isInteger(n) && n > 0 && a >= 0 && a <= n;
      出.textContent = 使える ? `${((a / n) * 100).toFixed(1)}%` : '—';
    };
    箱.addEventListener('input', 計る);
    計る();
  }
}

// ─── Service Worker の登録 ───
// 条件は括弧でくくる。module はページの load のあとに走ることがあるので、もう読み終えていればすぐ登録する（load を待つと二度と来ない）
if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
  const 登録する = () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // 使えないブラウザやプライベートの窓では、黙って何もしない
    });
  };
  if (document.readyState === 'complete') 登録する();
  else window.addEventListener('load', 登録する, { once: true });
}
