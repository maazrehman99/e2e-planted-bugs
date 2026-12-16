// Turns results/runs.jsonl into results/summary.md: for each planted bug, how often each check failed.
// A check that fails when there is NO bug is a false alarm (flake); one that passes when there IS a bug missed it.
import { readFileSync, writeFileSync } from 'node:fs';

const rows = readFileSync('results/runs.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const key = (r, kind, name) => `${r.scenario}.${kind}.${name}`;
const table = new Map(); // fault -> check -> {fail, pass, blocked}
for (const r of rows) {
  for (const kind of ['did', 'said']) {
    for (const [name, v] of Object.entries(r[kind])) {
      const f = (table.get(r.fault) ?? table.set(r.fault, new Map()).get(r.fault));
      const c = f.get(key(r, kind, name)) ?? { pass: 0, fail: 0, blocked: 0 };
      c[v.result] += 1;
      f.set(key(r, kind, name), c);
    }
  }
}
const checks = [...new Set([...table.values()].flatMap((m) => [...m.keys()]))].sort();
const faults = [...table.keys()].sort((a, b) => (a === 'none' ? -1 : b === 'none' ? 1 : a.localeCompare(b)));
let md = '# What each check caught\n\nCells: failed / runs that reached a verdict (blocked runs left out). Row `none` = no planted bug, so any failure there is a false alarm.\n\n';
md += '| planted bug | ' + checks.join(' | ') + ' |\n|' + ' --- |'.repeat(checks.length + 1) + '\n';
for (const f of faults) {
  md += `| ${f} | ` + checks.map((c) => { const v = table.get(f).get(c); return v ? `${v.fail}/${v.pass + v.fail}${v.blocked ? ` (+${v.blocked} blocked)` : ''}` : '–'; }).join(' | ') + ' |\n';
}
writeFileSync('results/summary.md', md);
console.log(md);
