// pnpm logs: read the detailed trace (docs/SPEC.md, Detailed logging, #406) as a timeline.
//
//   pnpm logs                         the newest run, every event
//   pnpm logs --flight <id>           one flight's events (any id: --mission, --card, --id)
//   pnpm logs --c flights             one part of the app (flights, hooks, http, ws, cards, tools...)
//   pnpm logs --since 10m             from 10 minutes ago (or 2h, or an ISO time)
//   pnpm logs --level info            only events at info (or debug)
//   pnpm logs --run all               every run kept, not only the newest
//   pnpm logs --dir <folder>          another logs folder; FD_PROFILE=dev reads the dev app's
//
// It only reads. The trace is in %APPDATA%\FlightDirector\logs\trace-<run start>.jsonl.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LEVELS = ['info', 'debug', 'trace'];
const ID_FLAGS = { flight: 'flightId', mission: 'missionId', card: 'cardId' };

/** The command line as filters: --name value pairs. */
export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z]+)$/.exec(argv[i]);
    if (m && argv[i + 1] !== undefined) out[m[1]] = argv[++i];
  }
  return out;
}

/** "10m", "2h", or a date, as ms since epoch. */
export function sinceMs(text, now = Date.now()) {
  const m = /^(\d+)([mh])$/.exec(text);
  if (m) return now - Number(m[1]) * (m[2] === 'h' ? 3_600_000 : 60_000);
  return Date.parse(text);
}

/** Whether a trace line passes the filters. */
export function matches(line, f, now = Date.now()) {
  const ids = line.id ?? {};
  for (const [flag, key] of Object.entries(ID_FLAGS)) {
    if (f[flag] && ids[key] !== f[flag]) return false;
  }
  if (f.id && !Object.values(ids).includes(f.id)) return false;
  if (f.c && line.c !== f.c) return false;
  if (f.level && LEVELS.indexOf(line.lvl) > LEVELS.indexOf(f.level)) return false;
  if (f.since && line.t < sinceMs(f.since, now)) return false;
  return true;
}

/** One event as a timeline line: time, level, where, what, its ids, and its data. */
export function formatLine(line) {
  const time = new Date(line.t).toISOString().slice(11, 23);
  const ids = Object.entries(line.id ?? {}).map(([k, v]) => `${k}=${v}`);
  const parts = [time, line.lvl.padEnd(5), line.proc.padEnd(8), line.c, line.e, ...ids];
  if (line.d !== undefined) parts.push(JSON.stringify(line.d));
  return parts.join(' ');
}

const TRACE = /^trace-(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d)(?:\.(\d+))?\.jsonl$/;

function logsDir(f) {
  if (f.dir) return f.dir;
  const appData = process.env.APPDATA ?? '';
  const name = process.env.FD_PROFILE
    ? `FlightDirector-${process.env.FD_PROFILE}`
    : 'FlightDirector';
  return path.join(appData, name, 'logs');
}

function main() {
  const f = parseArgs(process.argv.slice(2));
  const dir = logsDir(f);
  let files;
  try {
    files = readdirSync(dir).filter((n) => TRACE.test(n));
  } catch {
    console.error(`No logs folder at ${dir}.`);
    process.exit(1);
  }
  if (files.length === 0) {
    console.error(`No trace in ${dir}. Turn on detailed logging in Settings, Logs.`);
    process.exit(1);
  }
  const runOf = (n) => TRACE.exec(n)[1];
  const partOf = (n) => Number(TRACE.exec(n)[2] ?? 0);
  const runs = [...new Set(files.map(runOf))].sort();
  const wanted = f.run === 'all' ? runs : [f.run && f.run !== 'latest' ? f.run : runs.at(-1)];
  const chosen = files
    .filter((n) => wanted.includes(runOf(n)))
    .sort((a, b) => runOf(a).localeCompare(runOf(b)) || partOf(a) - partOf(b));
  let shown = 0;
  for (const name of chosen) {
    if (f.run === 'all') console.log(`--- ${name}`);
    for (const text of readFileSync(path.join(dir, name), 'utf8').split('\n')) {
      if (!text.trim()) continue;
      let line;
      try {
        line = JSON.parse(text);
      } catch {
        continue;
      }
      if (!matches(line, f)) continue;
      console.log(formatLine(line));
      shown++;
    }
  }
  if (shown === 0) console.error('No event matches.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
