import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Advance the stage on a frame clock, independent of the worker's screen recorder.
export async function renderEditorial(page, durations, output) {
  const fps = process.env.CLIP_EDITORIAL_FPS === '60' ? 60 : 30;
  const marks = await page.evaluate(async ({ durations, fps }) => {
    await document.fonts.load('700 48px ReelSans');
    const config = window.currentConfig;
    const theme = document.querySelector('.reel-theme');
    if (theme) await theme.decode().catch(() => theme.remove());
    const icons = config.scenes.filter(s => s.graphicType === 'editorial_flow')
      .flatMap(s => [s.card1,s.card2,s.card3]).map(reelIcon).filter(Boolean);
    await Promise.allSettled(icons.map(icon => icon.decode()));
    let cursor = 0;
    return config.scenes.map((scene, sceneIndex) => {
      const raw = Number(durations[sceneIndex]);
      const ms = Number.isFinite(raw) && raw > 0
        ? Math.max(2500, Math.min(16000, raw < 100 ? raw * 1000 : raw))
        : getSceneDurationMs(scene);
      const startFrame = Math.round(cursor*fps/1000);
      cursor += ms;
      const endFrame = Math.round(cursor*fps/1000);
      const durationMs = (endFrame-startFrame)*1000/fps;
      return { sceneIndex, startFrame, endFrame, durationMs, startMs: Math.round(startFrame*1000/fps),
        beatOffsetsMs: getStageBeatFractions(scene, durationMs).map(f => Math.round(f*durationMs)) };
    });
  }, { durations, fps });
  const session = await page.context().newCDPSession(page);
  const proc = spawn('ffmpeg', ['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-threads','3',
    '-preset','veryfast','-crf','16',output], { stdio:['pipe','ignore','inherit'], windowsHide:true });
  const completed = new Promise(resolve => proc.once('close', resolve));
  let failure;
  proc.stdin.on('error', error => { failure = error; });
  proc.on('error', error => { failure = error; });
  try {
    for (const mark of marks) {
      await page.evaluate(async ({sceneIndex, durationMs}) => {
        renderScene(sceneIndex, {durationMs, offline:true, manual:true});
        const theme = document.querySelector('.reel-theme');
        if (theme && theme.src && !theme.complete) await theme.decode().catch(() => {});
      }, mark);
      for (let frame=mark.startFrame; frame<mark.endFrame; frame++) {
        if (failure) throw failure;
        await page.evaluate(ms => document.querySelector('#vector-graphic-stage canvas').seek(ms),
          (frame-mark.startFrame)*1000/fps);
        const {data} = await session.send('Page.captureScreenshot',{format:'jpeg',quality:96});
        if (failure) throw failure;
        if (!proc.stdin.write(Buffer.from(data,'base64'))) await once(proc.stdin,'drain');
      }
    }
    proc.stdin.end();
    const code = await completed;
    if (code !== 0) throw Error('FFmpeg no pudo codificar el video editorial: '+code);
    return {marks, totalMs: marks.at(-1).endFrame*1000/fps};
  } finally {
    if (proc.exitCode === null) proc.kill();
    await session.detach();
  }
}
