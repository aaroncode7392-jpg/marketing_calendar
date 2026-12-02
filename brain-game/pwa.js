(function () {
  const DISMISS_KEY = 'bg_pwa_install_dismissed_until';
  let deferredPrompt = null;
  let hostObserver = null;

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

    const stepsHtml = iosMode
      ? `
        <div style="text-align:left;background:#FFFBF2;border:1.5px solid #EAD9BE;border-radius:16px;padding:14px 16px;font-size:16px;line-height:1.7;margin:14px 0;">
          <div><b>1.</b> 화면 맨 아래(또는 주소창 옆) <b>공유 버튼 [□↑]</b>을 눌러주세요.</div>
          <div><b>2.</b> 메뉴를 위로 올려 <b>[홈 화면에 추가 +]</b>를 눌러주세요.</div>
          <div><b>3.</b> 오른쪽 위 <b>[추가]</b>를 누르면 바탕화면에 생겨요!</div>
        </div>`
      : `
        <div style="text-align:left;background:#FFFBF2;border:1.5px solid #EAD9BE;border-radius:16px;padding:14px 16px;font-size:16px;line-height:1.7;margin:14px 0;">
          <div><b>1.</b> 브라우저 오른쪽 위 <b>메뉴 버튼(⋮)</b>을 눌러주세요.</div>
          <div><b>2.</b> <b>[홈 화면에 추가]</b> 또는 <b>[앱 설치]</b>를 눌러주세요.</div>
          <div><b>3.</b> 확인을 누르면 휴대폰 바탕화면에 앱이 생겨요!</div>
        </div>`;

    ov.innerHTML = `
      <div class="modal fade" style="max-width:400px;text-align:center;padding:24px 20px;">
        <img src="assets/icons/icon-192.png" alt="두뇌운동 앱 아이콘" style="width:76px;height:76px;border-radius:18px;box-shadow:0 6px 16px rgba(0,0,0,0.12);margin-bottom:10px;">
        <div style="font-family:'Jua',sans-serif;font-size:24px;color:var(--ink);">휴대폰 앱으로 설치하기</div>
        <div style="font-size:15px;color:var(--ink-soft);margin-top:4px;">바탕화면 아이콘을 누르면 바로 크게 열려요</div>
        ${stepsHtml}
        <button class="btn" id="pwaGuideClose" style="background:#3FA796;color:#fff;font-size:19px;padding:14px;width:100%;">알겠어요</button>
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
      <button type="button" class="pwa-install-btn" id="pwaInstallBtn">
        <span>📲</span>
        <span>${canNativePrompt ? '앱으로 설치하기 (홈 화면 아이콘)' : '홈 화면에 앱 추가하기'}</span>
      </button>
      <button type="button" class="pwa-dismiss-btn" id="pwaDismissBtn" aria-label="설치 안내 닫기">✕</button>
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
