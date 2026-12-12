import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const app = process.env.AUDIT_APP ?? 'http://127.0.0.1:4190';
const api = process.env.AUDIT_API ?? 'http://127.0.0.1:8088/api/v1';
const debug = process.env.AUDIT_CDP ?? 'http://127.0.0.1:9290';
const widths = [320, 350, 375, 390, 430, 540, 768, 900, 1024, 1170, 1280, 1440, 1920, 2560];
const driver = { email: 'driver1@example.com', password: 'Driver@123' };
const secondDriver = { email: 'driver2@example.com', password: 'Driver@123' };
const admin = { email: 'admin@driversafe.local', password: 'Admin@123' };

test('DriverSafe browser regression against a seeded, disposable API', { timeout: 240_000 }, async (t) => {
  const version = await fetch(debug + '/json/version').then((r) => r.json());
  t.diagnostic(version.Browser);
  const tab = await fetch(debug + '/json/new?about:blank', { method: 'PUT' }).then((r) => r.json());
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  const events = [];
  let nextId = 0;
  const pending = new Map();
  t.after(async () => {
    socket.close();
    await fetch(debug + '/json/close/' + tab.id);
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) {
      events.push(message);
      return;
    }
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    clearTimeout(request.timeout);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  socket.addEventListener('close', () => {
    for (const request of pending.values()) {
      clearTimeout(request.timeout);
      request.reject(new Error('Browser connection closed'));
    }
    pending.clear();
  });

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Browser command timed out: ' + method));
      }, 8_000);
      pending.set(id, { resolve, reject, timeout });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description);
    return response.result.value;
  }

  async function until(expression) {
    for (let tries = 0; tries < 120; tries++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    assert.fail('Did not see ' + expression + '\n' + await evaluate('document.body.innerText.slice(0, 1000)'));
  }

  function contains(text) {
    return until('document.body.innerText.includes(' + JSON.stringify(text) + ')');
  }

  async function go(path, expectedText) {
    await send('Page.navigate', { url: app + path });
    await until("document.readyState === 'complete' && location.origin === " + JSON.stringify(app));
    await contains(expectedText);
  }

  async function viewport(width) {
    const mobile = width < 768;
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  }

  async function layout(name) {
    for (const width of widths) {
      await viewport(width);
      const dimensions = await evaluate(`({
        visual: innerWidth,
        viewport: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
      })`);
      assert.ok(dimensions.visual <= width + 1 && dimensions.scroll <= dimensions.viewport + 1,
        name + ' at ' + width + 'px ' + JSON.stringify(dimensions));
    }
    const unlabelled = await evaluate(`[...document.querySelectorAll('input, select, textarea')]
      .filter(el => el.getClientRects().length && !el.labels?.length && !el.getAttribute('aria-label'))
      .map(el => el.name || el.placeholder || el.type)`);
    assert.deepEqual(unlabelled, [], name + ' form labels');
    if (process.env.AUDIT_SCREENSHOTS) {
      await viewport(320);
      await evaluate("window.scrollTo({ top: 0, behavior: 'instant' })");
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await mkdir(process.env.AUDIT_SCREENSHOTS, { recursive: true });
      await writeFile(join(process.env.AUDIT_SCREENSHOTS, name + '.png'), Buffer.from(data, 'base64'));
    }
    await viewport(1280);
  }

  async function fill(selector, value) {
    await until('!!document.querySelector(' + JSON.stringify(selector) + ')');
    await evaluate(`(() => {
      const input = document.querySelector(${JSON.stringify(selector)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  }

  async function click(text, selector = 'button, a', twice = false) {
    const found = await evaluate(`(() => {
      const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(el =>
        el.getClientRects().length && (el.innerText.trim() === ${JSON.stringify(text)} ||
        el.getAttribute('aria-label') === ${JSON.stringify(text)}));
      element?.click();
      if (${twice}) element?.click();
      return Boolean(element);
    })()`);
    assert.ok(found, 'Missing control ' + text);
  }

  function requests(start, method, path) {
    return events.slice(start).filter(({ method: event, params }) => event === 'Network.requestWillBeSent' &&
      params.request.method === method && params.request.url.startsWith(api + path));
  }

  async function login(account, destination, duplicate = false) {
    await fill('#login-email', account.email);
    await fill('#login-password', account.password);
    const start = events.length;
    await click('Đăng nhập', 'form button[type=submit]', duplicate);
    await until('location.pathname + location.search + location.hash === ' + JSON.stringify(destination));
    assert.equal(requests(start, 'POST', account === admin ? '/admin/auth/login' : '/auth/login').length, 1);
  }

  for (const domain of ['Page', 'Runtime', 'Network']) await send(domain + '.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    Object.defineProperty(navigator.geolocation, 'getCurrentPosition', {
      value(_success, failure) { setTimeout(() => failure({ code: 1 }), 120); },
    });
    window.denyAuditCamera = () => Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: () => Promise.reject(new DOMException('Test permission denied', 'NotAllowedError')),
    });
    window.denyAuditCamera();
  ` });
  await viewport(1280);

  await t.test('public pages, custom 404, theme persistence and reduced motion', async () => {
    await go('/', 'DriverSafe AI');
    await layout('gateway');
    await go('/login', 'Đăng nhập');
    await until("!!document.querySelector('#login-email')");
    await layout('login');
    await go('/register', 'Đăng ký tài khoản');
    await layout('register');
    await go('/route-khong-ton-tai', 'Không tìm thấy trang');
    await layout('not-found');
    await click('Chế độ ban đêm');
    await until("document.documentElement.classList.contains('theme-night')");
    await go('/login', 'Đăng nhập');
    assert.equal(await evaluate("document.documentElement.classList.contains('theme-night')"), true);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.equal(await evaluate("getComputedStyle(document.documentElement).scrollBehavior"), 'auto');
    await click('Chế độ ban đêm');
    await send('Emulation.setEmulatedMedia', { features: [] });
  });

  await t.test('deep link, request deduplication, filters and mobile keyboard navigation', async () => {
    await go('/app/history?source=audit#events', 'Đăng nhập');
    await login(driver, '/app/history?source=audit#events', true);
    await contains('Lịch sử cảnh báo buồn ngủ');
    await until("document.querySelectorAll('table tbody tr').length >= 2");
    await layout('history');
    assert.equal(await evaluate("document.querySelector('input[placeholder^=\"Ví dụ\"]').value"), '');
    await fill('input[placeholder^="Ví dụ"]', 'không-có-bản-ghi-phù-hợp');
    await contains('Không có bản ghi buồn ngủ phù hợp bộ lọc.');
    await fill('input[placeholder^="Ví dụ"]', '');
    await viewport(320);
    await click('Mở menu');
    await until("document.querySelector('[aria-controls=mobile-navigation]').ariaExpanded === 'true'");
    await evaluate(`document.querySelector('#mobile-navigation a').dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))`);
    await until("document.activeElement.getAttribute('aria-expanded') === 'false'");
    await click('Mở menu');
    await click('Dashboard', '#mobile-navigation a');
    await contains('Dashboard realtime cho người lái');
    await layout('driver-dashboard');
  });

  await t.test('SOS submits once to the local outbox and updates history', async () => {
    const mute = await evaluate(`[...document.querySelectorAll('main button')].some(b => b.innerText.trim() === 'Tắt âm thanh')`);
    await click(mute ? 'Tắt âm thanh' : 'Bật âm thanh', 'button', true);
    await contains(mute ? 'Âm thanh cảnh báo đã được tắt.' : 'Âm thanh cảnh báo đã được bật.');
    await click(mute ? 'Bật âm thanh' : 'Tắt âm thanh');
    await contains(mute ? 'Âm thanh cảnh báo đã được bật.' : 'Âm thanh cảnh báo đã được tắt.');
    const start = events.length;
    await click('Gửi SOS khẩn cấp', 'button', true);
    await contains('Trạng thái: Đã lưu email demo.');
    assert.equal(requests(start, 'POST', '/sos/trigger').length, 1);
    assert.equal(requests(start, 'POST', '/sos/confirm').length, 1);
    await click('Lịch sử', 'nav a');
    await until(`[...document.querySelectorAll('tbody')].some(el => el.innerText.includes('Đã lưu email demo'))`);
    await click('Hồ sơ', 'nav a');
    await until("document.querySelector('#profile-email')?.value === 'driver1@example.com'");
    await layout('profile');
  });

  await t.test('camera permission resolving after navigation releases the stream', async () => {
    await click('Dashboard', 'nav a');
    await contains('Bạn đã từ chối quyền truy cập camera');
    await evaluate(`Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: () => new Promise(resolve => {
        window.resolveAuditCamera = () => {
          const canvas = document.createElement('canvas');
          const stream = canvas.captureStream(10);
          window.auditVideoTrack = stream.getVideoTracks()[0];
          resolve(stream);
        };
      }),
    })`);
    await click('Bật camera');
    await until('Boolean(window.resolveAuditCamera)');
    await click('Hồ sơ', 'nav a');
    await contains('Cập nhật hồ sơ');
    await evaluate('window.resolveAuditCamera()');
    await until("window.auditVideoTrack.readyState === 'ended'");
    await evaluate('window.denyAuditCamera()');
  });

  await t.test('stopping the camera cancels an in-flight inference request', async () => {
    await click('Dashboard', 'nav a');
    await contains('Bạn đã từ chối quyền truy cập camera');
    await send('Fetch.enable', { patterns: [{ urlPattern: api + '/health/ai-infer', requestStage: 'Request' }] });
    try {
      await evaluate(`Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        configurable: true,
        value: async () => {
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          const stream = canvas.captureStream(8);
          window.auditVideoTrack = stream.getVideoTracks()[0];
          const timer = setInterval(() => context.fillRect(0, 0, 20, 20), 100);
          const stop = window.auditVideoTrack.stop.bind(window.auditVideoTrack);
          window.auditVideoTrack.stop = () => { clearInterval(timer); stop(); };
          return stream;
        },
      })`);
      const start = events.length;
      await click('Bật camera');
      let frame;
      const preflights = new Set();
      for (let tries = 0; tries < 100 && !frame; tries++) {
        const paused = events.slice(start).filter(({ method }) => method === 'Fetch.requestPaused');
        for (const { params } of paused) {
          if (params.request.method === 'OPTIONS' && !preflights.has(params.requestId)) {
            preflights.add(params.requestId);
            await send('Fetch.continueRequest', { requestId: params.requestId });
          }
        }
        frame = paused.find(({ params }) => params.request.method === 'POST');
        if (!frame) await delay(100);
      }
      assert.ok(frame, 'An inference POST is held by the browser');
      await click('Tắt camera');
      await until("window.auditVideoTrack.readyState === 'ended' && document.querySelector('video').srcObject === null");
      await delay(500);
      assert.equal(requests(start, 'POST', '/health/ai-infer').length, 1);
      assert.ok(events.some(({ method, params }) => method === 'Network.loadingFailed' &&
        params.requestId === frame.params.networkId && params.canceled));
    } finally {
      await send('Fetch.disable');
      await evaluate('window.denyAuditCamera()');
      await click('Hồ sơ', 'nav a');
      await until("document.querySelector('#profile-email')?.value === 'driver1@example.com'");
    }
  });

  await t.test('profile retains drafts and a second account receives clean loading and errors', async () => {
    const previous = await evaluate("document.querySelector('#profile-vehicle').value");
    await fill('#profile-vehicle', 'Bản nháp tài xế audit');
    await click('Hủy', 'form:first-of-type button');
    assert.equal(await evaluate("document.querySelector('#profile-vehicle').value"), previous);
    const longVehicle = 'Xe kiểm thử ' + 'X'.repeat(120);
    await fill('#profile-vehicle', longVehicle);
    await click('Lưu thay đổi', 'button', true);
    await contains('Đã lưu thay đổi hồ sơ người lái.');
    await layout('profile-long-data');
    await fill('#profile-vehicle', previous);
    await click('Lưu thay đổi');
    await contains('Đã lưu thay đổi hồ sơ người lái.');
    await click('Đăng xuất');
    await until("location.pathname === '/login'");
    await send('Network.setBlockedURLs', { urls: [api + '/profile/me'] });
    await login(secondDriver, '/app');
    await contains('Dashboard realtime cho người lái');
    await click('Hồ sơ', 'nav a');
    await contains('Không tải được hồ sơ');
    assert.equal(await evaluate("document.querySelector('#profile-email').value"), '');
    assert.equal(await evaluate("document.querySelector('#profile-vehicle').matches(':disabled')"), true);
    await send('Network.setBlockedURLs', { urls: [] });
    await send('Network.emulateNetworkConditions', { offline: false, latency: 500, downloadThroughput: 150_000, uploadThroughput: 80_000 });
    await click('Thử lại');
    await until("document.querySelector('#profile-email').value === 'driver2@example.com'");
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await go('/app/admin/manage', 'Dashboard realtime cho người lái');
    assert.equal(await evaluate('location.pathname'), '/app');
    await click('Đăng xuất');
  });

  await t.test('admin navigation, lazy tab queries, settings validation and region bounds', async () => {
    const start = events.length;
    await go('/app/admin/manage', 'Đăng nhập');
    await until("document.querySelector('form input[type=checkbox]').checked");
    await login(admin, '/app/admin/manage');
    await contains('Danh sách người dùng');
    await until("document.querySelectorAll('table tbody tr').length >= 2");
    assert.equal(requests(start, 'GET', '/admin/users').length, 1);
    assert.equal(requests(start, 'GET', '/admin/agencies').length, 0);
    assert.equal(requests(start, 'GET', '/admin/settings').length, 0);
    await layout('admin-users');
    await evaluate(`[...document.querySelectorAll('table tr')].find(row =>
      row.innerText.includes('driver2@example.com')).querySelector('button').click()`);
    await click('Lưu người dùng', 'button', true);
    await contains('Đã lưu thông tin người dùng.');
    await click('Khóa nhanh');
    await contains('Mở khóa nhanh');
    await click('Mở khóa nhanh');
    await contains('Khóa nhanh');
    await click('Cấu hình AI\nNgưỡng và SOS', 'main nav button');
    await until("!!document.querySelector('input[aria-label=EAR]')");
    await layout('admin-settings');
    const prior = await evaluate("document.querySelector('input[aria-label=EAR]').value");
    await fill('input[aria-label=EAR]', '');
    const writes = events.length;
    await click('Lưu cấu hình');
    await contains('EAR phải nằm trong khoảng');
    assert.equal(requests(writes, 'PUT', '/admin/settings').length, 0);
    await fill('input[aria-label=EAR]', prior);
    await click('Lưu cấu hình');
    await contains('Đã cập nhật cấu hình hệ thống.');
    await click('Cơ quan\nCơ quan tiếp nhận', 'main nav button');
    await until("document.querySelectorAll('main form').length === 2");
    await layout('admin-agencies');
    const agencies = () => evaluate(`fetch(${JSON.stringify(api + '/admin/agencies')}, {
      headers: { Authorization: 'Bearer ' + sessionStorage.getItem('token') },
    }).then(res => res.json())`);
    const existing = (await agencies()).find(a => a.lat_min !== a.lat_max && a.lon_min !== a.lon_max);
    assert.ok(existing, 'Seed contains a rectangular region');
    await evaluate(`[...document.querySelectorAll('table tr')].find(row =>
      row.innerText.includes(${JSON.stringify(existing.agency_name)})).querySelector('button').click()`);
    await fill('main section form input[aria-label="Tên cơ quan"]:not([required])', existing.agency_name + ' QA');
    await click('Lưu cơ quan');
    await contains('Đã cập nhật cơ quan tiếp nhận.');
    const saved = (await agencies()).find(a => a.id === existing.id);
    for (const field of ['lat_min', 'lat_max', 'lon_min', 'lon_max']) assert.equal(saved[field], existing[field]);
    const scratchId = 'AUDIT-' + Date.now();
    const scratchAgency = {
      'Mã khu vực': scratchId,
      'Địa chỉ / khu vực': 'Khu vực thử nghiệm',
      'Tên cơ quan': scratchId,
      Email: 'agency-audit@example.com',
      'Số điện thoại': '0900000001',
      'Vĩ độ': '91',
      'Kinh độ': '108',
    };
    for (const [field, value] of Object.entries(scratchAgency)) {
      await fill('main form:has(button[type=submit]) input[aria-label="' + field + '"]', value);
    }
    await click('Tạo cơ quan');
    await contains('Nhập cả vĩ độ');
    await fill('main form input[aria-label="Vĩ độ"]', '16');
    await click('Tạo cơ quan', 'button', true);
    await contains('Đã tạo cơ quan tiếp nhận mới.');
    assert.equal((await agencies()).filter(a => a.region_code === scratchId).length, 1);
    await evaluate(`[...document.querySelectorAll('table tr')].find(row =>
      row.innerText.includes(${JSON.stringify(scratchId)})).querySelector('button').click()`);
    const remove = evaluate("void [...document.querySelectorAll('button')].find(el => el.innerText.trim() === 'Xóa').click()");
    for (let tries = 0; tries < 50 && !events.some(e => e.method === 'Page.javascriptDialogOpening'); tries++) {
      await delay(50);
    }
    await send('Page.handleJavaScriptDialog', { accept: true });
    await remove;
    await contains('Đã xóa cơ quan tiếp nhận.');
    await click('Email\nNhật ký gửi mail', 'main nav button');
    await until("!!document.querySelector('table tbody tr') || document.body.innerText.includes('0 bản ghi')");
    await layout('admin-email');
    await click('Gửi lại', 'table button');
    await contains('Đã lưu bản gửi lại vào hộp thư demo.');
    await click('Nhật ký\nAudit và system', 'main nav button');
    await contains('Nhật ký hệ thống');
    await layout('admin-logs');
    await send('Runtime.evaluate', { expression: 'history.back()' });
    await until("location.search === '?tab=emails'");
    await go('/app/admin', 'Cảnh báo buồn ngủ');
    await contains('Trạng thái SOS');
    await layout('admin-overview');
    await click('Đăng xuất');
  });

  await t.test('registration and password changes preserve the exact password', async () => {
    const suffix = String(Date.now());
    const account = { email: 'driver-audit-' + suffix + '@example.com', password: ' Audit@123 ' };
    await go('/register', 'Đăng ký tài khoản');
    const fields = {
      'full-name': 'Driver Audit',
      email: account.email,
      password: account.password,
      cccd: suffix,
      phone: '0901000091',
      'contact-name': 'Audit Contact',
      'contact-phone': '0901000092',
    };
    for (const [field, value] of Object.entries(fields)) await fill('#register-' + field, value);
    await click('Tạo tài khoản', 'button', true);
    await contains('Đăng ký thành công. Bạn có thể đăng nhập ngay.');
    await login(account, '/app');
    await contains('Dashboard realtime cho người lái');
    await click('Hồ sơ', 'nav a');
    const changed = { ...account, password: ' Changed@123 ' };
    await fill('#profile-current-password', account.password);
    await fill('#profile-new-password', changed.password);
    await fill('#profile-confirm-password', changed.password);
    await click('Cập nhật mật khẩu', 'button', true);
    await contains('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
    await login(changed, '/app');
    const secondSession = await fetch(api + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changed),
    });
    assert.equal(secondSession.status, 200);
    await go('/app/profile', 'Phiên đăng nhập đã hết hiệu lực');
    assert.equal(await evaluate("sessionStorage.getItem('token')"), null);
  });

  const runtimeErrors = events.filter(({ method, params }) =>
    method === 'Runtime.exceptionThrown' || method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type));
  assert.deepEqual(runtimeErrors.map(({ params }) =>
    params.exceptionDetails?.exception?.description ?? params.args?.map((arg) => arg.value ?? arg.description).join(' ')), []);
});
