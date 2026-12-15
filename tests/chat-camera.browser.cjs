'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const { prepare, screenshot } = require('./fixtures/chat-reentry.cjs');
const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
let browser;
test.before(async () => {
  browser = await engine.launch(engine === chromium ? { executablePath: process.env.CHROMIUM_PATH } : {});
});
test.after(() => browser?.close());

// Feed the real capture and encoding path with a local image and, on Chromium,
// a synthetic audio track. The browser never gets access to the host's hardware.
function installMedia() {
  // Pin a local provider even on WebKit builds that expose a native MediaDevices accessor.
  const devices = {};
  Object.defineProperty(navigator, 'mediaDevices', { value: devices, configurable: true });
  window.captureLog = { requests: [], tracks: [], sends: [] };
  const mock = captureLog;
  const frame = document.createElement('canvas');
  frame.width = 320;
  frame.height = 240;
  const ctx = frame.getContext('2d');
  let n = 0;
  function paint() {
    ctx.fillStyle = '#2a6680';
    ctx.fillRect(0, 0, 320, 240);
    ctx.fillStyle = '#efefef';
    ctx.fillRect(n++ % 300, 20, 20, 20);
  }
  paint();
  const useStream = !!frame.captureStream && !window.fixtureCanvasSource;
  if (useStream) setInterval(paint, 60);
  else {
    // The headless WebKit media backend differs by OS. Keep real JPEG encoding on both.
    const create = document.createElement.bind(document);
    document.createElement = (tag, ...args) => {
      if (tag !== 'video') return create(tag, ...args);
      const preview = create('canvas');
      preview.width = 320;
      preview.height = 240;
      preview.pause = preview.load = () => {};
      Object.defineProperty(preview, 'srcObject', {
        set(stream) {
          preview.videoWidth = stream ? frame.width : 0;
          preview.videoHeight = stream ? frame.height : 0;
          if (!stream) return;
          preview.getContext('2d').drawImage(frame, 0, 0);
          queueMicrotask(() => preview.onloadeddata?.());
        },
      });
      return preview;
    };
  }
  devices.getUserMedia = async (options) => {
    mock.requests.push(options);
    if (mock.deny) throw new DOMException('Test denial', 'NotAllowedError');
    if (mock.hold)
      await new Promise((resolve) => {
        mock.release = resolve;
      });
    let stream;
    if (options.audio) {
      mock.context = new AudioContext();
      const destination = mock.context.createMediaStreamDestination();
      const oscillator = mock.context.createOscillator();
      oscillator.connect(destination);
      oscillator.start();
      await mock.context.resume();
      stream = destination.stream;
    } else if (useStream) stream = frame.captureStream(15);
    else {
      const track = {
        kind: 'video',
        readyState: 'live',
        stop() {
          this.readyState = 'ended';
        },
      };
      stream = { getTracks: () => [track], getVideoTracks: () => [track] };
    }
    mock.tracks.push(...stream.getTracks());
    return stream;
  };
  const request = WFCloud.request;
  WFCloud.request = async (action, payload) => {
    if (action === 'chat.sendFile' || action === 'chat.send') {
      mock.sends.push({ action, ...payload });
      return { id: '65' };
    }
    return request(action, payload);
  };
}

async function fixture(t, { lang = 'ar', width = 390, height = 844 } = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    reducedMotion: lang === 'ar' ? 'reduce' : 'no-preference',
  });
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => {
    if (t.passed === false)
      t.diagnostic(JSON.stringify(await page.evaluate(() => ({
        stage: document.querySelector('.wf-chat-camera')?.dataset.stage,
        requests: window.captureLog?.requests?.length,
        pending: !!window.captureLog?.release,
        hidden: document.hidden,
        viewport: [innerWidth, innerHeight, visualViewport?.width, visualViewport?.height],
        surface: document.querySelector('.wf-chat-camera')?.getBoundingClientRect().toJSON(),
        tracks: window.captureLog?.tracks?.map((track) => track.readyState),
      }))));
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route(/^https?:/, (route) => route.abort());
  await page.addInitScript((useCanvas) => {
    window.fixtureCanvasSource = useCanvas;
    window.WFMarkChatApp = true;
    document.addEventListener('DOMContentLoaded', () => (document.documentElement.dataset.wfChatApp = ''));
  }, engine === webkit);
  await page.addInitScript({ path: path.resolve(__dirname, '../modules/chat/camera.js') });
  await prepare(page, { lang, employee: true, beforeOpen: installMedia });
  const trigger = page.locator('.wf-chat-camera-trigger');
  await page.locator('.wf-chat-camera-trigger:enabled').waitFor();
  const camera = page.locator('dialog.wf-chat-camera[open]');
  const action = (key) => camera.locator('[data-camera="' + key + '"]');
  const stage = (key) => page.locator('dialog.wf-chat-camera[open][data-stage="' + key + '"]').waitFor();
  const stopped = () =>
    page.waitForFunction(
      () => captureLog.tracks.length > 0 && captureLog.tracks.every((t) => t.readyState === 'ended'),
    );
  const unsent = async () => assert.equal(await page.evaluate(() => captureLog.sends.length), 0);
  return { page, camera, action, stage, trigger, stopped, unsent };
}

// setViewportSize resolves before WebKit has necessarily emitted its visual-viewport
// resize. Observe the requested dimensions and the completed layout before hit testing.
async function rotate(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(
    ([w, h]) => {
      const viewport = window.visualViewport;
      if (innerWidth !== w || innerHeight !== h) return false;
      if (viewport && (Math.abs(viewport.width - w) > 1 || Math.abs(viewport.height - h) > 1)) return false;
      const lens = document.querySelector('.wc-live');
      return lens && Math.abs(lens.clientWidth - w) <= 1 && Math.abs(lens.clientHeight - h) <= 1;
    },
    [width, height],
  );
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
}

async function checkFrame(camera, keys) {
  await camera.evaluate(async (d) => {
    await Promise.allSettled(d.getAnimations().map((a) => a.finished));
  });
  const result = await camera.evaluate((d, keys) => {
    const r = d.getBoundingClientRect();
    const fits =
      Math.max(
        Math.abs(r.left),
        Math.abs(r.top),
        Math.abs(r.right - innerWidth),
        Math.abs(r.bottom - innerHeight),
      ) <= 1;
    const blocked = keys.filter((key) => {
      const b = d.querySelector('[data-camera="' + key + '"]'),
        q = b.getBoundingClientRect();
      return (
        !b.getAttribute('aria-label') ||
        q.left < 0 ||
        q.top < 0 ||
        q.right > innerWidth + 1 ||
        q.bottom > innerHeight + 1 ||
        !b.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2))
      );
    });
    return { fits, blocked };
  }, keys);
  assert.deepEqual(result, { fits: true, blocked: [] });
}

test('WOW CHAT camera fills the viewport, retains the caption, retakes and sends the photographed frame once', async (t) => {
  const { page, trigger, action, camera, stage, stopped, unsent } = await fixture(t, {
    width: 320,
    height: 568,
  });
  const draft = page.locator('.wf-chat-composer textarea');
  await draft.fill('الطلب');
  await trigger.tap();
  await stage('live');
  assert.deepEqual(await page.evaluate(() => captureLog.requests), [
    { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1080 }, height: { ideal: 1920 } } },
  ]);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [1024, 768],
  ]) {
    await rotate(page, width, height);
    await checkFrame(camera, ['close', 'shutter', 'flip', 'gallery']);
    assert.deepEqual(
      await camera.locator('.wc-live').evaluate((live) => [
        getComputedStyle(live).objectFit,
        live.clientWidth,
        live.clientHeight,
      ]),
      ['cover', width, height],
    );
    await screenshot(page, 'camera-live-' + width);
  }
  await rotate(page, 390, 844);
  await action('grid').tap();
  assert.equal(await action('grid').getAttribute('aria-pressed'), 'true');
  await action('flip').tap();
  await stage('live');
  assert.equal(await page.evaluate(() => captureLog.requests[1].video.facingMode.exact), 'user');
  assert.equal(await page.evaluate(() => captureLog.tracks[0].readyState), 'ended');
  await action('shutter').tap();
  await stage('review');
  await stopped();
  await checkFrame(camera, ['retake', 'use']);
  await page.waitForFunction(() => document.querySelector('.wc-photo')?.naturalWidth > 0);
  assert.deepEqual(
    await camera.locator('.wc-photo').evaluate((img) => [img.naturalWidth, img.naturalHeight]),
    [Math.round((390 / 844) * 240), 240],
  );
  await unsent();
  await action('retake').tap();
  await stage('live');
  await action('shutter').tap();
  await stage('review');
  await stopped();
  assert.equal(await camera.locator('.wc-caption').inputValue(), 'الطلب');
  await camera.locator('.wc-caption').fill('جاهز');
  await screenshot(page, 'camera-review');
  await unsent();
  await action('use').evaluate((b) => b.addEventListener('click', () => b.click(), { once: true }));
  await action('use').tap();
  await camera.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => captureLog.sends.length);
  const result = await page.evaluate(async () => {
    const p = captureLog.sends[0],
      pic = new Image();
    pic.src = 'data:' + p.mime + ';base64,' + p.data;
    await pic.decode();
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    canvas.width = pic.naturalWidth;
    canvas.height = pic.naturalHeight;
    ctx.drawImage(pic, 0, 0);
    return {
      count: captureLog.sends.length,
      room: p.roomId === room.id,
      action: p.action,
      text: p.text,
      mime: p.mime,
      rgb: Array.from(ctx.getImageData(Math.floor(canvas.width / 2), 120, 1, 1).data).slice(0, 3),
    };
  });
  const { rgb, ...meta } = result;
  assert.deepEqual(meta, { count: 1, room: true, action: 'chat.sendFile', text: 'جاهز', mime: 'image/jpeg' });
  assert(
    rgb.every((v, i) => Math.abs(v - [42, 102, 128][i]) < 12),
    'JPEG contains the preview pixels',
  );
});

test('A late camera grant after cancel cannot replace a reopened lens, hidden cameras release all tracks', async (t) => {
  const { page, trigger, action, stage, camera, stopped, unsent } = await fixture(t, { lang: 'en' });
  await page.evaluate(() => {
    captureLog.hold = true;
  });
  await trigger.tap();
  await stage('loading');
  await page.waitForFunction(() => !!captureLog.release);
  await action('close').tap();
  await camera.waitFor({ state: 'hidden' });
  await page.evaluate(() => {
    captureLog.hold = false;
  });
  await trigger.tap();
  await stage('live');
  await page.evaluate(() => captureLog.release());
  await page.waitForFunction(() => captureLog.tracks[1]?.readyState === 'ended');
  assert.equal(await page.evaluate(() => captureLog.tracks[0].readyState), 'live');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await camera.waitFor({ state: 'hidden' });
  await stopped();
  await unsent();
});

test('The attachment tile offers retry after refusal and enforces revoked edit rights during review', async (t) => {
  const { page, camera, action, stage, stopped, unsent } = await fixture(t);
  await page.evaluate(() => {
    captureLog.deny = true;
  });
  await page.locator('.wf-chat-attachments > summary').tap();
  await page.locator('.wf-chat-attachments [data-attachment=camera]').tap();
  await stage('error');
  assert.match(await camera.locator('[role=status]').innerText(), /الكاميرا/);
  await page.evaluate(() => {
    captureLog.deny = false;
  });
  await action('retry').tap();
  await stage('live');
  await action('shutter').tap();
  await stage('review');
  await stopped();
  await action('use').evaluate((b) => {
    person.permissions = ['chat.view'];
    window.dispatchEvent(new Event('wf-account-access-change'));
    b.click();
  });
  await camera.waitFor({ state: 'hidden' });
  await unsent();
  assert.equal(await page.locator('.wf-chat-draft-image').count(), 0);
});

test('Discarding the camera review leaves the original composer text and no attachment', async (t) => {
  const { page, camera, trigger, action, stage, stopped, unsent } = await fixture(t, {
    lang: 'fr',
    width: 740,
    height: 350,
  });
  const draft = page.locator('.wf-chat-composer textarea');
  await draft.fill('Un brouillon');
  await trigger.tap();
  await stage('live');
  await action('shutter').tap();
  await stage('review');
  await checkFrame(camera, ['close', 'retake', 'use']);
  await camera.locator('.wc-caption').fill('Autre chose');
  await page.keyboard.press('Escape');
  await camera.waitFor({ state: 'hidden' });
  await stopped();
  await unsent();
  assert.equal(await draft.inputValue(), 'Un brouillon');
  assert.equal(await page.locator('.wf-chat-draft-image').count(), 0);
});

if (engine === chromium)
  test('Video waits for an explicit start and sends one recorded clip from review', async (t) => {
    const { page, trigger, action, stage, stopped, unsent } = await fixture(t, { lang: 'en' });
    await trigger.tap();
    await stage('live');
    await action('video').tap();
    assert.equal(await page.evaluate(() => captureLog.requests.length), 1);
    await action('shutter').tap();
    await stage('recording');
    assert.deepEqual(await page.evaluate(() => captureLog.requests[1]), { audio: true, video: false });
    await page.waitForFunction(() => document.querySelector('.wc-label')?.textContent > '00:00');
    await action('shutter').tap();
    await stage('review');
    await stopped();
    await unsent();
    await page.waitForFunction(() => document.querySelector('.wc-movie')?.videoHeight > 0);
    const ratio = await page.locator('.wc-movie').evaluate((v) => v.videoWidth / v.videoHeight);
    assert.ok(Math.abs(ratio - 390 / 844) < 0.01, 'recording excludes invisible sides of a landscape stream');
    await action('use').tap();
    await page.waitForFunction(() => captureLog.sends.length);
    const info = await page.evaluate(() => captureLog.sends.map((p) => [p.action, p.mime, p.data?.length]));
    assert.equal(info.length, 1);
    assert.equal(info[0][0], 'chat.sendFile');
    assert.match(info[0][1], /^video\/(mp4|webm)$/);
    assert(info[0][2] > 100);
  });

if (engine === chromium)
  test('Releasing a long press before microphone consent cannot start a recording afterwards', async (t) => {
    const { page, trigger, action, stage, stopped, unsent } = await fixture(t, { lang: 'en' });
    await trigger.tap();
    await stage('live');
    await page.evaluate(() => {
      captureLog.hold = true;
    });
    const q = await action('shutter').boundingBox();
    await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => !!captureLog.release);
    await page.mouse.up();
    await page.evaluate(() => captureLog.release());
    await page.waitForFunction(() => captureLog.tracks[1]?.readyState === 'ended');
    await stage('live');
    assert.equal(await action('photo').getAttribute('aria-pressed'), 'true');
    await action('close').tap();
    await stopped();
    await unsent();
  });

if (engine === chromium)
  test('A slow encoder cannot start the clock early or resume after a stop and retry', async (t) => {
    const { page, camera, trigger, action, stage, stopped, unsent } = await fixture(t, { lang: 'en' });
    await page.evaluate(() => {
      window.MediaRecorder = class {
        static isTypeSupported() { return true; }
        start() {
          this.state = 'recording';
          captureLog.startEncoder = this.onstart;
        }
        stop() {
          this.state = 'inactive';
          const done = this.onstop;
          queueMicrotask(() => done?.());
        }
      };
    });
    await trigger.tap();
    await stage('live');
    await action('video').tap();
    await action('shutter').tap();
    await stage('starting');
    assert.equal(await camera.locator('.wc-label').textContent(), 'Starting…');
    assert.equal(await action('shutter').isEnabled(), true);
    await page.evaluate(() => { captureLog.lateStart = captureLog.startEncoder; });
    await action('shutter').tap();
    await stage('error');
    await stopped();
    assert.match(await camera.locator('.wc-message').textContent(), /wait for the timer/);
    await action('retry').tap();
    await stage('live');
    await action('shutter').tap();
    await stage('starting');
    await page.evaluate(() => captureLog.lateStart());
    assert.equal(await camera.getAttribute('data-stage'), 'starting');
    await page.evaluate(() => captureLog.startEncoder());
    await stage('recording');
    await action('close').tap();
    await stopped();
    await unsent();
  });
