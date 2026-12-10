// pnpm demo:media: retake the demo GIFs and the trailer in docs/images. It records one whole
// tour (pnpm demo:drive mission flights assistant --frames) from a fresh demo instance, then cuts
// it at the tour's markers with ffmpeg (on PATH):
//
//   mission.gif    the mission, from goal to landing (top of the README)
//   demo.gif       the flights: Recent, a saved launch, a card, the Git view
//   assistant.gif  the Assistant: what needs me, and a start it asks about first
//   trailer.mp4    all of it
//
// Look at every file before committing it. Run `pnpm build` first.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_PORT, demoRunning } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const images = path.resolve(here, '..', '..', 'docs', 'images');

// Where each clip starts and ends: the first marker that starts with the text (null: the edge).
const CLIPS = [
  { file: 'mission.gif', from: null, to: 'The board:', width: 880 },
  { file: 'demo.gif', from: 'The board:', to: 'The Assistant,', width: 1100 },
  { file: 'assistant.gif', from: 'The Assistant,', to: null, width: 1100 },
];
const GIF_FPS = 10;

if (await demoRunning(DEMO_PORT)) {
  console.error('Stop pnpm demo first: the recording needs a fresh instance of its own.');
  process.exit(1);
}
const work = mkdtempSync(path.join(os.tmpdir(), 'fd-media-'));
try {
  execFileSync(
    process.execPath,
    [path.join(here, 'drive.mjs'), 'mission', 'flights', 'assistant', '--frames', work],
    { stdio: 'inherit' },
  );
  const frames = JSON.parse(readFileSync(path.join(work, 'frames.json'), 'utf8'));
  const markers = JSON.parse(readFileSync(path.join(work, 'markers.json'), 'utf8'));
  const at = (label) => {
    if (label === null) return null;
    const m = markers.find((x) => x.label.startsWith(label));
    if (!m) throw new Error(`No marker starts with "${label}".`);
    return m.t;
  };

  /** An ffmpeg concat list of the frames from `from` to `to` (seconds, null for the edge). */
  function list(name, from, to) {
    const shown = frames.filter(
      (f) => (from === null || f.at >= from) && (to === null || f.at < to),
    );
    if (shown.length === 0) throw new Error(`No frames for ${name}.`);
    const lines = shown.map((f, i) => {
      const next = shown[i + 1]?.at ?? f.at + 2;
      return `file 'frames/${f.name}'\nduration ${Math.max(0.01, next - f.at).toFixed(3)}`;
    });
    lines.push(`file 'frames/${shown.at(-1).name}'`);
    const file = path.join(work, `${name}.txt`);
    writeFileSync(file, `${lines.join('\n')}\n`);
    return file;
  }
  const ffmpeg = (...args) =>
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
      stdio: 'inherit',
    });
  const saved = (file) => {
    const mb = statSync(path.join(images, file)).size / 1024 / 1024;
    console.log(`saved docs/images/${file} (${mb.toFixed(1)} MB)`);
  };

  for (const clip of CLIPS) {
    const input = list(clip.file, at(clip.from), at(clip.to));
    ffmpeg(
      ...['-f', 'concat', '-safe', '0', '-i', input],
      '-vf',
      `fps=${GIF_FPS},scale=${clip.width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
      path.join(images, clip.file),
    );
    saved(clip.file);
  }
  ffmpeg(
    ...['-f', 'concat', '-safe', '0', '-i', list('trailer', null, null)],
    ...['-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '26', '-preset', 'slow'],
    ...['-movflags', '+faststart'],
    path.join(images, 'trailer.mp4'),
  );
  saved('trailer.mp4');
} finally {
  rmSync(work, { recursive: true, force: true });
}
