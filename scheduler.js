// scheduler.js
require('dotenv').config();
const axios = require('axios');

// ====== Config via ENV ======
const TARGET_URL = process.env.TARGET_URL || 'https://httpbin.org/get';

// Jam target & menit (di zona GMT target)
const TARGET_HOUR = parseInt(process.env.TARGET_HOUR ?? '0', 10);     // 0..23
const TARGET_MINUTE = parseInt(process.env.TARGET_MINUTE ?? '0', 10); // 0..59

// Offset GMT target, bisa "8", "+8", "-3", "5.5", "GMT+8", dll.
const parseOffset = (s = '8') => {
  const m = String(s).trim().match(/(-?\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 8;
};
const TARGET_GMT_OFFSET = parseOffset(process.env.TARGET_GMT_OFFSET || '8'); // default GMT+8

// Timeout request API (ms)
const REQ_TIMEOUT_MS = parseInt(process.env.REQ_TIMEOUT_MS ?? '30000', 10);

// ====== Helpers ======
const msPerMinute = 60 * 1000;
const msPerHour = 60 * msPerMinute;
const msPerDay = 24 * msPerHour;

function fmt(ts) {
  const d = new Date(ts);
  return d.toISOString(); // UTC ISO
}

function fmtLocal(ts) {
  const d = new Date(ts);
  return d.toString(); // tampilkan waktu lokal server (server kamu UTC)
}

function logTimes() {
  const now = Date.now();
  const offsetMs = TARGET_GMT_OFFSET * msPerHour;
  const targetNow = new Date(now + offsetMs);

  console.log('------------------------------------------------------------');
  console.log(`[Server Local Time] ${fmtLocal(now)}`);
  console.log(`[UTC Time]         ${fmt(now)}`);
  console.log(
    `[Target (GMT${TARGET_GMT_OFFSET >= 0 ? '+' : ''}${TARGET_GMT_OFFSET})] ` +
    `${targetNow.getUTCFullYear()}-${String(targetNow.getUTCMonth()+1).padStart(2,'0')}-${String(targetNow.getUTCDate()).padStart(2,'0')} ` +
    `${String(targetNow.getUTCHours()).padStart(2,'0')}:${String(targetNow.getUTCMinutes()).padStart(2,'0')}:${String(targetNow.getUTCSeconds()).padStart(2,'0')}`
  );
  console.log(`Target schedule set to: ${String(TARGET_HOUR).padStart(2,'0')}:${String(TARGET_MINUTE).padStart(2,'0')} (GMT${TARGET_GMT_OFFSET >= 0 ? '+' : ''}${TARGET_GMT_OFFSET})`);
  console.log(`Next calculation will align to that target time daily.\n`);
}

// Hit API
async function runTask() {
  console.log(`[RUN] Hitting: ${TARGET_URL} @ ${fmt(Date.now())}`);
  try {
    const res = await axios.get(TARGET_URL, { timeout: REQ_TIMEOUT_MS });
    console.log(`[OK ] Status: ${res.status} (${res.statusText}) len=${(JSON.stringify(res.data) || '').length}`);
  } catch (err) {
    console.error('[ERR] Request failed:', err.message || err);
  }
}

// Hitung delay ke eksekusi berikutnya berdasarkan target jam di GMT offset
function msUntilNextRun(nowMs) {
  const offsetMs = TARGET_GMT_OFFSET * msPerHour;

  // "Waktu sekarang" di zona target = nowUTC + offset
  const targetNow = new Date(nowMs + offsetMs);
  const Y = targetNow.getUTCFullYear();
  const M = targetNow.getUTCMonth();
  const D = targetNow.getUTCDate();

  // UTC timestamp untuk "hari ini di zona target pada jam target"
  let nextTargetUTC = Date.UTC(Y, M, D, TARGET_HOUR, TARGET_MINUTE, 0, 0) - offsetMs;
  if (nextTargetUTC <= nowMs) {
    // sudah lewat → jadwalkan besok (di zona target, berarti +1 hari)
    nextTargetUTC += msPerDay;
  }
  return nextTargetUTC - nowMs;
}

function scheduleNext() {
  const now = Date.now();
  const delay = msUntilNextRun(now);

  const nextAt = new Date(now + delay);
  console.log(`[SCHED] Next run at (UTC): ${fmt(nextAt.getTime())} (in ${(delay/1000/60).toFixed(2)} min)`);

  setTimeout(async () => {
    logTimes();
    await runTask();
    // jadwalkan lagi untuk hari berikutnya
    scheduleNext();
  }, delay);
}

// ====== Start ======
console.log('Simple Time Scheduler (daily at target GMT offset)');
logTimes();
scheduleNext();
