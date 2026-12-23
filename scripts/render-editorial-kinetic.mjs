// scripts/render-editorial-kinetic.mjs - Motor Editorial Kinetic 30s para GitHub Actions Worker
import { execFileSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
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

export async function renderEditorialKinetic({
  repoRoot,
  tmpDir,
  chromium,
  storyboard,
  jobId,
  localVoicePath = null,
}) {
  const width = 1080;
  const height = 1920;
  const fps = 30;
  const duration = Number(storyboard?.duration || 30);
  const voiceName = storyboard?.voice || 'es-DO-EmilioNeural';
  const voiceRate = storyboard?.voiceRate || '+16%';
  const voiceText = String(storyboard?.voiceoverSpeech || storyboard?.voiceover || '').trim();
  const rootHz = Number(storyboard?.bedRootHz || 110);

  // 1. Voiceover: reuse downloaded file OR synthesize Dominican neural voice with edge-tts
  let voiceFile = localVoicePath && fs.existsSync(localVoicePath) ? localVoicePath : null;
  if (!voiceFile && voiceText) {
    const synthPath = path.join(tmpDir, 'ek_voice.mp3');
    try {
      execFileSync('edge-tts', [
        '--voice', voiceName,
        `--rate=${voiceRate}`,
        '--text', voiceText,
        '--write-media', synthPath,
      ], { stdio: 'inherit' });
      if (fs.existsSync(synthPath)) voiceFile = synthPath;
    } catch (e) {
      console.warn('[EK Worker] edge-tts no disponible o falló:', e.message);
    }
  }
  const voiceDuration = voiceFile ? probeDuration(voiceFile) : Math.max(4, duration - 1.5);
  console.log(`[EK Worker] Voice duration: ${voiceDuration.toFixed(2)}s / Video: ${duration}s`);

  // 2. Ambient music + transition SFX bed (deterministic, zero copyright)
  const bedFile = path.join(tmpDir, 'ek_bed.wav');
  const bedScript = path.join(repoRoot, 'scripts', 'gen_ek_bed.py');
  let hasBed = false;
  if (fs.existsSync(bedScript)) {
    try {
      execFileSync('python3', [
        bedScript,
        bedFile,
        String(duration),
        String((storyboard?.scenes || []).length || 10),
        String(rootHz),
      ], { stdio: 'inherit' });
      hasBed = fs.existsSync(bedFile);
    } catch (e) {
      console.warn('[EK Worker] gen_ek_bed.py falló:', e.message);
    }
  }

  // 3. Build runnable HTML with injected storyboard
  const enginePath = path.join(repoRoot, 'prompt-motion-engine.html');
  const engineHtml = await fs.promises.readFile(enginePath, 'utf8');
  const injectedSb = {
    ...storyboard,
    duration,
    voiceDuration: Math.min(duration - 0.3, Math.max(3, voiceDuration)),
  };
  const runHtmlPath = path.join(tmpDir, 'ek_run.html');
  const finalHtml = engineHtml.replace(
    '<script>',
    `<script>\nwindow.__MANUAL_SEEK__ = true;\nwindow.__STORYBOARD__ = ${JSON.stringify(injectedSb)};\n`
  );
  await fs.promises.writeFile(runHtmlPath, finalHtml, 'utf8');

  // 4. Launch Chromium and pipe frame-exact 1080x1920 PNGs to FFmpeg
  const finalMp4Path = path.join(tmpDir, `nakkio_2dclip_${jobId || Date.now()}.mp4`);
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => console.warn('[EK PageError]', e.message));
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
        '[1:a]aresample=44100,volume=1.35,adelay=200|200,apad[v];[2:a]aresample=44100,volume=0.40[b];[v][b]amix=inputs=2:duration=longest:dropout_transition=0,alimiter=limit=0.95[aout]',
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
    console.log(`[EK Worker] Rendering ${totalFrames} frames (${width}x${height} @ ${fps}fps)...`);
    const t0 = Date.now();
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate((sec) => window.__seek(sec), t);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i % 150 === 0 || i === totalFrames - 1) {
        console.log(`[EK Worker] Frame ${i + 1}/${totalFrames} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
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

  return { mp4Path: finalMp4Path, durationSec: duration, width, height };
}
