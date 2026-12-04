/**
 * 弓道部的中ノート ランディングページ
 * 究極刷新版 JavaScript
 * 
 * 機能一覧:
 * - ローディング画面のフェードアウト制御
 * - スクロール連動フェードインアニメーション
 * - ナビバーのスクロール縮小
 * - FAQアコーディオン開閉
 * - 上に戻るボタンの表示/非表示
 * - スライドショーの自動切り替え
 */

// この台本は <script type="module"> で読み込まれる。module は defer と同じ
// 扱いで、DOMContentLoaded が済んだあとに走ることがある。その場合
// addEventListener('DOMContentLoaded', ...) は二度と呼ばれず、下の初期化が
// まるごと行われない（スクロールの演出が出ず、opacity:0 のままの節に入った
// loading="lazy" の写真が永久に読み込まれない）。
// すでに読み終わっていれば、その場で始める。
const 始める = () => {

  // ─── ローディング画面 ───
  const loadingScreen = document.getElementById('loading-screen');
  if (loadingScreen) {
    const hideLoader = () => loadingScreen.classList.add('loaded');
    if (document.readyState === 'complete') {
      hideLoader();
    } else {
      window.addEventListener('load', hideLoader, { once: true });
    }
    // フォールバック: 万が一 load が遅れても強制非表示
    setTimeout(hideLoader, 800);
  }

  // ─── スクロール連動フェードイン (Intersection Observer) ───
  // 背の高い節（.features など）には content-visibility:auto が掛かっており、
  // まだ描いていないうちは高さが見積りで扱われる。交差の割合を高くすると
  // 出そびれることがあるので、低いままにしておく
  const fadeEls = [...document.querySelectorAll('.fade-up')];
  let fadeObserver = null;
  if ('IntersectionObserver' in window) {
    const observerOptions = {
      root: null,
      rootMargin: '0px 0px -50px 0px',
      threshold: 0.01
    };

    fadeObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          fadeObserver.unobserve(entry.target);
        }
      });
    }, observerOptions);

    fadeEls.forEach(el => {
      fadeObserver.observe(el);
    });
  } else {
    document.querySelectorAll('.fade-up, .fade-in').forEach(el => {
      el.classList.add('visible');
    });
  }
  // 高速スクロールで IntersectionObserver を素通りした要素を取りこぼさない
  const revealPassed = () => {
    const pending = document.querySelectorAll('.fade-up:not(.visible), .fade-in:not(.visible)');
    if (pending.length === 0) {
      window.removeEventListener('scroll', revealPassed);
      return;
    }
    const vh = window.innerHeight || 800;
    pending.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh) {
        el.classList.add('visible');
        if (fadeObserver) fadeObserver.unobserve(el);
      }
    });
  };
  window.addEventListener('scroll', revealPassed, { passive: true });
  revealPassed();

  // ─── ナビバーのスクロール縮小 ───
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 80) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    }, { passive: true });
  }

  // ─── 上に戻るボタン ───
  const backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 500) {
        backToTop.classList.add('visible');
      } else {
        backToTop.classList.remove('visible');
      }
    }, { passive: true });

    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ─── FAQアコーディオン ───
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const question = item.querySelector('.faq-question');
    if (!question) return;

    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');

      if (isOpen) {
        item.classList.remove('open');
        question.setAttribute('aria-expanded', 'false');
      } else {
        item.classList.add('open');
        question.setAttribute('aria-expanded', 'true');
      }
    });
  });




  // ─── スライドショー ───
  // 何枚あるかが分からないと、切り替わるものだと気づかれない。
  // 端末の下に点を並べ、いま何枚目かを示す。点は押して選べる
  const slideshows = document.querySelectorAll('.slideshow');
  slideshows.forEach(slideshow => {
    const slides = slideshow.querySelectorAll('.slide');
    if (slides.length <= 1) return;

    let currentIdx = 0;
    Array.prototype.forEach.call(slides, (s, i) => {
      s.classList.toggle('active', i === 0);
    });

    // 点は端末の枠の外（下）に置く。枠の中だと画面に重なる
    const 台 = slideshow.closest('.device-frame') || slideshow.parentElement;
    const 点の列 = document.createElement('div');
    点の列.className = 'slide-dots';
    点の列.setAttribute('role', 'tablist');
    点の列.setAttribute('aria-label', '画面の切り替え');
    const 点たち = [];
    Array.prototype.forEach.call(slides, (s, i) => {
      const 点 = document.createElement('button');
      点.type = 'button';
      点.className = 'slide-dot';
      点.setAttribute('role', 'tab');
      点.setAttribute('aria-label', (i + 1) + '枚目');
      点.addEventListener('click', () => 見せる(i, true));
      点の列.appendChild(点);
      点たち.push(点);
    });
    台.appendChild(点の列);

    // スマホ向け：左右タッチスワイプ（フリック操作）対応
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    台.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    台.addEventListener('touchend', (e) => {
      touchEndX = e.changedTouches[0].screenX;
      touchEndY = e.changedTouches[0].screenY;
      handleSwipe();
    }, { passive: true });

    function handleSwipe() {
      const diffX = touchEndX - touchStartX;
      const diffY = touchEndY - touchStartY;
      // 縦スクロール誤認を防ぐため、横方向の移動が縦の1.5倍以上かつ40px以上の場合のみスワイプと判定
      if (Math.abs(diffX) > Math.abs(diffY) * 1.5 && Math.abs(diffX) > 40) {
        if (diffX < 0) {
          // 左スワイプ: 次のスライド
          見せる(currentIdx + 1, true);
        } else {
          // 右スワイプ: 前のスライド
          見せる(currentIdx - 1, true);
        }
      }
    }

    let 時計 = null;
    function 見せる(i, 押された) {
      slides[currentIdx].classList.remove('active');
      currentIdx = (i + slides.length) % slides.length;
      slides[currentIdx].classList.add('active');
      点たち.forEach((点, k) => {
        点.classList.toggle('on', k === currentIdx);
        点.setAttribute('aria-selected', k === currentIdx ? 'true' : 'false');
      });
      // 押されたら、そこから数え直す（押した直後に切り替わると読めない）
      if (押された) 数え直す();
    }
    // 動きを減らす設定の人には自動で切り替えない（点とスワイプでは切り替えられる）。
    // タブが裏のあいだも止める（見えない所で回し続けない）
    const 動きを減らす = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function 数え直す() {
      if (時計) clearInterval(時計);
      時計 = null;
      if (動きを減らす || document.hidden) return;
      時計 = setInterval(() => 見せる(currentIdx + 1, false), 3000); // 3秒ごとに切り替え
    }
    document.addEventListener('visibilitychange', 数え直す);
    見せる(0, false);
    数え直す();
  });

  // ─── モバイル追従フローティングCTA ───
  const floatingCta = document.querySelector('.floating-cta-bar');
  if (floatingCta) {
    let ticking = false;
    const footerEl = document.querySelector('footer');
    // QRコードは「かざして開いてもらう」ためのもの。その上に帯が重なると
    // 読み取れない。QRが画面に入っているあいだは帯を引っ込める
    const qrEl = document.querySelector('.pc-qr-block');

    const updateFloatingCta = () => {
      const scrollY = window.scrollY;
      let isFooterVisible = false;
      if (footerEl) {
        const footerRect = footerEl.getBoundingClientRect();
        // フッターが画面下部から入ってきたら非表示
        if (footerRect.top < window.innerHeight) {
          isFooterVisible = true;
        }
      }

      let isQrVisible = false;
      // 画面に出ていないとき（スマホ幅では display:none）は幅も高さも0になる
      if (qrEl && qrEl.getBoundingClientRect().height > 0) {
        const qrRect = qrEl.getBoundingClientRect();
        if (qrRect.top < window.innerHeight && qrRect.bottom > 0) {
          isQrVisible = true;
        }
      }

      if (scrollY > 450 && !isFooterVisible && !isQrVisible) {
        floatingCta.classList.add('visible');
        floatingCta.setAttribute('aria-hidden', 'false');
        floatingCta.removeAttribute('inert');
      } else {
        floatingCta.classList.remove('visible');
        floatingCta.setAttribute('aria-hidden', 'true');
        floatingCta.setAttribute('inert', '');
      }
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(updateFloatingCta);
        ticking = true;
      }
    }, { passive: true });
    updateFloatingCta();
  }

  // 外部の解析（Microsoft Clarity）は使わない（プライバシーポリシーは第三者のアクセス解析ツールを使わないと書いている。2026-11-04 に読み込みを外した）



  // ─── 部内シェア（Web Share API / クリップボードコピー） ───
  const shareBtn = document.getElementById('share-site-btn');
  if (shareBtn) {
    if (!shareBtn.dataset.origText) {
      shareBtn.dataset.origText = shareBtn.innerHTML;
    }
    let shareTimer = null;
    shareBtn.addEventListener('click', async () => {
      const shareData = {
        title: '弓道部的中ノート',
        text: '弓道の的中記録・分析・部活のチーム管理が完全無料でできるWebアプリ「弓道部的中ノート」',
        url: window.location.origin || 'https://kyudoscoremanagehomepage.netlify.app/'
      };
      if (navigator.share) {
        try {
          await navigator.share(shareData);
        } catch (err) {
          // ユーザーキャンセル時は何もしない
        }
      } else {
        // PCなど非対応環境ではクリップボードにコピー
        try {
          await navigator.clipboard.writeText(shareData.url);
          shareBtn.textContent = '✓ URLをコピーしました！';
          if (shareTimer) clearTimeout(shareTimer);
          shareTimer = setTimeout(() => {
            shareBtn.innerHTML = shareBtn.dataset.origText;
            shareTimer = null;
          }, 2500);
        } catch (e) {
          alert('URL: ' + shareData.url);
        }
      }
    });
  }


  // ─── オフライン対応 Service Worker の登録（道場・圏外閲覧対応） ───
  // 条件は括弧でくくる（前は && と || の結びが崩れ、localhost なら SW の無いブラウザでも登録しにいった）。
  // module はページの load のあとに走ることがあるので、もう読み終えていればすぐ登録する（load を待つと二度と来ない）
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    const 登録する = () => {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        // キャッシュ更新チェック
        reg.onupdatefound = () => {
          const installingWorker = reg.installing;
          if (installingWorker) {
            installingWorker.onstatechange = () => {
              if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // 新しいキャッシュが準備完了
              }
            };
          }
        };
      }).catch(() => {
        // SW非対応またはプライベートブラウズ時は静かに無視
      });
    };
    if (document.readyState === 'complete') 登録する();
    else window.addEventListener('load', 登録する, { once: true });
  }


  // ─── オフライン / オンライン状態通知トースト ───
  let networkToastTimer = null;
  function showNetworkToast(isOnline) {
    let toast = document.querySelector('.network-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'network-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    if (networkToastTimer) {
      clearTimeout(networkToastTimer);
      networkToastTimer = null;
    }
    if (isOnline) {
      toast.className = 'network-toast online visible';
      toast.innerHTML = '<span>✅ インターネットに復帰しました</span>';
      networkToastTimer = setTimeout(() => {
        toast.classList.remove('visible');
        networkToastTimer = null;
      }, 2500);
    } else {
      toast.className = 'network-toast offline visible';
      toast.innerHTML = '<span>📶 現在オフラインです（保存済みデータで表示中）</span>';
    }
  }

  window.addEventListener('online', () => showNetworkToast(true));
  window.addEventListener('offline', () => showNetworkToast(false));


  // ─── コピーライト年号の自動同期（永久メンテナンスフリー） ───
  const currentYear = new Date().getFullYear();
  document.querySelectorAll('.copyright-year').forEach(el => {
    el.textContent = currentYear;
  });


  // ─── 読了プログレスバーの更新 ───
  const progressBar = document.getElementById('reading-progress');
  if (progressBar) {
    window.addEventListener('scroll', () => {
      const scrollTotal = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollTotal > 0) {
        const progress = (window.scrollY / scrollTotal) * 100;
        progressBar.style.width = Math.min(100, Math.max(0, progress)) + '%';
      }
    }, { passive: true });
  }

};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', 始める);
} else {
  始める();
}