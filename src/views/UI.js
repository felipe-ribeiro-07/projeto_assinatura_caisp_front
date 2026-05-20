/**
 * View: UI
 * Funções puras de renderização e manipulação do DOM.
 */

// ─── Steps ────────────────────────────────────────────────────────────────────

export function showStep(step) {
  document.querySelectorAll('.step-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById(`step-${step}`);
  if (panel) panel.classList.add('active');
  document.dispatchEvent(new CustomEvent('stepChanged', { detail: step }));

  // stepper indicator
  document.querySelectorAll('.stepper-item').forEach(el => {
    el.classList.remove('active', 'done');
  });
  const order = ['upload', 'signers', 'sign', 'done'];
  const idx = order.indexOf(step);
  order.forEach((s, i) => {
    const el = document.querySelector(`.stepper-item[data-step="${s}"]`);
    if (!el) return;
    if (i < idx) el.classList.add('done');
    if (i === idx) el.classList.add('active');
  });
}

// ─── Loading ──────────────────────────────────────────────────────────────────

export function setLoading(active, msg = 'Aguarde...') {
  const overlay = document.getElementById('loadingOverlay');
  const text = document.getElementById('loadingText');
  if (!overlay) return;
  overlay.classList.toggle('visible', active);
  if (text) text.textContent = msg;
}

// ─── Toast ────────────────────────────────────────────────────────────────────

export function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;

  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span>${message}</span>`;

  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 350);
  }, 3500);
}

// ─── Signers List ─────────────────────────────────────────────────────────────

export function renderSignersList(signers, { onRemove, onChange }) {
  const container = document.getElementById('signersList');
  container.innerHTML = '';

  signers.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'signer-row';
    row.innerHTML = `
      <div class="signer-index">${i + 1}</div>
      <input
        class="input signer-name"
        type="text"
        placeholder="Nome completo *"
        value="${s.name}"
        data-id="${s.id}"
        data-field="name"
      />
      <input
        class="input signer-email"
        type="email"
        placeholder="E-mail (opcional)"
        value="${s.email}"
        data-id="${s.id}"
        data-field="email"
      />
      <button class="btn-remove" data-id="${s.id}" title="Remover">✕</button>
    `;
    container.appendChild(row);

    row.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('input', () => onChange(s.id, inp.dataset.field, inp.value));
    });
    row.querySelector('.btn-remove').addEventListener('click', () => onRemove(s.id));
  });
}

// ─── Sign Step ────────────────────────────────────────────────────────────────

export function renderSignStep(signer, allSigners, pageCount, alreadySigned) {
  const nameEl = document.getElementById('currentSignerName');
  if (nameEl) nameEl.textContent = signer.name;

  const emailEl = document.getElementById('currentSignerEmail');
  if (emailEl) emailEl.textContent = signer.email ? `(${signer.email})` : '';

  // tabs of all signers
  const tabs = document.getElementById('signerTabs');
  if (tabs) {
    tabs.innerHTML = allSigners.map((s, i) => `
      <div class="signer-tab ${s.status === 'signed' ? 'done' : ''} ${s.id === signer.id ? 'current' : ''}">
        <span class="tab-num">${i + 1}</span>
        <span class="tab-name">${s.name}</span>
        ${s.status === 'signed' ? '<span class="tab-check">✓</span>' : ''}
      </div>
    `).join('');
  }

  const pageInput = document.getElementById('sigPage');
  if (pageInput) {
    pageInput.max = pageCount;
    pageInput.value = pageCount; // default: última página
  }

  const btnApply = document.getElementById('btnApplySignature');
  const btnFinalize = document.getElementById('btnFinalizeDoc');
  if (btnApply) btnApply.style.display = alreadySigned ? 'none' : 'inline-flex';
  if (btnFinalize) btnFinalize.style.display = 'none';
}

// ─── Progress Bar ─────────────────────────────────────────────────────────────

export function updateProgress(signers) {
  const signed = signers.filter(s => s.status === 'signed').length;
  const total = signers.length;
  const pct = total > 0 ? Math.round((signed / total) * 100) : 0;

  const bar = document.getElementById('progressBar');
  const label = document.getElementById('progressLabel');
  if (bar) bar.style.width = pct + '%';
  if (label) label.textContent = `${signed} de ${total} assinaturas`;
}
