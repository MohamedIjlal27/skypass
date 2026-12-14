// Collects the performance KPIs and fails when one is over budget, so regressions break CI rather than a dashboard.
// Needs a prior `nx build api mobile`. Writes docs/kpis/kpis.json and docs/kpis/index.html.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGETS = {
  initialBundleGzipKb: 300,
  totalJsGzipKb: 400,
  apiHealthP95Ms: 50,
};

const gzipKb = (file) => gzipSync(readFileSync(file)).length / 1024;

function bundleSizes() {
  const dir = 'dist/apps/mobile/browser';
  const js = readdirSync(dir).filter((f) => f.endsWith('.js'));
  const sizes = Object.fromEntries(js.map((f) => [f, gzipKb(join(dir, f))]));
  const initial =
    readFileSync(join(dir, 'index.html'), 'utf8')
      .match(/(?:src|href)="([^"]+\.js)"/g)
      ?.map((m) => m.slice(m.indexOf('"') + 1, -1)) ?? [];
  return {
    initialBundleGzipKb: initial.reduce((sum, f) => sum + (sizes[f] ?? 0), 0),
    totalJsGzipKb: Object.values(sizes).reduce((a, b) => a + b, 0),
  };
}

const percentile = (sorted, p) =>
  sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];

async function apiLatency() {
  const port = 3999;
  const api = spawn('node', ['dist/apps/api/main.js'], {
    env: { ...process.env, PORT: String(port), AUTH_ISSUER: 'http://localhost:1/none' },
    stdio: 'ignore',
  });
  try {
    const url = `http://localhost:${port}/api/health`;
    for (let i = 0; i < 50; i++) {
      if (
        await fetch(url).then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const times = [];
    for (let i = 0; i < 200; i++) {
      const start = performance.now();
      await fetch(url);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return { apiHealthP50Ms: percentile(times, 50), apiHealthP95Ms: percentile(times, 95) };
  } finally {
    api.kill();
  }
}

const measured = { ...bundleSizes(), ...(await apiLatency()) };
const rows = Object.entries(BUDGETS).map(([key, budget]) => ({
  key,
  value: Number(measured[key].toFixed(1)),
  budget,
  ok: measured[key] <= budget,
}));
const report = { collectedAt: new Date().toISOString(), measured, rows };
writeFileSync('docs/kpis/kpis.json', JSON.stringify(report, null, 2) + '\n');
writeFileSync(
  'docs/kpis/index.html',
  `<!doctype html><meta charset="utf-8"><title>SkyPass KPIs</title>
<style>body{font:16px system-ui;margin:2rem;max-width:42rem}td,th{padding:.4rem .8rem;text-align:start;border-bottom:1px solid #ccc}.ok{color:#0a6b2d}.bad{color:#b00020;font-weight:600}</style>
<h1>Performance KPIs</h1><p>Collected ${report.collectedAt}</p>
<table><tr><th>KPI</th><th>Measured</th><th>Budget</th><th>Status</th></tr>
${rows.map((r) => `<tr><td>${r.key}</td><td>${r.value}</td><td>${r.budget}</td><td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'within budget' : 'OVER BUDGET'}</td></tr>`).join('\n')}
</table>`,
);
console.table(rows);
process.exit(rows.every((r) => r.ok) ? 0 : 1);
