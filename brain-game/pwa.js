(function () {
  const DISMISS_KEY = 'bg_pwa_install_dismissed_until';
  let deferredPrompt = null;
  let hostObserver = null;

  const icon = (name, size) => (window.ICON ? window.ICON(name, size) : '');

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.startsWith('android-app://')
    );
  }

  function isIOS() {
    const ua = window.navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isDismissed() {
    try {
      const until = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return until > Date.now();
    } catch (e) {
      return false;
    }
  }

  function smoothDismissEl(el, after) {
    if (!el || !el.isConnected) { if (after) after(); return; }
    if (typeof window.smoothRemove === 'function') {
      window.smoothRemove(el, after, 220);
      return;
    }
    el.remove();
    if (after) after();
  }

  function dismissForDays(days = 7) {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + days * 86400000));
    } catch (e) { }
    smoothDismissEl(document.getElementById('pwaInstallBar'));
  }

  function showManualGuideModal(iosMode) {
    if (document.getElementById('pwaGuideOverlay')) return;
    const ov = document.createElement('div');
    ov.id = 'pwaGuideOverlay';
    ov.className = 'overlay';
    ov.style.zIndex = '120';

    const steps = iosMode
      ? ['화면 맨 아래(또는 주소창 옆)의<br><b>공유 단추</b>(네모에서 화살표가 나오는 그림)를 눌러 주세요.', '메뉴를 위로 올려<br><b>홈 화면에 추가</b>를 눌러 주세요.', '오른쪽 위 <b>추가</b>를 누르면<br>바탕화면에 생겨요.']
      : ['오른쪽 위의 <b>점 세 개(⋮)</b>를<br>눌러 주세요.', '<b>홈 화면에 추가</b>나<br><b>앱 설치</b>를 눌러 주세요.', '확인을 누르면<br>바탕화면에 그림이 생겨요.'];

    ov.innerHTML = `
      <div class="modal fade lg-tip">
        <img class="app-mark" src="assets/icons/icon-192.png" alt="두뇌운동 앱 그림" width="72" height="72">
        <h2>휴대폰에 앱으로 두기</h2>
        <p>바탕화면 그림을 누르면 바로 크게 열려요.</p>
        <ol class="step-list">${steps.map((t, i) => `<li><b class="n">${i + 1}</b><span>${t}</span></li>`).join('')}</ol>
        <button class="btn btn-primary" id="pwaGuideClose">알겠어요</button>
      </div>`;
    ov.addEventListener('click', (e) => {
      if (e.target === ov) smoothDismissEl(ov);
    });
    ov.querySelector('#pwaGuideClose').addEventListener('click', () => smoothDismissEl(ov));
    document.body.appendChild(ov);
  }

  async function triggerInstall() {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          smoothDismissEl(document.getElementById('pwaInstallBar'));
        }
        return;
      } catch (e) { }
    }
    showManualGuideModal(isIOS());
  }

  function injectInstallBanner() {
    if (isStandalone()) return;
    const footer = document.querySelector('#app .np-footer');
    if (!footer || !footer.querySelector('#toAdmin')) return;
    if (document.getElementById('pwaInstallBar')) return;
    if (isDismissed() && !deferredPrompt) return;

    const canNativePrompt = !!deferredPrompt;
    const bar = document.createElement('div');
    bar.id = 'pwaInstallBar';
    bar.className = 'pwa-install-bar';
    bar.innerHTML = `
      <button type="button" class="pwa-install-btn" id="pwaInstallBtn">${icon('install', 26)}<span>${canNativePrompt ? '앱으로 설치하기' : '홈 화면에 앱 추가하기'}</span></button>
      <button type="button" class="pwa-dismiss-btn" id="pwaDismissBtn" aria-label="설치 안내 닫기">${icon('close', 22) || '✕'}</button>
    `;
    footer.prepend(bar);

    bar.querySelector('#pwaInstallBtn').addEventListener('click', triggerInstall);
    bar.querySelector('#pwaDismissBtn').addEventListener('click', () => dismissForDays(7));
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
        if (reg && reg.update) {
          reg.update().catch(() => { });
        }
      } catch (err) {
        console.warn('ServiceWorker registration failed:', err);
      }
    });
  }

  function init() {
    if (isStandalone()) {
      document.documentElement.classList.add('is-pwa-standalone');
    }

    registerServiceWorker();

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const existing = document.getElementById('pwaInstallBar');
      if (existing) existing.remove();
      injectInstallBanner();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      smoothDismissEl(document.getElementById('pwaInstallBar'));
    });

    const appEl = document.getElementById('app');
    if (appEl && typeof MutationObserver !== 'undefined') {
      hostObserver = new MutationObserver(() => injectInstallBanner());
      hostObserver.observe(appEl, { childList: true });
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectInstallBanner);
    } else {
      injectInstallBanner();
    }
  }

  window.BRAIN_PWA = {
    isStandalone,
    triggerInstall,
    showGuide: () => showManualGuideModal(isIOS())
  };

  init();
})();
