import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const evidenceDir = process.env.EVIDENCE_DIR || path.join(repoRoot, 'docs', 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

const API_BASE = (process.env.API_URL || 'http://127.0.0.1:8011').replace(/\/+$/, '');
const WEB_BASE = (process.env.WEB_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '');
const runId = Date.now().toString(36);
for (const endpoint of [API_BASE, WEB_BASE]) {
  assert(['127.0.0.1', 'localhost'].includes(new URL(endpoint).hostname), 'Use isolated local test servers only');
}

// Resolve Playwright cleanly from project, global, or local helper installation.
const require = createRequire(import.meta.url);
let chromium;
for (const candidate of [
  'playwright',
  path.join(repoRoot, 'frontend-pabw', 'node_modules', 'playwright'),
  '/home/jansky/north_studio/node_modules/playwright',
]) {
  try {
    ({ chromium } = require(candidate));
    break;
  } catch {
    // try next
  }
}
if (!chromium) {
  console.error('ERROR: playwright module not found. Install playwright or set NODE_PATH.');
  process.exit(1);
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function loginApi(login, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ login, password }),
  });
  assert(res.ok, `Login failed for ${login}: ${res.status}`);
  return res.json();
}

function trackTicket(token) {
  return fetch(API_BASE + '/api/v1/aduan/track', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
}

async function runApiScenarios() {
  console.log('[E2E] Running Scenario A (low stock), Scenario B (sufficient stock), Scenario C (rejection + regional block)');

  const komRes = await fetch(`${API_BASE}/api/v1/komoditas`);
  assert(komRes.ok, 'GET /api/v1/komoditas failed');
  const komoditasList = await komRes.json();
  const targetKom = komoditasList.find((k) => k.kawasan === 'Kawasan Tengah' && k.status_stok === 'Kritis');
  assert(targetKom, 'No commodity available in seeded DB');

  // Scenario A: Citizen submits offline-stamped complaint with forged HET (999) + PDF photo
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\nE2E_A');
  const formA = new FormData();
  formA.append('client_submission_id', 'e2e-scenario-a-001-' + runId);
  formA.append('nama_pelapor', 'Warga E2E Rahasia');
  formA.append('no_telepon_pelapor', '081200009999');
  formA.append('wilayah', targetKom.wilayah);
  formA.append('lokasi_pasar', 'Pasar E2E Sentral');
  formA.append('nama_komoditas', targetKom.nama_komoditas);
  formA.append('satuan', targetKom.satuan || 'kg');
  formA.append('harga_dilaporkan', String(Number(targetKom.het_resmi) + 3500));
  formA.append('het_acuan', '999');
  formA.append('reported_at', new Date(Date.now() - 3600_000).toISOString());
  formA.append('keterangan', 'Rahasia alamat rumah RT 01');
  formA.append('foto_bukti', new Blob([pdfBytes], { type: 'application/pdf' }), 'nota_e2e.pdf');

  const createA = await fetch(`${API_BASE}/api/v1/aduan`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: formA,
  });
  assert(createA.status === 201, `Scenario A submit failed: ${createA.status} ${await createA.clone().text()}`);
  const bodyA = await createA.json();
  const tokenA = bodyA.tracking_token;
  const ticketA = bodyA.data.kode_tiket;
  assert(tokenA && /^[a-f0-9]{48}$/.test(tokenA), 'Invalid tracking_token');
  assert(bodyA.data.het_acuan === Number(targetKom.het_resmi), 'Backend did not override forged het_acuan');

  // Verify public list hides PII
  const pubRes = await fetch(`${API_BASE}/api/v1/aduan`);
  const pubList = await pubRes.json();
  const pubItem = pubList.find((x) => x.kode_tiket === ticketA);
  assert(pubItem, 'Ticket A missing from public list');
  assert(!('nama_pelapor' in pubItem) && !('no_telepon_pelapor' in pubItem) && !('keterangan' in pubItem), 'PII leaked in public list!');

  // Disperindag resolves officer ID via /api/aduan
  const disp = await loginApi('disperindag@nusachain.id', 'password');
  const dispHeaders = { Authorization: `Bearer ${disp.access_token}`, Accept: 'application/json', 'Content-Type': 'application/json' };
  const officerListA = await (await fetch(`${API_BASE}/api/aduan`, { headers: dispHeaders })).json();
  const rowA = officerListA.find((x) => x.kode_tiket === ticketA);
  assert(rowA, 'Ticket A missing from officer list');

  // Scenario C: Regional officer Timur blocked (403)
  const timur = await loginApi('timur@nusachain.id', 'password');
  const timurBlock = await fetch(`${API_BASE}/api/aduan/${rowA.id}`, {
    headers: { Authorization: `Bearer ${timur.access_token}`, Accept: 'application/json' },
  });
  assert(timurBlock.status === 403, `Expected 403 for Timur accessing Tengah ticket, got ${timurBlock.status}`);

  // Move Ticket A through valid lifecycle: Dalam Pemeriksaan -> Terverifikasi -> Selesai
  for (const body of [
    { status_verifikasi: 'Dalam Pemeriksaan', kategori_penyebab: 'Kendala Distribusi', catatan_investigasi: 'INTERNAL_SECRET_NOTE_E2E', ringkasan_publik: 'Sedang memeriksa stok gudang.' },
    { status_verifikasi: 'Terverifikasi', catatan_disposisi: 'Lanjutkan penerimaan pasokan.' },
    { status_verifikasi: 'Selesai', ringkasan_publik: 'Pasokan tiba dan stok wilayah diperbarui.' },
  ]) {
    const patch = await fetch(`${API_BASE}/api/aduan/${rowA.id}`, {
      method: 'PATCH',
      headers: dispHeaders,
      body: JSON.stringify(body),
    });
    assert(patch.ok, `Patch A failed: ${patch.status}`);
  }

  // Supply receipt as Logistik
  const logistik = await loginApi('logistik@nusachain.id', 'password');
  const ships = await (await fetch(`${API_BASE}/api/logistik`, { headers: { Authorization: `Bearer ${logistik.access_token}`, Accept: 'application/json' } })).json();
  const shipTengah = ships.find((s) => s.kawasan === 'Kawasan Tengah');
  const stock = async (id) => {
    const res = await fetch(`${API_BASE}/api/v1/komoditas`);
    assert(res.ok, 'Stock lookup failed');
    return Number((await res.json()).find(k => k.id === id).stok_ton);
  };
  assert(shipTengah && Number(targetKom.stok_ton) + 2 <= Number(targetKom.kapasitas_gudang_ton), 'Invalid supply fixture');
  {
    const rec = await fetch(`${API_BASE}/api/logistik/${shipTengah.id}/terima-pasokan`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${logistik.access_token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        komoditas_harga_id: targetKom.id,
        jumlah_ton: 2,
        nomor_referensi: 'SJ-E2E-SCENARIO-A-' + runId,
        publikasikan_berita: true,
      }),
    });
    assert(rec.status === 201, `Supply receipt failed: ${rec.status}`);
  }

  assert(await stock(targetKom.id) === Number(targetKom.stok_ton) + 2, 'A: wrong stock after receipt');

  // Verify Owner tracking view sees safe summary, NO internal secret note
  const trackA = await (await trackTicket(tokenA)).json();
  assert(trackA.status_verifikasi === 'Selesai', 'Owner tracking status mismatch');
  assert(!JSON.stringify(trackA).includes('INTERNAL_SECRET_NOTE_E2E'), 'Internal note leaked to owner!');

  // Scenario B: Sufficient stock market investigation (no stock mutation)
  const safeKom = komoditasList.find(k => k.kawasan === 'Kawasan Tengah' && k.status_stok === 'Aman');
  assert(safeKom, 'Need a sufficient-stock fixture');
  const beforeB = await stock(safeKom.id);
  const responseB = await fetch(`${API_BASE}/api/v1/aduan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_submission_id: 'e2e-scenario-b-001-' + runId,
      nama_pelapor: 'Warga B',
      wilayah: safeKom.wilayah,
      lokasi_pasar: 'Pasar E2E Barat',
      nama_komoditas: safeKom.nama_komoditas,
      harga_dilaporkan: Number(safeKom.het_resmi) + 1500,
    }),
  });
  assert(responseB.status === 201, `B: submit failed ${responseB.status}`);
  const createB = await responseB.json();
  const rowB = (await (await fetch(`${API_BASE}/api/aduan`, { headers: dispHeaders })).json())
    .find((x) => x.kode_tiket === createB.data.kode_tiket);
  assert(rowB, 'B: no officer record');
  const patchB = await fetch(`${API_BASE}/api/aduan/${rowB.id}`, {
    method: 'PATCH',
    headers: dispHeaders,
    body: JSON.stringify({
      status_verifikasi: 'Dalam Pemeriksaan',
      kategori_penyebab: 'Kondisi Pasar Lainnya',
      ringkasan_publik: 'Stok mencukupi; evaluasi pasar sedang dilakukan tanpa tuduhan otomatis.',
    }),
  });

  assert(patchB.ok, `B: investigation failed ${patchB.status}`);
  const ownerB = await trackTicket(createB.tracking_token);
  assert(ownerB.ok && (await ownerB.json()).status_verifikasi === 'Dalam Pemeriksaan', 'B: incorrect owner status');
  assert(await stock(safeKom.id) === beforeB, 'B: market investigation changed stock');

  // Scenario C: Reasoned rejection (visible to owner, hidden from public list)
  const createC = await (await fetch(`${API_BASE}/api/v1/aduan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_submission_id: 'e2e-scenario-c-001-' + runId,
      nama_pelapor: 'Warga C',
      wilayah: targetKom.wilayah,
      lokasi_pasar: 'Pasar E2E Tolak',
      nama_komoditas: 'Komoditas Tanpa Acuan',
      harga_dilaporkan: 22000,
    }),
  })).json();
  assert(createC.data.het_acuan === null && createC.data.status_acuan === 'Belum Tersedia', 'Missing ref price must stay null');
  const rowC = (await (await fetch(`${API_BASE}/api/aduan`, { headers: dispHeaders })).json())
    .find((x) => x.kode_tiket === createC.data.kode_tiket);
  await fetch(`${API_BASE}/api/aduan/${rowC.id}`, {
    method: 'PATCH',
    headers: dispHeaders,
    body: JSON.stringify({
      status_verifikasi: 'Ditolak',
      alasan_penolakan: 'Lokasi toko tidak dapat diverifikasi di lapangan.',
    }),
  });
  const trackC = await (await trackTicket(createC.tracking_token)).json();
  assert(trackC.alasan_penolakan === 'Lokasi toko tidak dapat diverifikasi di lapangan.', 'Owner missing rejection reason');
  const pubC = (await (await fetch(`${API_BASE}/api/v1/aduan`)).json()).find((x) => x.kode_tiket === createC.data.kode_tiket);
  assert(!('alasan_penolakan' in pubC), 'Rejection reason leaked publicly');

  return { ticketA, rowAId: rowA.id, rowCId: rowC.id };
}

async function runPlaywrightUi(ctxData) {
  const executablePath = [
    process.env.CHROME_PATH,
    '/opt/google/chrome/chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => p && fs.existsSync(p));
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    async function capture(filename) {
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      assert(fits, 'Horizontal overflow: ' + filename);
      await page.screenshot({ path: path.join(evidenceDir, filename), fullPage: false });
    }

    const consoleErrors = [];
    page.on('pageerror', err => consoleErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text() + ' ' + msg.location().url.split('?')[0]);
    });

    await page.goto(`${WEB_BASE}/login`, { waitUntil: 'networkidle' });
    await page.fill('input[type="text"], input[name="login"], input[placeholder*="email" i]', ctxData.mobile ? 'disperindag@nusachain.id' : 'admin@nusachain.id');
    await page.fill('input[type="password"]', 'password');
    await page.click('button[type="submit"]');
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);

    if (ctxData.mobile) {
      const { id, code } = ctxData.mobile;
      await page.goto(`${WEB_BASE}/aduan/${id}`, { waitUntil: 'networkidle' });
      await page.getByText(code, { exact: true }).first().waitFor();
      for (const status of ['Dalam Pemeriksaan', 'Terverifikasi', 'Selesai']) {
        await page.locator('form select').first().selectOption(status);
        const response = page.waitForResponse(r =>
          r.request().method() === 'PATCH' && r.url().endsWith('/aduan/' + id));
        await page.getByRole('button', { name: 'Simpan keputusan' }).click();
        const update = await response;
        assert(update.ok() && (await update.json()).status_verifikasi === status,
          'Officer UI failed to save ' + status);
      }
      assert(!consoleErrors.length, consoleErrors.join('\n'));
      return;
    }

    // Desktop screenshots
    await capture('command-center-desktop.png');

    await page.goto(`${WEB_BASE}/aduan`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await capture('aduan-desktop.png');

    // Ticket C detail: verify "Harga acuan belum tersedia" / "Belum tersedia" renders cleanly
    await page.goto(`${WEB_BASE}/aduan/${ctxData.rowCId}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const bodyTextC = await page.textContent('body');
    assert(bodyTextC.includes('Belum tersedia') || bodyTextC.includes('Harga acuan belum tersedia'), 'Missing nullable HET UI state');
    await capture('aduan-detail-no-ref-desktop.png');

    // Ticket A detail
    await page.goto(`${WEB_BASE}/aduan/${ctxData.rowAId}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await capture('aduan-detail-desktop.png');

    // Admin Audit Log page
    await page.goto(`${WEB_BASE}/audit-logs`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await capture('audit-logs-desktop.png');

    // Refresh route check (SPA fallback)
    await page.reload({ waitUntil: 'networkidle' });
    assert(page.url().includes('/audit-logs'), 'SPA refresh failed on /audit-logs');

    // Tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await capture('command-center-tablet.png');

    // Mobile viewport
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await capture('command-center-mobile.png');
    await page.goto(`${WEB_BASE}/aduan`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await capture('aduan-mobile.png');

    assert(consoleErrors.length === 0, consoleErrors.join('\n'));
  } finally {
    await browser.close();
  }
}

if (process.env.MOBILE_TICKET) {
  const code = process.env.MOBILE_TICKET;
  const officer = await loginApi('disperindag@nusachain.id', 'password');
  const list = await fetch(API_BASE + '/api/aduan', {
    headers: { Authorization: 'Bearer ' + officer.access_token, Accept: 'application/json' },
  });
  const rows = (await list.json()).filter(r => r.kode_tiket === code);
  assert(rows.length === 1 && rows[0].lokasi_pasar === 'Pasar Uji', 'Missing or duplicate synthetic Flutter ticket');
  await runPlaywrightUi({ mobile: { id: rows[0].id, code } });
} else {
  await runPlaywrightUi(await runApiScenarios());
}
console.log(`SUCCESS: E2E API-Web scenarios and screenshots saved in ${evidenceDir}`);
