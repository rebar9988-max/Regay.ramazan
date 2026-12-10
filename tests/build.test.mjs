import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
test('build inlines engine and app scripts parse', () => {
  execFileSync('node', ['scripts/build.mjs']);
  const html = fs.readFileSync('dist/app.html', 'utf8');
  assert.ok(html.includes('RRPrayer') && !html.includes('@inline'));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  for (const s of scripts) new Function(s); // throws on syntax error
  for (const fn of ['openDrawer', 'openFavorites', 'openAbout', 'shareApp', 'toggleTheme', 'undoTasbih', 'toggleQuranAudio', 'setQuranReciter', 'openQuranReader', 'togglePrayerDone', 'setKhatmahPlan', 'checkPrayerAlerts', 'openMonthlyModal']) assert.ok(html.includes('function ' + fn), fn);
  assert.strictEqual((html.match(/function toggleAdhanAlert\(/g) || []).length, 1, 'single toggleAdhanAlert');
});
test('worker allows the new sync keys', () => {
  const w = fs.readFileSync('src/worker.js', 'utf8');
  for (const k of ['prayer_log', 'khatmah_plan', 'quran_last', 'asr_school']) assert.ok(w.includes(k), k);
});
test('no emoji or cartoon glyph icons in the app', () => {
  const html = fs.readFileSync('src/app.html', 'utf8');
  const m = html.match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{25A0}-\u{25FF}]/gu) || [];
  assert.deepStrictEqual(m, [], 'emoji/symbol glyphs: ' + m.join(' '));
});
test('no decorative animations', () => {
  const html = fs.readFileSync('src/app.html', 'utf8');
  for (const a of ['cxIn .', 'animation: fadeIn', 'animation:rrSectionIn']) assert.ok(!html.includes(a) || html.includes('animation:none!important'), a);
});
test('wird data: every item sourced, counts positive, no emoji in wird files', () => {
  const g = {}; new Function('window', fs.readFileSync('src/wird-data.js', 'utf8'))(g);
  const W = g.RR_WIRD; assert.ok(W.items.length >= 60);
  const cats = new Set(W.items.map(i => i.c)); for (const c of 'mepnwtsd') assert.ok(cats.has(c), c);
  for (const it of W.items) {
    assert.ok(Number.isInteger(it.n) && it.n > 0, it.id);
    assert.ok(it.ar || (it.q && it.q.split('|').every(k => W.q[k])), it.id);
    assert.ok(it.h ? W.he[it.h] : it.note, it.id + ' needs a source');
    assert.ok(it.tk && it.ta, it.id);
  }
  for (const f of ['src/wird.js', 'src/wird-data.js']) assert.deepStrictEqual(fs.readFileSync(f, 'utf8').match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{25A0}-\u{25FF}]/gu) || [], [], f);
  assert.ok(fs.readFileSync('src/app.html', 'utf8').includes('<!-- @inline src/wird.js -->'));
});
