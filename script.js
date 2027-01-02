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

// 頭の台本（index・guide）が見る。これが届かなければ、隠した所を全部見せる（12/31）
window.台本が動いた = true;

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

// ─── 狭い画面の上の案内（右上のボタンで開く。2026-12-31 本人）───
// ボタンは台本が足す（台本が動かない端末に、押しても開かないボタンを出さない）
{
  const 帯 = document.querySelector('.head');
  const 案内 = 帯 && 帯.querySelector('.nav');
  if (案内) {
    案内.id = 'ue-annai';
    const ボタン = document.createElement('button');
    ボタン.type = 'button';
    ボタン.className = 'menu-btn';
    ボタン.setAttribute('aria-controls', 案内.id);
    ボタン.innerHTML =
      '<svg class="hiraki" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 6h16M3 11h16M3 16h16"/></svg>' +
      '<svg class="toji" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M17 5L5 17"/></svg>';
    const 開け閉め = (開く) => {
      帯.classList.toggle('open', 開く);
      ボタン.setAttribute('aria-expanded', String(開く));
      ボタン.setAttribute('aria-label', 開く ? 'メニューを閉じる' : 'メニューを開く');
    };
    開け閉め(false);
    // 案内の前に置く（Tab で、ボタンの次に案内の中へ進む）。見た目の並びは style.css の order
    案内.before(ボタン);
    ボタン.addEventListener('click', () => 開け閉め(!帯.classList.contains('open')));
    案内.addEventListener('click', (e) => e.target.closest('a') && 開け閉め(false));
    document.addEventListener('click', (e) => !帯.contains(e.target) && 開け閉め(false));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !帯.classList.contains('open')) return;
      開け閉め(false);
      ボタン.focus();
    });
  }
}

// ─── 動画の表紙は、近づいてから読む ───
// 5 枚で 286KB あり、はじめの画面の絵と通信を取り合っていた（2027-01-02）
{
  const 動画たち = [...document.querySelectorAll('video[data-poster]')];
  const 出す = (v) => {
    v.poster = v.dataset.poster;
  };
  if ('IntersectionObserver' in window) {
    const 見張り = new IntersectionObserver(
      (入ったもの) => {
        for (const e of 入ったもの) {
          if (!e.isIntersecting) continue;
          出す(e.target);
          見張り.unobserve(e.target);
        }
      },
      { rootMargin: '800px 0px' }
    );
    動画たち.forEach((v) => 見張り.observe(v));
  } else 動画たち.forEach(出す);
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
