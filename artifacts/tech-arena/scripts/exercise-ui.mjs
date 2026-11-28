const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const appUrl = process.env.ARENA_URL ?? 'http://127.0.0.1:5173/';
const appPort = new URL(appUrl).port;
const debugPort = 9222;

import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const profile = mkdtempSync(path.join(tmpdir(), 'arena-edge-'));
const edge = spawn(
  edgePath,
  [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    '--window-size=390,640',
    appUrl,
  ],
  { stdio: 'ignore' },
);

let ws;
try {
  let target;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const pages = await response.json();
      const pagesWithSocket = pages.filter((page) => page.type === 'page' && page.webSocketDebuggerUrl);
      target = pagesWithSocket.find((page) => page.url.includes(appPort)) ?? pagesWithSocket[0];
      if (target && !target.url.includes(appPort) && attempt < 20) target = undefined;
      if (target) break;
    } catch {
      // Edge is still starting.
    }
    await sleep(250);
  }
  if (!target) throw new Error('Edge did not open a debuggable page');
  console.log('attached', target.url);

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let messageId = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const payload = JSON.parse(event.data);
    if (payload.id && pending.has(payload.id)) {
      pending.get(payload.id)(payload);
      pending.delete(payload.id);
    }
  });

  function send(method, params = {}) {
    const id = ++messageId;
    return new Promise((resolve, reject) => {
      pending.set(id, (payload) => {
        if (payload.error) reject(new Error(`${method}: ${payload.error.message}`));
        else resolve(payload.result);
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      const details = result.exceptionDetails;
      throw new Error(details.exception?.description || details.text || 'page script failed');
    }
    return result.result.value;
  }

  async function waitFor(expression, label) {
    const started = Date.now();
    while (Date.now() - started < 6000) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await sleep(40);
    }
    const body = await evaluate(`(() => ({
      href: location.href,
      text: document.body ? document.body.innerText.slice(0, 500) : '',
      html: document.documentElement ? document.documentElement.outerHTML.slice(0, 1500) : '',
    }))()`);
    throw new Error(`Timed out waiting for ${label}\n${JSON.stringify(body)}`);
  }

  function click(testId) {
    return evaluate(`
      (() => {
        const node = document.querySelector('[data-testid="${testId}"]');
        if (!node) return false;
        node.click();
        return true;
      })()
    `);
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: appUrl });
  await waitFor("document.querySelector('[data-testid=screen-welcome]')", 'welcome');
  if (!(await evaluate("document.querySelector('[data-testid=button-start-game]').disabled"))) {
    throw new Error('Start should be disabled before a name is entered');
  }

  if (!(await click('button-open-instructions'))) throw new Error('instructions button missing');
  await waitFor("document.querySelector('[data-testid=screen-instructions]')", 'instructions');
  const guide = await evaluate("document.querySelector('[data-testid=screen-instructions]').innerText");
  if (!guide.includes('1 إلى 4')) throw new Error('instructions do not mention the keyboard');
  if (!(await click('button-instructions-back'))) throw new Error('instructions back missing');
  await waitFor("document.querySelector('[data-testid=screen-welcome]')", 'welcome again');

  await evaluate(`
    (() => {
      const input = document.querySelector('#player-name');
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setValue.call(input, 'ليان');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return input.value;
    })()
  `);
  await waitFor("!document.querySelector('[data-testid=button-start-game]').disabled", 'start enabled');
  if (!(await click('button-start-game'))) throw new Error('could not start');
  await waitFor("document.querySelector('[data-testid=screen-challenge]')", 'training challenge');

  let sawNext = false;
  let sawResultsLabel = false;
  for (let step = 0; step < 4; step += 1) {
    if (await evaluate("!!document.querySelector('[data-testid=screen-results]')")) break;
    await waitFor("document.querySelector('[data-testid=button-answer-0]')", `answer ${step}`);
    if (!(await click('button-answer-0'))) throw new Error('answer button missing');
    await waitFor("document.querySelector('[data-testid=challenge-feedback]')", `feedback ${step}`);
    const label = await evaluate("document.querySelector('[data-testid=button-next-challenge]')?.innerText || ''");
    if (label.includes('التحدي التالي')) sawNext = true;
    if (label.includes('عرض النتائج')) sawResultsLabel = true;
    if (!(await click('button-next-challenge'))) throw new Error('next button missing');
  }
  if (!sawNext || !sawResultsLabel) {
    throw new Error(`training buttons were next=${sawNext} results=${sawResultsLabel}`);
  }
  await waitFor("document.querySelector('[data-testid=text-practice-note]')", 'training summary');
  const note = await evaluate("document.querySelector('[data-testid=text-practice-note]').innerText");
  if (!note.includes('لا يغيّر نقاطك')) throw new Error(`unexpected training note: ${note}`);
  if (!(await click('button-replay-region'))) throw new Error('training replay missing');
  await waitFor("document.querySelector('[data-testid=screen-challenge]')", 'replayed training');
  const replayTitle = await evaluate("document.querySelector('.arena-brand')?.innerText || ''");
  if (!replayTitle.includes('التدريب')) throw new Error(`replay did not return to training: ${replayTitle}`);
  if (!(await click('button-exit-challenge'))) throw new Error('could not leave replayed training');
  await waitFor("document.querySelector('[data-testid=screen-map]')", 'map');

  const wheels = await evaluate("document.querySelector('[data-testid=status-region-wheels]').innerText");
  const electronics = await evaluate("document.querySelector('[data-testid=status-region-electronics]').innerText");
  const hearts = await evaluate("document.querySelector('[data-testid=text-player-hearts]').innerText");
  if (!wheels.includes('متاحة')) throw new Error(`wheels status: ${wheels}`);
  if (!electronics.includes('مغلقة')) throw new Error(`electronics status: ${electronics}`);
  if (hearts.trim() !== '5') throw new Error(`expected 5 hearts on the map, saw ${hearts}`);
  if (!(await click('button-open-leaderboard'))) throw new Error('leaderboard button missing');
  await waitFor("document.querySelector('[data-testid=dialog-leaderboard]')", 'empty leaderboard');
  if (!(await evaluate("!!document.querySelector('[data-testid=empty-leaderboard]')"))) {
    throw new Error('training created a leaderboard row');
  }
  if (!(await click('button-close-leaderboard'))) throw new Error('could not close the empty leaderboard');
  await waitFor("!document.querySelector('[data-testid=dialog-leaderboard]')", 'leaderboard closed');
  const scroll = await evaluate(`
    (() => {
      const button = document.querySelector('[data-testid=button-reset-progress]');
      button.scrollIntoView({ block: 'center' });
      const rect = button.getBoundingClientRect();
      return {
        overflowY: getComputedStyle(document.querySelector('.arena')).overflowY,
        pageTaller: document.documentElement.scrollHeight > window.innerHeight,
        buttonTop: rect.top,
        buttonBottom: rect.bottom,
        viewport: window.innerHeight,
      };
    })()
  `);
  if (scroll.overflowY === 'hidden') throw new Error('the map still clips overflow');
  if (!scroll.pageTaller) throw new Error(`short window did not overflow: ${JSON.stringify(scroll)}`);
  if (scroll.buttonTop < 0 || scroll.buttonBottom > scroll.viewport + 1) {
    throw new Error(`reset button is outside the viewport after scroll: ${JSON.stringify(scroll)}`);
  }

  if (!(await click('button-region-wheels'))) throw new Error('region button missing');
  await waitFor("document.querySelector('[data-testid=screen-challenge]')", 'region challenge');
  if (!(await click('button-tool-hint'))) throw new Error('hint button missing');
  await waitFor("document.querySelector('[data-testid=text-challenge-hint]')", 'hint text');

  let sawWrong = false;
  for (let step = 0; step < 5 && !sawWrong; step += 1) {
    const choice = step % 3;
    if (!(await click(`button-answer-${choice}`))) throw new Error('region answer missing');
    await waitFor("document.querySelector('[data-testid=challenge-feedback]')", `region feedback ${step}`);
    sawWrong = await evaluate("!!document.querySelector('.arena-option.is-wrong')");
    if (!sawWrong && step < 4) {
      if (!(await click('button-next-challenge'))) throw new Error('region next missing');
      await waitFor("!document.querySelector('[data-testid=challenge-feedback]')", 'next region question');
    }
  }
  if (!sawWrong) throw new Error('did not see a gentle wrong-answer state');
  if (!(await click('button-exit-challenge'))) throw new Error('exit missing');
  await waitFor("document.querySelector('[data-testid=screen-map]')", 'map after exit');
  if ((await evaluate("document.querySelector('[data-testid=text-player-hearts]').innerText")).trim() !== '5') {
    throw new Error('hearts were not refilled after leaving a round');
  }

  if (!(await click('button-region-wheels'))) throw new Error('could not re-enter the region');
  await waitFor("document.querySelector('[data-testid=button-tool-hint]')", 'hint count');
  const hintLabel = await evaluate("document.querySelector('[data-testid=button-tool-hint]').innerText");
  if (!hintLabel.includes('×2')) throw new Error(`spent hint was not kept: ${hintLabel}`);
  if (!(await click('button-exit-challenge'))) throw new Error('second exit missing');
  await waitFor("document.querySelector('[data-testid=screen-map]')", 'map before settings');

  if (!(await click('button-open-settings'))) throw new Error('settings missing');
  await waitFor("document.querySelector('[data-testid=screen-settings]')", 'settings');
  if ((await evaluate("document.querySelector('[data-testid=switch-sound]').getAttribute('aria-checked')")) !== 'true') {
    throw new Error('sound should start on');
  }
  if (!(await click('switch-sound'))) throw new Error('sound switch missing');
  await waitFor("document.querySelector('[data-testid=switch-sound]').getAttribute('aria-checked') === 'false'", 'sound off');
  if (!(await click('button-settings-done'))) throw new Error('settings done missing');
  await waitFor("document.querySelector('[data-testid=screen-map]')", 'map after settings');

  if (!(await click('button-reset-progress'))) throw new Error('reset missing');
  await waitFor("document.querySelector('[data-testid=dialog-confirm-map-reset]')", 'reset dialog');
  if (!(await click('button-cancel-map-reset'))) throw new Error('cancel reset missing');
  await waitFor("!document.querySelector('[data-testid=dialog-confirm-map-reset]')", 'dialog closed');
  if (!(await evaluate("!!document.querySelector('[data-testid=screen-map]')"))) {
    throw new Error('canceling reset left the map');
  }

  await send('Page.reload', { ignoreCache: true });
  await waitFor("document.querySelector('[data-testid=screen-map]')", 'reloaded map');
  const saved = await evaluate('JSON.parse(localStorage.getItem("tech-arena-grade6-progress-v1"))');
  if (saved.player.name !== 'ليان') throw new Error(`saved name was ${saved.player.name}`);
  if (saved.soundOn !== false) throw new Error('sound setting was not saved');
  if (saved.player.resources.hint !== 2) throw new Error(`hint count was not saved: ${saved.player.resources.hint}`);
  const reloadedName = await evaluate("document.querySelector('[data-testid=screen-map] h1')?.innerText || ''");
  if (!reloadedName.includes('ليان')) throw new Error(`reload did not keep the map greeting: ${reloadedName}`);

  await evaluate(`
    (() => {
      const save = JSON.parse(localStorage.getItem('tech-arena-grade6-progress-v1'));
      save.screen = 'welcome';
      localStorage.setItem('tech-arena-grade6-progress-v1', JSON.stringify(save));
      return save.screen;
    })()
  `);
  await send('Page.reload', { ignoreCache: true });
  await waitFor("document.querySelector('[data-testid=button-continue-game]')", 'saved continue');
  if (!(await click('button-start-game'))) throw new Error('fresh start missing');
  await waitFor("document.querySelector('[data-testid=dialog-confirm-fresh-start]')", 'overwrite confirm');
  if (!(await click('button-cancel-fresh-start'))) throw new Error('cancel overwrite missing');
  await waitFor("!document.querySelector('[data-testid=dialog-confirm-fresh-start]')", 'overwrite closed');
  if (!(await click('button-continue-game'))) throw new Error('continue missing');
  await waitFor("document.querySelector('[data-testid=screen-map]')", 'continued map');
  const continuedName = await evaluate("document.querySelector('[data-testid=screen-map] h1')?.innerText || ''");
  if (!continuedName.includes('ليان')) throw new Error(`continued map did not greet ليان: ${continuedName}`);

  if (!(await click('button-region-wheels'))) throw new Error('could not open a region to score');
  await waitFor("document.querySelector('[data-testid=screen-challenge]')", 'scoring challenge');
  for (let step = 0; step < 6; step += 1) {
    if (await evaluate("!!document.querySelector('[data-testid=screen-results]')")) break;
    await waitFor("document.querySelector('[data-testid=button-answer-0]')", `scoring answer ${step}`);
    if (!(await click('button-answer-0'))) throw new Error('scoring answer missing');
    await waitFor("document.querySelector('[data-testid=challenge-feedback]')", `scoring feedback ${step}`);
    if (!(await click('button-next-challenge'))) throw new Error('scoring next missing');
  }
  await waitFor("document.querySelector('[data-testid=screen-results]')", 'scored results');
  const scoredPoints = (await evaluate("document.querySelector('[data-testid=text-result-score]')?.innerText || ''")).trim();
  if (!(await click('button-open-leaderboard'))) throw new Error('results leaderboard missing');
  await waitFor("document.querySelector('[data-testid=leaderboard-name-0]')", 'leaderboard row');
  const rowName = await evaluate("document.querySelector('[data-testid=leaderboard-name-0]').innerText");
  const rowScore = await evaluate("document.querySelector('[data-testid=leaderboard-score-0]').innerText");
  const rowRegions = await evaluate("document.querySelector('[data-testid=leaderboard-regions-0]').innerText");
  if (rowName !== 'ليان') throw new Error(`leaderboard name was ${rowName}`);
  if (!rowScore.includes(scoredPoints)) throw new Error(`board score ${rowScore} did not include ${scoredPoints}`);
  if (!rowRegions.includes('مناطق')) throw new Error(`region progress missing: ${rowRegions}`);
  if (!(await click('button-close-leaderboard'))) throw new Error('could not close the scored leaderboard');

  await send('Page.reload', { ignoreCache: true });
  await waitFor("document.querySelector('[data-testid=button-open-leaderboard]')", 'leaderboard after reload');
  const stored = await evaluate("JSON.parse(localStorage.getItem('tech-arena-grade6-leaderboard-v1'))");
  if (!Array.isArray(stored) || stored[0]?.name !== 'ليان') throw new Error('saved board lost the name');
  if (String(stored[0].score) !== scoredPoints) throw new Error(`saved score ${stored[0].score} != ${scoredPoints}`);
  if (!stored[0].date || !Array.isArray(stored[0].regions) || stored[0].regions.length < 1) {
    throw new Error('saved board is missing the date or region progress');
  }
  if (!(await click('button-open-leaderboard'))) throw new Error('leaderboard missing after reload');
  await waitFor("document.querySelector('[data-testid=leaderboard-name-0]')", 'reloaded row');
  const boardName = await evaluate("document.querySelector('[data-testid=leaderboard-name-0]').innerText");
  const boardScore = await evaluate("document.querySelector('[data-testid=leaderboard-score-0]').innerText");
  if (boardName !== 'ليان' || !boardScore.includes(scoredPoints)) {
    throw new Error(`reloaded board was ${boardName} ${boardScore}`);
  }

  console.log('browser flow passed');
} finally {
  ws?.close();
  edge.kill();
}
