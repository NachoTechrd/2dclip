// js/render-headless.js - Controlador de reproducción limpia para worker 1080p y previsualización embebida
(function () {
  let headlessTimers = [];
  let headlessRafId = null;
  let activeSceneDurationMs = 4200;

  function clearHeadlessTimers() {
    headlessTimers.forEach((id) => clearTimeout(id));
    headlessTimers = [];
    if (headlessRafId) {
      cancelAnimationFrame(headlessRafId);
      headlessRafId = null;
    }
  }

  function collectImageUrlsFromConfig(cfg) {
    const urls = [];
    if (cfg?.logoUrl) urls.push(cfg.logoUrl);
    if (cfg?.productImageUrl) urls.push(cfg.productImageUrl);
    if (cfg?.themeUrl) urls.push(cfg.themeUrl);
    (cfg?.scenes || []).forEach((sc) => {
      if (sc?.customBgUrl) urls.push(sc.customBgUrl);
      if (sc?.graphicType === 'presenter_desk') urls.push(getSceneClipUrl(sc.screenImage));
      if (sc?.overlayImg1) urls.push(normalizeAssetPath(sc.overlayImg1));
      if (sc?.overlayImg2) urls.push(normalizeAssetPath(sc.overlayImg2));
    });
    return [...new Set(urls.filter((u) => typeof u === 'string' && u.trim()))];
  }

  function preloadImageUrl(url) {
    return new Promise((resolve) => {
      const img = new Image();
      const timer = setTimeout(() => resolve(false), 8000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(true);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(false);
      };
      img.src = url;
    });
  }

  function applyAspectClass(aspectRatio) {
    const stage = document.getElementById('video-stage');
    if (!stage) return;
    stage.classList.remove('aspect-9-16', 'aspect-1-1', 'aspect-16-9', 'aspect-4-5');
    if (aspectRatio === '1:1' || aspectRatio === '1-1') {
      stage.classList.add('aspect-1-1');
    } else if (aspectRatio === '4:5' || aspectRatio === '4-5') {
      stage.classList.add('aspect-4-5');
    } else if (aspectRatio === '16:9' || aspectRatio === '16-9') {
      stage.classList.add('aspect-16-9');
    } else {
      stage.classList.add('aspect-9-16');
    }
  }

  function scheduleSceneBeats(scene, beatOffsetsMs, audio) {
    beatOffsetsMs.forEach((offset, index) => {
      if (index === 0) return;
      headlessTimers.push(setTimeout(() => {
        setStageBeat(index + 1, scene);
        if (audio) playCustomOrSynthSFX(index === 1 ? scene.sfxBeat2 : scene.sfxBeat3, index + 1);
      }, offset));
    });
  }

  function animateProgressLoop(sceneIndex, durationMs) {
    const startTs = performance.now();
    const progEl = document.getElementById(`prog-bar-${sceneIndex}`);

    function step() {
      const elapsed = performance.now() - startTs;
      const pct = Math.max(0, Math.min(100, (elapsed / Math.max(400, durationMs)) * 100));
      if (progEl) progEl.style.width = `${pct.toFixed(1)}%`;
      if (elapsed < durationMs) {
        headlessRafId = requestAnimationFrame(step);
      }
    }
    headlessRafId = requestAnimationFrame(step);
  }

  async function loadProject(config) {
    if (!config || !Array.isArray(config.scenes) || config.scenes.length === 0) {
      throw new Error('Configuración de escenas inválida en render headless.');
    }

    // Desactivar síntesis de voz del navegador y audio WebAudio si ffmpeg mezclará el audio limpio
    if (typeof ttsEnabled !== 'undefined') ttsEnabled = false;
    window.ttsEnabled = false;
    if (typeof sfxEnabled !== 'undefined') sfxEnabled = false;
    window.sfxEnabled = false;
    if (typeof bgmEnabled !== 'undefined') bgmEnabled = false;
    window.bgmEnabled = false;
    if (typeof isPlaying !== 'undefined') isPlaying = true;
    window.isPlaying = true;
    window.isCleanRecordingActive = true;

    const prepared = JSON.parse(JSON.stringify(config));
    if (prepared.productImageUrl && !((prepared.motionStyle === 'editorial' || prepared.motionStyle === 'saas_pro') && prepared.scenes.every(ReelMotion.supports))) {
      const showcaseIdx = prepared.scenes.findIndex((s) =>
        ['editorial_image', 'product_showcase', 'saas_3d_product_fanout'].includes(s.graphicType)
      );
      if (showcaseIdx >= 0) {
        const showcase = prepared.scenes[showcaseIdx];
        if (!showcase.overlayImg2) showcase.overlayImg2 = prepared.productImageUrl;
        if (showcase.graphicType === 'product_showcase') showcase.graphicType = 'editorial_image';
      } else {
        const insertPresenterIdx = prepared.scenes.findIndex(
          (s) => s.graphicType === 'presenter_desk' && s.camera === 'insert'
        );
        const presenterFallbackIdx = prepared.scenes.findIndex((s) => s.graphicType === 'presenter_desk');
        if (insertPresenterIdx >= 0 || presenterFallbackIdx >= 0) {
          const target = prepared.scenes[insertPresenterIdx >= 0 ? insertPresenterIdx : presenterFallbackIdx];
          if (!target.screenImage) target.screenImage = prepared.productImageUrl;
        } else if (prepared.scenes[0]) {
          if (!prepared.scenes[0].overlayImg2) prepared.scenes[0].overlayImg2 = prepared.productImageUrl;
        }
      }
    }

    if (typeof currentConfig !== 'undefined') currentConfig = prepared;
    window.currentConfig = prepared;
    applyAspectClass(prepared.aspectRatio || '9:16');

    const urls = collectImageUrlsFromConfig(prepared);
    await Promise.all([
      Promise.all(urls.map(preloadImageUrl)),
      (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(),
    ]);

    window.renderScene(0, { durationMs: getSceneDurationMs(prepared.scenes[0]), offline: true });
    clearWordTimers();
    return {
      sceneCount: prepared.scenes.length,
      aspectRatio: prepared.aspectRatio || '9:16',
    };
  }

  function playSceneAt(sceneIndex, durationMsOverride, { audio = false } = {}) {
    clearHeadlessTimers();
    const scenes = (window.currentConfig && window.currentConfig.scenes) || [];
    const sc = scenes[sceneIndex];
    if (!sc) return 0;

    const override = Number(durationMsOverride);
    activeSceneDurationMs = Number.isFinite(override) && override > 0
      ? Math.max(2500, Math.min(16000, override < 100 ? override * 1000 : override))
      : getSceneDurationMs(sc);

    if (typeof isPlaying !== 'undefined') isPlaying = true;
    window.isPlaying = true;
    window.renderScene(sceneIndex, { durationMs: activeSceneDurationMs, offline: !audio });
    scheduleSceneBeats(sc, getStageBeatFractions(sc, activeSceneDurationMs).map((fraction) => Math.round(fraction * activeSceneDurationMs)), audio);
    animateProgressLoop(sceneIndex, activeSceneDurationMs);

    return activeSceneDurationMs;
  }

  async function playEntireSequence(durationsMsList, options) {
    const scenes = (window.currentConfig && window.currentConfig.scenes) || [];
    const marks = [];
    const t0 = performance.now();
    let deadline = t0;

    for (let i = 0; i < scenes.length; i++) {
      const customMs = Array.isArray(durationsMsList) ? durationsMsList[i] : undefined;
      const startMs = Math.round(performance.now() - t0);
      const durMs = playSceneAt(i, customMs, options);
      const beatOffsetsMs = getStageBeatFractions(scenes[i], durMs).map((fraction) => Math.round(fraction * durMs));
      marks.push({ sceneIndex: i, startMs, durationMs: durMs, beatOffsetsMs });
      // Keep one deadline for the sequence so rendering time does not accumulate between scenes.
      deadline += durMs;
      await new Promise((r) => setTimeout(r, Math.max(0,deadline - performance.now())));
    }

    clearHeadlessTimers();
    document.getElementById('stage-clip-video').pause();
    if (options?.audio) stopVoicePlayback();
    return {
      totalMs: Math.round(performance.now() - t0),
      marks,
    };
  }

  window.__2DCLIP_HEADLESS__ = {
    loadProject,
    playSceneAt,
    playEntireSequence,
  };

  const requestedDemo = new URLSearchParams(window.location.search).get('demo');
  const demo = requestedDemo === 'presenter_workshop' ? 'luna' : requestedDemo;
  if (demo && !Object.hasOwn(TEMPLATES, demo)) window.location.replace('/historias');
  if (Object.hasOwn(TEMPLATES, demo)) {
    const playButton = document.getElementById('demo-play');
    loadProject(TEMPLATES[demo]).then(() => {
      document.getElementById('video-stage').setAttribute('data-film-paused', '');
      playButton.hidden = false;
      playButton.addEventListener('click', async () => {
        playButton.disabled = true;
        try {
          unlockSpeechAudio();
          ttsEnabled = true;
          sfxEnabled = true;
          sfxVolume = 0.38;
          playButton.textContent = 'Preparando voz…';
          await preloadAllSceneVoices();
          const durations = window.currentConfig.scenes.map(scene => scene.duration);
          playButton.hidden = true;
          await playEntireSequence(durations, { audio: true });
        } finally {
          document.getElementById('video-stage').setAttribute('data-film-paused', '');
          playButton.textContent = 'Volver a reproducir';
          playButton.hidden = false;
          playButton.disabled = false;
        }
      });
    }).catch((err) => console.error('[2DCLIP_HEADLESS] Error cargando la demo:', err));
  }

  window.addEventListener('message', async (ev) => {
    const data = ev?.data;
    if (!data || data.type !== '2DCLIP_LOAD_AND_PLAY') return;
    try {
      await loadProject(data.config);
      await playEntireSequence(data.durationsMs);
    } catch (err) {
      console.error('[2DCLIP_HEADLESS] Error:', err);
    }
  });
})();

