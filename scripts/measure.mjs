// Runs every scenario RUNS times for each planted bug (and with no bug), one e2e run at a time,
// and appends one line per scenario to results/runs.jsonl. Then: node scripts/summarize.mjs
//
//   node scripts/measure.mjs            # 5 runs x all faults
//   RUNS=20 FAULTS=none,stale-context node scripts/measure.mjs
//
// Needs the model settings in .env.local and the app on http://localhost:3000 with ALLOW_FAULTS=1
// (e2e starts it for you if it isn't running).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';

const RUNS = Number(process.env.RUNS ?? 5);
const ALL = ['none', 'phantom-write', 'share-as-total', 'double-write', 'stale-context', 'no-scope-rule'];
const FAULTS = (process.env.FAULTS ?? ALL.join(',')).split(',').filter(Boolean);
const PAUSE_MS = Number(process.env.PAUSE_MS ?? 15_000); // free-tier rate limits: leave room between runs

mkdirSync('results', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (let run = 1; run <= RUNS; run++) {
  for (const fault of FAULTS) {
    const started = Date.now();
    const r = spawnSync('npx', ['e2e', 'run', 'measure/'], {
      env: { ...process.env, MEASURE: '1', FAULT: fault, RUN: String(run) },
      encoding: 'utf8',
    });
    // The judge's own model use for this e2e run, from e2e's report.
    let judge = null;
    if (existsSync('.e2e/report.json')) {
      try {
        judge = extractUsage(JSON.parse(readFileSync('.e2e/report.json', 'utf8')));
      } catch {}
    }
    appendFileSync('results/e2e-runs.jsonl', JSON.stringify({ run, fault, exit: r.status, seconds: (Date.now() - started) / 1000, judge }) + '\n');
    console.log(`run ${run}/${RUNS} ${fault.padEnd(15)} exit ${r.status} ${((Date.now() - started) / 1000).toFixed(0)}s`);
    await sleep(PAUSE_MS);
  }
}

// The judge's model use for one e2e run, from the totals e2e computes (report.json, e2e 0.26.1).
// (Per-call token objects appear at both step and test level, so summing them double-counts.)
function extractUsage(report) {
  const u = report.run?.usage ?? {};
  return { modelTokens: u.modelTokens ?? 0, cachedTokens: u.modelCachedTokens ?? 0, maxCallsInStep: u.maxModelCallsInStep ?? 0 };
}
