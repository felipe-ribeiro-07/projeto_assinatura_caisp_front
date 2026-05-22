import { SignatureService } from '../models/ApiService.js';
import AppState from '../models/AppState.js';
import { showToast, showStep, setLoading, renderSignStep, updateProgress } from '../views/UI.js';
import CanvasController from './CanvasController.js';

const SignController = {
  _currentPage: 1,
  _placedNX: null,   // coordenada X normalizada 0–1 (relativa ao canvas do PDF)
  _placedNY: null,   // coordenada Y normalizada 0–1
  // Tamanho da assinatura também normalizado (250px / canvasW, 50px / canvasH)
  _sigWRatio: 0.28,  // ~28% da largura da página — ajuste conforme preferir
  _sigHRatio: 0.06,  // ~6% da altura da página

  init() {
    this._renderCurrentSigner();
  },

  _renderCurrentSigner() {
    const signer = AppState.currentSigner();
    if (!signer) return;

    renderSignStep(signer, AppState.signers, AppState.pageCount, AppState.signerIsSigned(signer.id));
    CanvasController.init('sigCanvas', () => this._onDraw());

    document.getElementById('btnClearCanvas').addEventListener('click', () => {
      CanvasController.clear();
    });

    document.getElementById('btnApplySignature').addEventListener('click', () => this._apply());
    document.getElementById('btnFinalizeDoc').addEventListener('click', () => this._finalize());

    const pageInput = document.getElementById('sigPage');
    if (pageInput) {
      pageInput.max = AppState.pageCount;
      pageInput.addEventListener('change', () => {
        this._currentPage = Math.max(1, Math.min(Number(pageInput.value), AppState.pageCount));
        pageInput.value = this._currentPage;
        this._placedNX = null;
        this._placedNY = null;
        const marker = document.getElementById('sigMarker');
        if (marker) marker.style.display = 'none';
        this._renderPdfPage();
      });
    }

    this._initPlacement();
    updateProgress(AppState.signers);

    setTimeout(() => this._renderPdfPage(), 150);
  },

  async _renderPdfPage() {
    if (!window.pdfjsLib) return;

    const previewWrap = document.getElementById('pdfPreview');
    if (!previewWrap) return;

    let canvas = document.getElementById('pdfPageCanvas');
    if (!canvas) {
      const bg = previewWrap.querySelector('.pdf-preview-bg');
      if (bg) bg.style.display = 'none';

      canvas = document.createElement('canvas');
      canvas.id = 'pdfPageCanvas';
      canvas.style.cssText = 'display:block; width:100%; position:relative; z-index:1;';

      const marker = document.getElementById('sigMarker');
      marker
        ? previewWrap.insertBefore(canvas, marker)
        : previewWrap.appendChild(canvas);
    }

    if (!AppState.pdfUrl) return;

    try {
      const pdf = await pdfjsLib.getDocument(AppState.pdfUrl).promise;
      const page = await pdf.getPage(this._currentPage);

      const wrapWidth = previewWrap.clientWidth > 0 ? previewWrap.clientWidth : 500;
      const baseVp = page.getViewport({ scale: 1 });
      const scale = wrapWidth / baseVp.width;
      const viewport = page.getViewport({ scale });

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      previewWrap.style.height = `${viewport.height}px`;

      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    } catch (err) {
      console.error('[PDF.js] Erro ao renderizar:', err);
    }
  },

  _initPlacement() {
    const preview = document.getElementById('pdfPreview');
    if (!preview) return;

    this._placedNX = null;
    this._placedNY = null;
    preview.style.position = 'relative';

    const marker = document.getElementById('sigMarker');
    if (marker) {
      marker.style.cssText = `
        display: none;
        position: absolute;
        border: 2px dashed #4ecb8d;
        background: rgba(78,203,141,0.18);
        pointer-events: none;
        z-index: 10;
        border-radius: 3px;
      `;
    }

    preview.addEventListener('click', (e) => {
      const pdfCanvas = document.getElementById('pdfPageCanvas');
      if (!pdfCanvas) return;

      // Rect do canvas em pixels de tela
      const rect = pdfCanvas.getBoundingClientRect();

      // Posição do clique em pixels de tela, dentro do canvas
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      // ── Normaliza para 0–1 (independente de zoom/DPI/escala CSS) ──────────
      // Ajusta para enviar a coordenada do canto superior esquerdo, alinhando com o marcador
      this._placedNX = (clickX / rect.width) - (this._sigWRatio / 2);
      this._placedNY = (clickY / rect.height) - (this._sigHRatio / 2);

      // ── Marcador visual: posiciona em % da div (pixels de tela) ───────────
      if (marker) {
        const previewRect = preview.getBoundingClientRect();
        const mX = e.clientX - previewRect.left;
        const mY = e.clientY - previewRect.top;

        // Tamanho do marcador em pixels de tela, proporcional ao canvas
        const mW = rect.width * this._sigWRatio;
        const mH = rect.height * this._sigHRatio;

        marker.style.display = 'block';
        marker.style.left = `${mX - mW / 2}px`;
        marker.style.top = `${mY - mH / 2}px`;
        marker.style.width = `${mW}px`;
        marker.style.height = `${mH}px`;
      }

      console.log(`[Placement] normalizado=(${this._placedNX.toFixed(4)}, ${this._placedNY.toFixed(4)})`);
    });
  },

  _onDraw() { },

  async _apply() {
    const signer = AppState.currentSigner();
    if (!signer) return;

    const imgData = CanvasController.getDataURL();
    if (!imgData) {
      showToast('Desenhe a sua assinatura antes de aplicar.', 'error');
      return;
    }

    // Usa posição central da página como fallback se o usuário não clicar
    // Ajustado também para representar o canto superior esquerdo e ficar centralizado
    const nx = this._placedNX ?? (0.50 - (this._sigWRatio / 2));
    const ny = this._placedNY ?? (0.85 - (this._sigHRatio / 2));

    setLoading(true, 'A aplicar assinatura...');
    try {
      await SignatureService.applySignature(AppState.docId, {
        signerId: String(signer.id),
        imgData,
        page: this._currentPage,
        // Coordenadas normalizadas 0–1 (o backend multiplica pelo tamanho real do PDF)
        nx,
        ny,
        nw: this._sigWRatio,
        nh: this._sigHRatio,
      });

      const s = AppState.signers.find(s => s.id === signer.id);
      if (s) s.status = 'signed';
      AppState.signatures.push({ signerId: signer.id });

      showToast(`Assinatura de "${signer.name}" registada!`, 'success');
      updateProgress(AppState.signers);

      const nextIndex = AppState.signers.findIndex(
        (s, i) => i > AppState.currentSignerIndex && s.status !== 'signed'
      );
      if (nextIndex !== -1) {
        AppState.currentSignerIndex = nextIndex;
        this._renderCurrentSigner();
      } else {
        document.getElementById('btnFinalizeDoc').style.display = 'inline-flex';
        document.getElementById('btnApplySignature').style.display = 'none';
        showToast('Todos assinaram! Finalize o documento.', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  },

  async _finalize() {
    setLoading(true, 'A finalizar documento...');
    try {
      const data = await SignatureService.finalize(AppState.docId);
      AppState.status = 'finalized';
      showStep('done');

      const link = document.getElementById('downloadLink');
      if (link) {
        link.href = `http://localhost:3001${data.downloadUrl}`;
        link.download = data.filename;
      }

      document.getElementById('doneHash').textContent = data.hash?.slice(0, 24) + '...';
      document.getElementById('doneSize').textContent = data.sizeKb + ' KB';
      document.getElementById('donePages').textContent = data.pageCount + ' páginas';

      showToast('Documento finalizado com sucesso!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  },
};

export default SignController;