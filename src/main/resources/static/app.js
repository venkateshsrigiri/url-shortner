// ── Grid Canvas ───────────────────────────────────────────────────────────────
(function initGrid() {
  const canvas = document.getElementById('grid-canvas');
  const ctx = canvas.getContext('2d');
  let W, H;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const step = 40;
    ctx.strokeStyle = 'rgba(0,180,180,0.07)';
    ctx.lineWidth = 1;

    for (let x = 0; x <= W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Corner glow (top-left)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 400);
    grad.addColorStop(0,   'rgba(0,210,210,0.08)');
    grad.addColorStop(1,   'rgba(0,210,210,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  window.addEventListener('resize', resize);
  resize();
})();

// ── Elements ──────────────────────────────────────────────────────────────────
const urlInput        = document.getElementById('urlInput');
const expiryInput     = document.getElementById('expiryInput');
const shortenBtn      = document.getElementById('shortenBtn');
const errorBox        = document.getElementById('errorBox');
const errorMsg        = document.getElementById('errorMsg');
const resultBox       = document.getElementById('resultBox');
const shortUrlLink    = document.getElementById('shortUrlLink');
const expiryLabel     = document.getElementById('expiryLabel');
const originalUrlText = document.getElementById('originalUrlText');
const expiresAtText   = document.getElementById('expiresAtText');
const copyBtn         = document.getElementById('copyBtn');
const copyLabel       = document.getElementById('copyLabel');
const visitBtn        = document.getElementById('visitBtn');
const newLinkBtn      = document.getElementById('newLinkBtn');
const presets         = document.querySelectorAll('.preset');
const btnContent      = shortenBtn.querySelector('.btn-content');
const btnLoader       = shortenBtn.querySelector('.btn-loader');

// ── Preset pills ──────────────────────────────────────────────────────────────
presets.forEach(p => {
  p.addEventListener('click', () => {
    presets.forEach(x => x.classList.remove('active'));
    p.classList.add('active');
    expiryInput.value = p.dataset.mins;
  });
});
expiryInput.addEventListener('input', () => {
  presets.forEach(x => x.classList.remove('active'));
});

// ── Validation ────────────────────────────────────────────────────────────────
function isValidHttpUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch { return false; }
}

// ── UI Helpers ────────────────────────────────────────────────────────────────
function showError(msg) {
  errorMsg.textContent = msg;
  errorBox.classList.remove('hidden');
  errorBox.style.animation = 'none';
  errorBox.offsetHeight;
  errorBox.style.animation = '';
}
function clearError() {
  errorBox.classList.add('hidden');
  errorMsg.textContent = '';
}

function setLoading(on) {
  if (on) {
    shortenBtn.classList.add('loading');
    btnContent.classList.add('hidden');
    btnLoader.classList.remove('hidden');
  } else {
    shortenBtn.classList.remove('loading');
    btnContent.classList.remove('hidden');
    btnLoader.classList.add('hidden');
  }
}

function showResult(data) {
  shortUrlLink.textContent = data.shortUrl;
  shortUrlLink.href = data.shortUrl;
  visitBtn.href = data.shortUrl;
  originalUrlText.textContent = data.originalUrl;
  originalUrlText.title = data.originalUrl;

  if (data.expiryAt) {
    const d = new Date(data.expiryAt);
    const formatted = d.toLocaleString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    expiryLabel.textContent = 'TTL: ' + formatted;
    expiresAtText.textContent = formatted;
  } else {
    expiryLabel.textContent = 'NO EXPIRY';
    expiresAtText.textContent = '—';
  }

  resultBox.classList.remove('hidden');
  resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetForm() {
  resultBox.classList.add('hidden');
  clearError();
  urlInput.value = '';
  expiryInput.value = '';
  presets.forEach(p => p.classList.remove('active'));
  urlInput.focus();
}

// ── Core: Shorten ─────────────────────────────────────────────────────────────
async function shorten() {
  clearError();
  const url    = urlInput.value.trim();
  const expiry = expiryInput.value.trim();

  if (!url) { showError('Please enter a target URL.'); urlInput.focus(); return; }
  if (!isValidHttpUrl(url)) { showError('Invalid URL — only http/https allowed.'); urlInput.focus(); return; }

  let expiryMinutes = null;
  if (expiry) {
    const n = Number(expiry);
    if (!Number.isFinite(n) || n <= 0) { showError('TTL must be a positive number.'); return; }
    expiryMinutes = n;
  }

  setLoading(true);
  resultBox.classList.add('hidden');

  try {
    const res = await fetch('/api/shorten', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, expiryMinutes })
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) { showError(json?.message || 'Error — please try again.'); return; }
    showResult(json);
  } catch {
    showError('Network error — check your connection.');
  } finally {
    setLoading(false);
  }
}

// ── Copy ──────────────────────────────────────────────────────────────────────
async function copyToClipboard() {
  const text = shortUrlLink.textContent;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement('textarea'), {
      value: text, style: 'position:fixed;opacity:0'
    });
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  copyLabel.textContent = 'COPIED ✓';
  copyBtn.style.cssText = 'border-color:var(--green);color:var(--green);';
  setTimeout(() => {
    copyLabel.textContent = 'COPY';
    copyBtn.style.cssText = '';
  }, 2000);
}

// ── Events ────────────────────────────────────────────────────────────────────
shortenBtn.addEventListener('click', shorten);
copyBtn.addEventListener('click', copyToClipboard);
newLinkBtn.addEventListener('click', resetForm);
urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') shorten(); });
urlInput.focus();
