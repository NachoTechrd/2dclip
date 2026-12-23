// scripts/render-motion-lab-cloud.mjs - Motor real Motion Lab (48 escenas, 24 subtítulos, 20 transiciones) para GitHub Actions
import { execFileSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { pathToFileURL } from 'url';

function probeDuration(filePath) {
  try {
    const out = execFileSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ], { encoding: 'utf8' });
    const d = Number(String(out).trim());
    return Number.isFinite(d) && d > 0 ? d : 0;
  } catch {
    return 0;
  }
}

function loadMotionLabData(repoRoot) {
  const filePath = path.join(repoRoot, 'js', 'motion-lab-data.js');
  const code = fs.readFileSync(filePath, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.window.MOTION_LAB_DATA;
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fillTokens(html, sc, brandFallback) {
  const map = {
    eyebrow: sc.eyebrow || brandFallback.eyebrow || '',
    headline: sc.headline || brandFallback.headline || '',
    subline: sc.subline || brandFallback.subline || '',
    metric: sc.metric || brandFallback.metric || '',
    item1: sc.item1 || '',
    item2: sc.item2 || '',
    item3: sc.item3 || '',
    cta: sc.cta || brandFallback.cta || '',
  };
  return String(html || '').replace(/\{\{(\w+)\}\}/g, (_, k) => esc(map[k] ?? ''));
}

export async function renderMotionLabCloud({
  repoRoot,
  tmpDir,
  chromium,
  storyboard,
  jobId,
  localVoicePath = null,
}) {
  const data = loadMotionLabData(repoRoot);
  if (!data || !Array.isArray(data.scenes) || data.scenes.length === 0) {
    throw new Error('No se pudo cargar js/motion-lab-data.js');
  }

  const sceneMap = new Map(data.scenes.map((s) => [s.id, s]));
  const subMap = new Map((data.subtitles || []).map((s) => [s.id, s]));
  const trList = (data.transitions || []).map((t) => t.id);

  // Logical canvas 540x960 at deviceScaleFactor=2 -> crisp 1080x1920 MP4
  const logicalW = 540;
  const logicalH = 960;
  const fps = 30;
  const duration = Number(storyboard?.duration || 30);
  const voiceName = storyboard?.voice || 'es-DO-EmilioNeural';
  const voiceRate = storyboard?.voiceRate || '+18%';
  const voiceText = String(storyboard?.voiceoverSpeech || storyboard?.voiceover || '').trim();
  const rootHz = Number(storyboard?.bedRootHz || 110);

  // 1. Voiceover (Dominican neural via edge-tts)
  let voiceFile = localVoicePath && fs.existsSync(localVoicePath) ? localVoicePath : null;
  if (!voiceFile && voiceText) {
    const synthPath = path.join(tmpDir, 'ml_voice.mp3');
    try {
      execFileSync('edge-tts', [
        '--voice', voiceName,
        `--rate=${voiceRate}`,
        '--text', voiceText,
        '--write-media', synthPath,
      ], { stdio: 'inherit' });
      if (fs.existsSync(synthPath)) voiceFile = synthPath;
    } catch (e) {
      console.warn('[ML Worker] edge-tts falló:', e.message);
    }
  }
  const voiceDuration = voiceFile ? probeDuration(voiceFile) : Math.max(4, duration - 1.5);
  console.log(`[ML Worker] Voice duration: ${voiceDuration.toFixed(2)}s / Video: ${duration}s`);

  // 2. Ambient music + transition SFX bed
  const reqScenes = Array.isArray(storyboard?.scenes) && storyboard.scenes.length > 0
    ? storyboard.scenes
    : [{ sceneId: 'kinetic_stack', headline: storyboard?.brand || 'NAKKIO' }];
  const sceneCount = reqScenes.length;
  const sceneDur = duration / sceneCount;

  const bedFile = path.join(tmpDir, 'ml_bed.wav');
  const bedScript = path.join(repoRoot, 'scripts', 'gen_ek_bed.py');
  let hasBed = false;
  if (fs.existsSync(bedScript)) {
    try {
      execFileSync('python3', [
        bedScript,
        bedFile,
        String(duration),
        String(sceneCount),
        String(rootHz),
      ], { stdio: 'inherit' });
      hasBed = fs.existsSync(bedFile);
    } catch (e) {
      console.warn('[ML Worker] gen_ek_bed.py falló:', e.message);
    }
  }

  // 3. Collect unique CSS for chosen scenes + subtitle + transitions
  const palette = storyboard?.palette || {};
  const bg = palette.bg || '#0a0f1d';
  const surface = palette.surface || '#131d36';
  const ink = palette.ink || '#f8fafc';
  const muted = palette.muted || '#94a3b8';
  const accent = palette.accent || storyboard?.accent || '#2563eb';
  const accent2 = palette.accent2 || storyboard?.secondary || '#06b6d4';

  const chosenSub = subMap.get(storyboard?.subtitleStyle) || subMap.get('karaoke_pill') || { id: 'karaoke_pill', css: '' };
  const usedCss = new Set();
  const sceneHtmlBlocks = [];

  reqScenes.forEach((sc, idx) => {
    const def = sceneMap.get(sc.sceneId) || sceneMap.get('kinetic_stack') || data.scenes[idx % data.scenes.length];
    if (def.css) usedCss.add(def.css);
    const trId = sc.transition || trList[(idx * 3 + (storyboard?.transitionSeed || 0)) % Math.max(1, trList.length)] || 'blur_zoom';
    const trDef = (data.transitions || []).find((t) => t.id === trId);
    if (trDef?.css) usedCss.add(trDef.css);

    const inner = fillTokens(def.html, sc, {
      eyebrow: storyboard?.brand || 'NAKKIO',
      headline: storyboard?.title || '',
      subline: storyboard?.domain || '',
      cta: storyboard?.cta || storyboard?.domain || '',
    });
    sceneHtmlBlocks.push(
      `<div class="ml-layer" data-idx="${idx}" data-tr="${esc(trId)}">${inner}</div>`
    );
  });

  // 4. Build display word timings for TOP safe-zone karaoke subtitles
  const words = String(storyboard?.voiceover || '').trim().split(/\s+/).filter(Boolean);
  const weights = words.map((w) => Math.max(2, w.length + (/[.,!?]$/.test(w) ? 4 : 0)));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const voiceEnd = Math.min(duration - 0.3, Math.max(3, voiceDuration));
  const wordStarts = [];
  let acc = 0.2;
  for (let i = 0; i < words.length; i++) {
    wordStarts.push(acc);
    acc += (weights[i] / totalW) * Math.max(3, voiceEnd - 0.3);
  }

  const runHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap');
:root {
  --ml-bg: ${bg};
  --ml-surface: ${surface};
  --ml-ink: ${ink};
  --ml-muted: ${muted};
  --ml-accent: ${accent};
  --ml-accent-2: ${accent2};
  --ml-font-display: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --ml-font-body: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --ml-speed: 1;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: ${logicalW}px; height: ${logicalH}px; overflow: hidden;
  background: var(--ml-bg); color: var(--ml-ink);
  font-family: var(--ml-font-body);
  -webkit-font-smoothing: antialiased;
}
.stage { position: relative; width: ${logicalW}px; height: ${logicalH}px; overflow: hidden; }
.ml-layer {
  position: absolute; inset: 0; width: 100%; height: 100%;
  opacity: 0; pointer-events: none; overflow: hidden;
  padding-top: 96px; /* make room for TOP safe-zone subtitles */
  background: var(--ml-bg);
}
.ml-layer > div { width: 100% !important; height: 100% !important; padding-top: 26px !important; padding-bottom: 58px !important; }
.top-progress {
  position: absolute; top: 0; left: 0; height: 4px; width: 0%;
  background: linear-gradient(90deg, var(--ml-accent), var(--ml-accent-2));
  z-index: 95;
}
.top-sub-wrap {
  position: absolute; top: 44px; left: 24px; right: 24px; z-index: 90;
  display: flex; justify-content: center; pointer-events: none;
}
.top-sub-pill {
  background: rgba(8, 12, 22, 0.86);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255,255,255,0.16);
  border-radius: 14px;
  padding: 9px 16px;
  max-width: 492px;
  min-height: 44px;
  display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 7px;
  box-shadow: 0 12px 26px rgba(0,0,0,0.32);
}
.top-sub-pill .w { font-size: 18px; font-weight: 800; color: rgba(255,255,255,0.48); line-height: 1.15; letter-spacing: -0.015em; }
.top-sub-pill .w.on { color: #ffffff; }
.top-sub-pill .w.now { color: #0b0d12; background: #fde047; padding: 1px 6px; border-radius: 6px; display: inline-block; transform: scale(1.06); }
.top-sub-pill.style-marker_yellow .w.now { background: #fde047; color: #0b0d12; transform: rotate(-1.5deg) scale(1.08); }
.top-sub-pill.style-glass_caption { background: rgba(255,255,255,0.92); border-color: rgba(15,23,42,0.12); }
.top-sub-pill.style-glass_caption .w { color: rgba(15,23,42,0.42); }
.top-sub-pill.style-glass_caption .w.on { color: #0f172a; }
.top-sub-pill.style-glass_caption .w.now { background: var(--ml-accent); color: #ffffff; }
.brand-chip {
  position: absolute; bottom: 26px; left: 50%; transform: translateX(-50%);
  z-index: 85; padding: 5px 14px; border-radius: 999px;
  background: rgba(8,12,22,0.72); border: 1px solid rgba(255,255,255,0.16);
  color: rgba(255,255,255,0.9); font-size: 10px; font-weight: 700; letter-spacing: 0.12em;
  text-transform: uppercase; white-space: nowrap;
}
.scene-badge {
  position: absolute; top: 18px; right: 20px; z-index: 88;
  font-family: 'JetBrains Mono', monospace; font-size: 9px; font-weight: 700;
  letter-spacing: 0.1em; color: var(--ml-muted); text-transform: uppercase;
}
${Array.from(usedCss).join('\n')}
${chosenSub.css || ''}
</style>
</head>
<body>
<div class="stage">
  <div class="top-progress" id="topProg"></div>
  <div class="scene-badge" id="sceneBadge">01/${String(sceneCount).padStart(2, '0')}</div>
  ${sceneHtmlBlocks.join('\n')}
  <div class="top-sub-wrap"><div class="top-sub-pill style-${esc(chosenSub.id)}" id="topSub"></div></div>
  <div class="brand-chip">${esc(storyboard?.footer || `${storyboard?.brand || ''} · ${storyboard?.domain || ''}`)}</div>
</div>
<script>
const DURATION = ${duration};
const SCENE_DUR = ${sceneDur};
const SCENE_COUNT = ${sceneCount};
const WORDS = ${JSON.stringify(words)};
const WORD_STARTS = ${JSON.stringify(wordStarts)};
const SCENE_IDS = ${JSON.stringify(reqScenes.map((s) => s.sceneId || ''))};
const layers = Array.from(document.querySelectorAll('.ml-layer'));
let activeIdx = -1;

window.__setTime = function(t) {
  const ct = Math.max(0, Math.min(DURATION, t));
  document.getElementById('topProg').style.width = ((ct / DURATION) * 100).toFixed(2) + '%';

  const idx = Math.min(SCENE_COUNT - 1, Math.floor(ct / SCENE_DUR));
  const localT = ct - idx * SCENE_DUR;

  if (idx !== activeIdx) {
    layers.forEach((el, i) => {
      el.style.opacity = i === idx ? '1' : '0';
      el.style.zIndex = i === idx ? '10' : '1';
      if (i === idx) {
        // Restart CSS animations cleanly when entering scene
        el.querySelectorAll('*').forEach((n) => {
          n.style.animation = 'none';
        });
        void el.offsetWidth;
        el.querySelectorAll('*').forEach((n) => {
          n.style.animation = '';
        });
        el.style.transform = 'none';
      }
    });
    activeIdx = idx;
    document.getElementById('sceneBadge').textContent =
      String(idx + 1).padStart(2, '0') + '/' + String(SCENE_COUNT).padStart(2, '0') + ' · ' + (SCENE_IDS[idx] || '');
  }

  // Smooth deterministic seek of all active CSS animations inside current scene
  const curLayer = layers[idx];
  if (curLayer) {
    const enterP = Math.min(1, localT / 0.42);
    const ease = 1 - Math.pow(1 - enterP, 3);
    const exitP = localT > SCENE_DUR - 0.25 ? Math.min(1, (localT - (SCENE_DUR - 0.25)) / 0.25) : 0;
    curLayer.style.opacity = String(Math.max(0.08, ease * (1 - exitP * 0.55)));
    curLayer.style.transform = 'translateY(' + ((1 - ease) * 18 - exitP * 10).toFixed(1) + 'px) scale(' + (0.97 + ease * 0.03 + exitP * 0.02).toFixed(3) + ')';

    // Drive Web Animations API to exact local time
    if (document.getAnimations) {
      for (const anim of document.getAnimations({ subtree: true })) {
        try {
          if (curLayer.contains(anim.effect?.target)) {
            anim.pause();
            anim.currentTime = localT * 1000;
          }
        } catch {}
      }
    }
  }

  // TOP safe-zone word-by-word karaoke subtitles (max 6 words per window)
  if (WORDS.length > 0) {
    let wIdx = 0;
    for (let i = 0; i < WORD_STARTS.length; i++) {
      if (ct >= WORD_STARTS[i]) wIdx = i;
      else break;
    }
    const winStart = Math.floor(wIdx / 6) * 6;
    const slice = WORDS.slice(winStart, winStart + 6);
    document.getElementById('topSub').innerHTML = slice.map((w, k) => {
      const gi = winStart + k;
      const cls = gi === wIdx ? 'w now' : gi < wIdx ? 'w on' : 'w';
      return '<span class="' + cls + '">' + w.replace(/&/g,'&amp;').replace(/</g,'&lt;') + '</span>';
    }).join('');
  }
};
window.__setTime(0);
</script>
</body>
</html>`;

  const runHtmlPath = path.join(tmpDir, 'ml_run.html');
  await fs.promises.writeFile(runHtmlPath, runHtml, 'utf8');

  // 5. Render via Playwright Chromium (2x DPR -> crisp 1080x1920) piped to FFmpeg
  const finalMp4Path = path.join(tmpDir, `nakkio_2dclip_${jobId || Date.now()}.mp4`);
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: logicalW, height: logicalH },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => console.warn('[ML PageError]', e.message));
    await page.goto(pathToFileURL(runHtmlPath).href, { waitUntil: 'networkidle', timeout: 45000 });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });

    const ffArgs = ['-y', '-f', 'image2pipe', '-vcodec', 'png', '-r', String(fps), '-i', '-'];
    if (voiceFile && hasBed) {
      ffArgs.push(
        '-i', voiceFile,
        '-i', bedFile,
        '-filter_complex',
        '[1:a]aresample=44100,volume=1.35,adelay=200|200,apad[v];[2:a]aresample=44100,volume=0.38[b];[v][b]amix=inputs=2:duration=longest:dropout_transition=0,alimiter=limit=0.95[aout]',
        '-map', '0:v',
        '-map', '[aout]',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-t', String(duration),
      );
    } else if (voiceFile) {
      ffArgs.push('-i', voiceFile, '-af', 'aresample=44100,adelay=200|200,apad', '-c:a', 'aac', '-b:a', '192k', '-t', String(duration));
    } else if (hasBed) {
      ffArgs.push('-i', bedFile, '-af', 'aresample=44100', '-c:a', 'aac', '-b:a', '192k', '-t', String(duration));
    } else {
      ffArgs.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '128k', '-t', String(duration));
    }

    ffArgs.push(
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      finalMp4Path,
    );

    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });

    const totalFrames = Math.round(duration * fps);
    console.log(`[ML Worker] Rendering ${totalFrames} frames (1080x1920 @ ${fps}fps) with ${sceneCount} UNIQUE Motion Lab scenes...`);
    const t0 = Date.now();
    for (let i = 0; i < totalFrames; i++) {
      await page.evaluate((sec) => window.__setTime(sec), i / fps);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i % 150 === 0 || i === totalFrames - 1) {
        console.log(`[ML Worker] Frame ${i + 1}/${totalFrames} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }

    ff.stdin.end();
    const exitCode = await new Promise((res) => ff.on('close', res));
    if (exitCode !== 0) {
      throw new Error(`FFmpeg salió con código ${exitCode}: ${ffErr.slice(-500)}`);
    }
    await context.close();
  } finally {
    await browser.close().catch(() => {});
  }

  return { mp4Path: finalMp4Path, durationSec: duration, width: 1080, height: 1920 };
}
