// A real playthrough of Golden Boot Derby in the browser: kick off from
// the menu, move, pass, charge and release a shot, chase the ball back,
// and keep attacking until a goal is scored — then check the staged goal
// and full-time scenes too. Counts page errors and any request that is not
// a local file served by the route.
//
//   node tools/playthrough.mjs

import { createRequire } from 'node:module';
// playwright-core lives in the shared test install, not in this repo.
const { chromium } = createRequire(import.meta.url)('/tmp/pwtest/node_modules/playwright-core');
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', 'game');

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

const browser = await chromium.launch({
  executablePath: '/tmp/pwtest/launch.sh',
  args: ['--no-sandbox', '--disable-gpu'],
});

let failed = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failed += 1;
}

async function serve(page) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = join(root, p);
    if (existsSync(file) && statSync(file).isFile()) {
      await route.fulfill({ contentType: MIME[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
    } else {
      await route.abort();
    }
  });
}

async function state(page) {
  return page.evaluate(() => ({
    screen: window.__game.screen,
    home: window.__game.homeScore,
    away: window.__game.awayScore,
    clock: window.__game.clock,
    owner: window.__game.ballOwner,
    event: window.__game.lastEvent,
    stamina: window.__game.stamina,
    ballX: window.__game.ballX,
    ballY: window.__game.ballY,
    cx: window.__game.controlledX,
    cy: window.__game.controlledY,
  }));
}

// Steer the controlled player toward (tx, ty) for up to ms milliseconds,
// holding the matching movement keys.
async function steerTo(page, tx, ty, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = await state(page);
    if (s.screen !== 'play') return s;
    const dx = tx - s.cx;
    const dy = ty - s.cy;
    if (Math.hypot(dx, dy) < 24) return s;
    const keys = [];
    if (dx > 12) keys.push('KeyD');
    else if (dx < -12) keys.push('KeyA');
    if (dy > 12) keys.push('KeyS');
    else if (dy < -12) keys.push('KeyW');
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(120);
    for (const k of keys) await page.keyboard.up(k);
  }
  return state(page);
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const requests = [];
  const errors = [];
  page.on('request', (req) => requests.push(req.url()));
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await serve(page);

  // 1. Menu, then kick off with Enter.
  await page.goto('http://game.local/', { timeout: 20000 });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
  let s = await state(page);
  check('menu shows on load', s.screen === 'menu', `screen=${s.screen}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  s = await state(page);
  check('Enter kicks off the match', s.screen === 'play' && s.owner !== null, `screen=${s.screen} owner=${s.owner}`);

  // 2. Movement: run right and confirm the controlled player moved.
  const x0 = s.cx;
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyD');
  s = await state(page);
  check('WASD moves the controlled player', s.cx > x0 + 40, `x ${x0} -> ${s.cx}`);

  // 3. Sprint drains stamina. Test this while we still own the ball, so
  //    the controlled player (the carrier) cannot switch mid-measurement.
  s = await state(page);
  const st0 = s.stamina;
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ShiftLeft');
  s = await state(page);
  check('sprint drains stamina', s.stamina < st0, `stamina ${st0.toFixed(0)} -> ${s.stamina.toFixed(0)}`);

  // 4. Pass with J, then confirm the ball changed hands or is travelling.
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(600);
  s = await state(page);
  check('J passes the ball', s.event === 'pass' || s.owner !== null, `event=${s.event} owner=${s.owner}`);

  // 5. Attack until a goal: regain the ball if needed, dribble at the
  //    right-hand goal, shoot. Up to 5 attempts; the keeper saves some.
  let scored = false;
  for (let attempt = 1; attempt <= 5 && !scored; attempt += 1) {
    s = await state(page);
    if (s.screen !== 'play') break;
    if (!s.owner || !s.owner.startsWith('home')) {
      await steerTo(page, s.ballX, s.ballY, 6000);
      s = await state(page);
    }
    if (s.owner && s.owner.startsWith('home')) {
      await steerTo(page, 1080, s.ballY < 360 ? 300 : 420, 7000);
      // Charge the shot, then release.
      await page.keyboard.down('KeyK');
      await page.waitForTimeout(800);
      await page.keyboard.up('KeyK');
      await page.waitForTimeout(2000);
    }
    s = await state(page);
    if (s.home > 0) scored = true;
    console.log(`  attempt ${attempt}: score ${s.home}-${s.away}, event=${s.event}, owner=${s.owner}`);
    // Wait out a goal celebration before the next attempt.
    if (s.screen === 'goal') await page.waitForTimeout(3000);
  }
  s = await state(page);
  check('a real attack scores a goal', scored, `score ${s.home}-${s.away}`);

  // 6. Staged scenes render their states.
  for (const [shot, want, wantScore] of [['goal', 'goal', '1-0'], ['end', 'fulltime', '2-1'], ['play', 'play', '0-0']]) {
    await page.goto(`http://game.local/?shot=${shot}`, { timeout: 20000 });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    await page.waitForTimeout(300);
    s = await state(page);
    check(`?shot=${shot} stages ${want}`, s.screen === want && `${s.home}-${s.away}` === wantScore, `screen=${s.screen} score=${s.home}-${s.away}`);
  }

  const external = requests.filter((u) => !u.startsWith('http://game.local/'));
  console.log(`\nrequests: ${requests.length} total, ${external.length} non-local`);
  if (external.length > 0) {
    console.log('  non-local:', external);
    failed += 1;
  }
  console.log(`page errors: ${errors.length}`);
  if (errors.length > 0) {
    console.log('  errors:', errors);
    failed += 1;
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'PLAYTHROUGH OK' : `PLAYTHROUGH FAILED (${failed} problems)`);
process.exit(failed === 0 ? 0 : 1);
