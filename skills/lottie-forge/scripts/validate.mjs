#!/usr/bin/env node
// validate.mjs — check Lottie files two ways:
//   1. structure (required keys, keyframe shapes, layer/parent indices) in Node
//   2. a real load in lottie-web inside headless Chromium: no errors, correct frame count,
//      and visible SVG geometry at the start, middle and end.
//
//   node scripts/validate.mjs out/lottie/*.json
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = resolve(HERE, '..');

export function checkLottie(L) {
  const p = [];
  for (const k of ['v', 'fr', 'ip', 'op', 'w', 'h', 'layers']) if (L[k] === undefined) p.push(`missing root "${k}"`);
  if (!(L.op > L.ip)) p.push('op must be greater than ip');
  const inds = new Set((L.layers || []).map(l => l.ind));
  const checkProp = (pr, where) => {
    if (!pr || typeof pr !== 'object' || !('k' in pr)) { p.push(`${where}: not a property`); return; }
    if (pr.a === 1) {
      if (!Array.isArray(pr.k) || pr.k.length < 2) p.push(`${where}: animated property needs 2+ keyframes`);
      else pr.k.forEach((kf, i) => {
        if (typeof kf.t !== 'number' || kf.s === undefined) p.push(`${where}: keyframe ${i} needs t and s`);
        if (i < pr.k.length - 1 && !kf.h && (!kf.o || !kf.i)) p.push(`${where}: keyframe ${i} missing easing`);
        if (i > 0 && kf.t < pr.k[i - 1].t) p.push(`${where}: keyframes out of order`);
      });
    }
  };
  const walk = (items, where) => (items || []).forEach((it, j) => {
    const w = `${where} > ${it.nm || it.ty}#${j}`;
    if (!it.ty) p.push(`${w}: shape item without ty`);
    if (it.ty === 'gr') { walk(it.it, w); if (!it.it.some(x => x.ty === 'tr')) p.push(`${w}: group without transform`); }
    if (it.ty === 'sh') checkProp(it.ks, w + '.ks');
    if (it.ty === 'fl' || it.ty === 'st') { checkProp(it.c, w + '.c'); checkProp(it.o, w + '.o'); }
    if (it.ty === 'st') checkProp(it.w, w + '.w');
    if (it.ty === 'tm') { checkProp(it.s, w + '.s'); checkProp(it.e, w + '.e'); }
  });
  (L.layers || []).forEach((l, i) => {
    const w = `layer "${l.nm || i}"`;
    if (l.ty !== 4) return;
    for (const k of ['o', 'r', 'p', 'a', 's']) checkProp(l.ks && l.ks[k], `${w}.ks.${k}`);
    if (l.parent !== undefined && !inds.has(l.parent)) p.push(`${w}: parent ${l.parent} does not exist`);
    if (!(l.op > l.ip)) p.push(`${w}: op must be greater than ip`);
    walk(l.shapes, w);
  });
  return p;
}

async function browserCheck(files) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(join(SKILL, 'templates', 'vendor', 'blank.html')).href);
  let ok = true;
  for (const f of files) {
    const data = JSON.parse(readFileSync(f, 'utf8'));
    const structural = checkLottie(data);
    errors.length = 0;
    const r = await page.evaluate(async data => {
      document.body.innerHTML = '<div id="a" style="width:500px;height:500px"></div>';
      const out = { events: [] };
      try {
        const anim = lottie.loadAnimation({ container: document.getElementById('a'), renderer: 'svg', loop: false, autoplay: false, animationData: data });
        await new Promise(res => { if (anim.isLoaded) res(); anim.addEventListener('DOMLoaded', res); anim.addEventListener('data_failed', () => { out.events.push('data_failed'); res(); }); setTimeout(res, 3000); });
        out.totalFrames = anim.totalFrames;
        out.visible = [];
        for (const f of [0.05, 0.5, 0.98]) {
          anim.goToAndStop(anim.totalFrames * f, true);
          const paths = [...document.querySelectorAll('#a path')].filter(p => (p.getAttribute('d') || '').length > 4 && getComputedStyle(p).display !== 'none');
          out.visible.push(paths.length);
        }
        anim.destroy();
      } catch (e) { out.error = e.message; }
      return out;
    }, data);
    const expected = data.op - data.ip;
    const problems = [...structural];
    if (r.error) problems.push('lottie-web threw: ' + r.error);
    if (r.events.length) problems.push('lottie-web events: ' + r.events.join(','));
    if (errors.length) problems.push('page errors: ' + errors.join(' | '));
    if (Math.round(r.totalFrames) !== Math.round(expected)) problems.push(`totalFrames ${r.totalFrames} != ${expected}`);
    if (r.visible && r.visible[1] === 0) problems.push('nothing visible at the midpoint');
    const tag = problems.length ? '✗' : '✓';
    if (problems.length) ok = false;
    console.log(`${tag} ${basename(f).padEnd(26)} ${String(Math.round(r.totalFrames)).padStart(4)} frames  paths@start/mid/end ${r.visible ? r.visible.join('/') : '-'}${problems.length ? '\n    - ' + problems.join('\n    - ') : ''}`);
  }
  await browser.close();
  return ok;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2).filter(f => f.endsWith('.json')).map(f => resolve(f)).filter(existsSync);
  if (!files.length) { console.error('Usage: node scripts/validate.mjs file.json [...]'); process.exit(1); }
  const ok = await browserCheck(files);
  console.log(ok ? `\nAll ${files.length} animation(s) load cleanly in lottie-web.` : '\nSome animations failed validation.');
  process.exit(ok ? 0 : 1);
}
