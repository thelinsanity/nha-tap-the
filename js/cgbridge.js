// CrazyGames SDK v3 Safe Bridge (offline / file:// / Render / CrazyGames)
(function(global) {
  "use strict";

  const SDK_URL = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
  const GAMEPLAY_THROTTLE_MS = 1150;

  let sdkReady = false;
  let sdkAvailable = false;
  let initStarted = false;
  let adActive = false;

  // Deduplicated + throttled gameplayStart/gameplayStop state machine
  let desiredGameplay = false;
  let sentGameplay = false;
  let lastGameplayCallAt = 0;
  let gameplayThrottleTimer = null;

  let audioHooks = { pauseForAd: null, resumeAfterAd: null };
  let pauseHooks = { onAdStart: null, onAdEnd: null };

  function safeCall(fn) {
    try { if (typeof fn === "function") fn(); } catch (_) {}
  }

  function safeSdkInvoke(fn) {
    try {
      const p = fn();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function shouldInjectSDK() {
    try {
      const loc = global.location;
      if (!loc) return false;
      const host = String(loc.hostname || "");
      if (/(^|\.)crazygames\./i.test(host)) return true;
      const qs = String(loc.search || "");
      if (qs && typeof URLSearchParams === "function") {
        const params = new URLSearchParams(qs);
        if (params.get("cg") === "1") return true;
      }
    } catch (_) {}
    return false;
  }

  // NOTE: CrazyGames SDK v3 exposes .ad/.game/.user/.data/.banner as getters that THROW
  // { code: "sdkNotInitialized" } (and log "CrazySDK is not initialized yet") until init() resolves.
  // So presence checks must only look at CrazyGames.SDK itself, never at its module getters.
  function hasLiveSDK() {
    try {
      return !!(global.CrazyGames && global.CrazyGames.SDK);
    } catch (_) {
      return false;
    }
  }

  // Only call AFTER init() resolved cleanly. Returns false if the SDK is disabled/unusable.
  function sdkModulesUsable() {
    try {
      const sdk = global.CrazyGames && global.CrazyGames.SDK;
      if (!sdk) return false;
      if (sdk.environment === "disabled") return false;
      return !!(sdk.game && sdk.ad);
    } catch (_) {
      return false;
    }
  }

  function isSDKReadyForCalls() {
    if (!(sdkReady && sdkAvailable)) return false;
    return sdkModulesUsable();
  }

  function flushGameplayState() {
    if (gameplayThrottleTimer !== null) {
      clearTimeout(gameplayThrottleTimer);
      gameplayThrottleTimer = null;
    }
    if (!isSDKReadyForCalls()) return;
    if (desiredGameplay === sentGameplay) return;

    const now = Date.now();
    const elapsed = lastGameplayCallAt > 0 ? (now - lastGameplayCallAt) : GAMEPLAY_THROTTLE_MS;
    if (elapsed < GAMEPLAY_THROTTLE_MS) {
      gameplayThrottleTimer = setTimeout(flushGameplayState, (GAMEPLAY_THROTTLE_MS - elapsed) + 25);
      return;
    }

    sentGameplay = desiredGameplay;
    lastGameplayCallAt = Date.now();
    safeSdkInvoke(() => {
      if (sentGameplay) {
        return global.CrazyGames.SDK.game.gameplayStart();
      }
      return global.CrazyGames.SDK.game.gameplayStop();
    });
  }

  let initSettled = false;
  function markInitFailed() {
    sdkAvailable = false;
    sdkReady = true;
  }
  function markInitOk() {
    sdkAvailable = sdkModulesUsable();
    sdkReady = true;
    if (sdkAvailable) flushGameplayState();
  }

  function initLiveSDK() {
    if (initStarted) return;
    if (!hasLiveSDK()) {
      initStarted = true;
      markInitFailed();
      return;
    }
    initStarted = true;
    sdkAvailable = false;
    sdkReady = false;
    let initFn = null;
    try { initFn = global.CrazyGames.SDK.init; } catch (_) { initFn = null; }
    if (typeof initFn !== "function") {
      markInitFailed();
      return;
    }
    let p;
    try {
      p = initFn.call(global.CrazyGames.SDK);
    } catch (_) {
      markInitFailed();
      return;
    }
    // Promise.resolve adopts thenables; .then/.catch guarantees no unhandled rejection even if init()
    // rejects with a plain object ({ code: ... }).
    Promise.resolve(p).then(() => {
      initSettled = true;
      markInitOk();
    }, () => {
      initSettled = true;
      markInitFailed();
    }).catch(() => {});
    // Safety net: never leave queued gameplay events stuck forever if init() hangs.
    setTimeout(() => {
      if (!initSettled && !sdkReady) markInitFailed();
    }, 15000);
  }

  // Only inject CrazyGames SDK v3 on CrazyGames hosts or ?cg=1; if pre-present (host/test), init safely
  if (hasLiveSDK()) {
    initLiveSDK();
  } else if (shouldInjectSDK() && global.document && global.document.head) {
    try {
      const s = global.document.createElement("script");
      s.src = SDK_URL;
      s.async = true;
      s.onload = () => initLiveSDK();
      s.onerror = () => { sdkAvailable = false; sdkReady = true; };
      global.document.head.appendChild(s);
    } catch (_) {
      sdkAvailable = false;
      sdkReady = true;
    }
  } else {
    sdkAvailable = false;
    sdkReady = true;
  }

  function beginAdLifecycle() {
    adActive = true;
    if (desiredGameplay) CGBridge.gameplayStop();
    safeCall(audioHooks.pauseForAd);
    safeCall(pauseHooks.onAdStart);
  }

  function endAdLifecycle() {
    adActive = false;
    safeCall(audioHooks.resumeAfterAd);
    safeCall(pauseHooks.onAdEnd);
  }

  function isVietnameseUI() {
    try {
      return !!(global.document && global.document.documentElement && global.document.documentElement.lang === "vi");
    } catch (_) {
      return false;
    }
  }

  function showPreviewAdOverlay(adType, onFinished) {
    const doc = global.document;
    if (!doc || !doc.body) {
      beginAdLifecycle();
      setTimeout(() => { endAdLifecycle(); safeCall(onFinished); }, 1200);
      return;
    }

    let overlay = doc.getElementById("cg-ad-overlay");
    if (!overlay) {
      overlay = doc.createElement("div");
      overlay.id = "cg-ad-overlay";
      overlay.innerHTML =
        "<div class='cg-ad-card'>" +
          "<div class='cg-ad-tag' id='cg-ad-tag'>CRAZYGAMES AD PREVIEW</div>" +
          "<div class='cg-ad-title' id='cg-ad-title'>Rewarded Checkpoint Revive</div>" +
          "<div class='cg-ad-sub' id='cg-ad-sub'>Audio paused · Resuming in 1.2s</div>" +
          "<div class='cg-ad-bar'><div class='cg-ad-bar-fill' id='cg-ad-bar-fill'></div></div>" +
        "</div>";
      doc.body.appendChild(overlay);
    }

    const vi = isVietnameseUI();
    const tagEl = doc.getElementById("cg-ad-tag");
    const titleEl = doc.getElementById("cg-ad-title");
    const subEl = doc.getElementById("cg-ad-sub");
    const barFill = doc.getElementById("cg-ad-bar-fill");

    if (tagEl) tagEl.textContent = adType === "rewarded" ? (vi ? "XEM TRƯỚC QUẢNG CÁO THƯỞNG" : "REWARDED AD PREVIEW") : (vi ? "XEM TRƯỚC QUẢNG CÁO" : "MIDGAME AD PREVIEW");
    if (titleEl) titleEl.textContent = adType === "rewarded" ? (vi ? "Hồi sinh tại điểm lưu" : "Checkpoint Revive") : (vi ? "Đang tải lượt chơi mới" : "Preparing Next Run");
    if (subEl) subEl.textContent = vi ? "Đã tạm tắt âm thanh · Sẽ tiếp tục ngay..." : "Audio muted during ad · Resuming shortly...";

    overlay.classList.remove("hidden");
    overlay.style.display = "flex";

    if (barFill) {
      barFill.style.transition = "none";
      barFill.style.width = "0%";
      void barFill.offsetWidth;
      barFill.style.transition = "width 1.2s linear";
      barFill.style.width = "100%";
    }

    beginAdLifecycle();
    setTimeout(() => {
      overlay.classList.add("hidden");
      overlay.style.display = "none";
      endAdLifecycle();
      safeCall(onFinished);
    }, 1200);
  }

  const CGBridge = {
    isAdActive() { return adActive; },
    isSDKReady() { return sdkReady; },
    isSDKAvailable() { return isSDKReadyForCalls(); },
    setAudioHooks(hooks) {
      if (hooks) {
        audioHooks.pauseForAd = hooks.pauseForAd || null;
        audioHooks.resumeAfterAd = hooks.resumeAfterAd || null;
      }
    },
    setPauseHooks(hooks) {
      if (hooks) {
        pauseHooks.onAdStart = hooks.onAdStart || null;
        pauseHooks.onAdEnd = hooks.onAdEnd || null;
      }
    },
    gameplayStart() {
      if (desiredGameplay) return;
      desiredGameplay = true;
      flushGameplayState();
    },
    gameplayStop() {
      if (!desiredGameplay) return;
      desiredGameplay = false;
      flushGameplayState();
    },
    happytime() {
      if (isSDKReadyForCalls()) {
        safeSdkInvoke(() => global.CrazyGames.SDK.game.happytime());
      }
    },
    requestRewardedAd(onReward, onError) {
      if (adActive) return;
      if (isSDKReadyForCalls()) {
        try {
          const p = global.CrazyGames.SDK.ad.requestAd("rewarded", {
            adStarted: () => beginAdLifecycle(),
            adFinished: () => { endAdLifecycle(); safeCall(onReward); },
            adError: (err) => { endAdLifecycle(); safeCall(() => onError && onError(err)); },
          });
          if (p && typeof p.catch === "function") {
            p.catch((err) => { endAdLifecycle(); safeCall(() => onError && onError(err)); });
          }
          return;
        } catch (err) {
          endAdLifecycle();
          safeCall(() => onError && onError(err));
          return;
        }
      }
      showPreviewAdOverlay("rewarded", onReward);
    },
    requestMidgameAd(onDone) {
      if (adActive) { safeCall(onDone); return; }
      if (isSDKReadyForCalls()) {
        try {
          const p = global.CrazyGames.SDK.ad.requestAd("midgame", {
            adStarted: () => beginAdLifecycle(),
            adFinished: () => { endAdLifecycle(); safeCall(onDone); },
            adError: () => { endAdLifecycle(); safeCall(onDone); },
          });
          if (p && typeof p.catch === "function") {
            p.catch(() => { endAdLifecycle(); safeCall(onDone); });
          }
          return;
        } catch (_) {
          endAdLifecycle();
          safeCall(onDone);
          return;
        }
      }
      showPreviewAdOverlay("midgame", onDone);
    },
  };

  global.CGBridge = CGBridge;
})(window);
