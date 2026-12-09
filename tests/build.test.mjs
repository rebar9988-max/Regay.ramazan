import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
test('build inlines engine and app scripts parse', () => {
  execFileSync('node', ['scripts/build.mjs']);
  const html = fs.readFileSync('dist/app.html', 'utf8');
  assert.ok(html.includes('RRPrayer') && !html.includes('@inline'));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  for (const s of scripts) new Function(s); // throws on syntax error
  for (const fn of ['openQuranReader', 'togglePrayerDone', 'setKhatmahPlan', 'checkPrayerAlerts', 'openMonthlyModal']) assert.ok(html.includes('function ' + fn), fn);
  assert.strictEqual((html.match(/function toggleAdhanAlert\(/g) || []).length, 1, 'single toggleAdhanAlert');
});
test('worker allows the new sync keys', () => {
  const w = fs.readFileSync('src/worker.js', 'utf8');
  for (const k of ['prayer_log', 'khatmah_plan', 'quran_last', 'asr_school']) assert.ok(w.includes(k), k);
});
