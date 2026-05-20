
import { SignatureService } from '../models/ApiService.js';
import AppState from '../models/AppState.js';
import { showToast, showStep, setLoading, renderSignStep, updateProgress } from '../views/UI.js';
import CanvasController from './CanvasController.js';

const SignController = {
  _currentPage: 1,
  _placedX: null,
  _placedY: null,
  _sigW: 100,
  _sigH: 50,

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
        this._renderPdfPage(); // Renderiza a nova página selecionada
      });
    }

    this._initPlacement();
    updateProgress(AppState.signers);
    
    // Pequeno atraso para garantir que a transição de ecrã ocorreu 
    // e a div de destino já tem largura definida no DOM.
    setTimeout(() => {
      this._renderPdfPage();
    }, 150); 
  },

  async _renderPdfPage() {
    console.log("[PDF.js] 1. A iniciar renderização do PDF...");
    
    if (!window.pdfjsLib) {
      console.error("[PDF.js] ERRO: Biblioteca PDF.js não carregada no window. Verifique o index.html.");
      return;
    }

    const previewWrap = document.getElementById('pdfPreview');
    if (!previewWrap) {
      console.error("[PDF.js] ERRO: Elemento #pdfPreview não encontrado.");
      return;
    }

    let canvas = document.getElementById('pdfPageCanvas');
    if (!canvas) {
      console.log("[PDF.js] 2. A criar o canvas para o PDF...");
      
      // Esconde o fundo antigo (ícone cinzento) sem destruir o HTML original
      const bg = previewWrap.querySelector('.pdf-preview-bg');
      if (bg) bg.style.display = 'none';

      canvas = document.createElement('canvas');
      canvas.id = 'pdfPageCanvas';
      canvas.style.display = 'block';
      
      // Insere o canvas antes do marcador da assinatura
      const marker = document.getElementById('sigMarker');
      if (marker) {
        previewWrap.insertBefore(canvas, marker);
      } else {
        previewWrap.appendChild(canvas);
      }
    }

    const pdfUrl = AppState.pdfUrl;
    console.log("[PDF.js] 3. URL do PDF em memória:", pdfUrl);

    if (!pdfUrl) {
      console.error("[PDF.js] ERRO: AppState.pdfUrl está vazio. O UploadController não gerou a URL.");
      return;
    }

    try {
      console.log("[PDF.js] 4. A carregar o documento através da URL...");
      const pdf = await pdfjsLib.getDocument(pdfUrl).promise;
      console.log("[PDF.js] 5. Documento carregado com sucesso! Total de páginas:", pdf.numPages);

      const page = await pdf.getPage(this._currentPage);
      console.log("[PDF.js] 6. Página capturada:", this._currentPage);

      // Proteção contra clientWidth = 0 (quando a div ainda não está visível no CSS)
      const wrapWidth = previewWrap.clientWidth > 0 ? previewWrap.clientWidth : 500;
      
      const unscaledViewport = page.getViewport({ scale: 1 });
      const scale = wrapWidth / unscaledViewport.width;
      const viewport = page.getViewport({ scale });

      // Ajusta as dimensões do Canvas e do Recipiente
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      previewWrap.style.height = `${viewport.height}px`;

      const renderContext = {
        canvasContext: canvas.getContext('2d'),
        viewport: viewport
      };

      console.log("[PDF.js] 7. A desenhar os pixéis no canvas...");
      await page.render(renderContext).promise;
      console.log("[PDF.js] 8. Renderização concluída com sucesso!");

    } catch (err) {
      console.error("[PDF.js] ERRO CRÍTICO ao renderizar:", err);
    }
  },

  _initPlacement() {
    const preview = document.getElementById('pdfPreview');
    if (!preview) return;
    this._placedX = null;
    this._placedY = null;
    
    preview.style.position = 'relative'; 

    const marker = document.getElementById('sigMarker');
    if (marker) {
      marker.style.display = 'none';
      marker.style.position = 'absolute';
      marker.style.border = '2px dashed #4ecb8d'; 
      marker.style.backgroundColor = 'rgba(78, 203, 141, 0.2)';
      marker.style.pointerEvents = 'none'; // Evita que o marcador bloqueie cliques sucessivos
      marker.style.zIndex = '10'; // Garante que fica por cima do canvas
    }

    preview.addEventListener('click', (e) => {
      // Impede o clique de ativar se estiver a clicar noutro sítio por engano
      if (e.target.id === 'btnClearCanvas' || e.target.id === 'btnApplySignature') return;

      const rect = preview.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this._placedX = x;
      this._placedY = y;

      if (marker) {
        marker.style.display = 'block';
        marker.style.left = (x - this._sigW / 2) + 'px';
        marker.style.top  = (y - this._sigH / 2) + 'px';
        marker.style.width  = this._sigW + 'px';
        marker.style.height = this._sigH + 'px';
      }
    });
  },

  _onDraw() {},

  async _apply() {
    const signer = AppState.currentSigner();
    if (!signer) return;

    const imgData = CanvasController.getDataURL();
    if (!imgData) {
      showToast('Desenhe a sua assinatura antes de aplicar.', 'error');
      return;
    }

    const preview   = document.getElementById('pdfPreview');
    const pdfCanvas = document.getElementById('pdfPageCanvas');
    
    const canvasW = pdfCanvas ? pdfCanvas.width : (preview?.getBoundingClientRect().width || 500);
    const canvasH = pdfCanvas ? pdfCanvas.height : (preview?.getBoundingClientRect().height || 707);

    // Centro do canvas como posição predefinida se o utilizador não clicar
    const rawX = this._placedX ?? canvasW / 2;
    const rawY = this._placedY ?? canvasH * 0.85;

    setLoading(true, 'A aplicar assinatura...');
    try {
      await SignatureService.applySignature(AppState.docId, {
        signerId: String(signer.id),
        imgData,
        page:         this._currentPage,
        x:            Math.round(rawX),
        y:            Math.round(rawY),
        w:            this._sigW,
        h:            this._sigH,
        canvasWidth:  Math.round(canvasW),
        canvasHeight: Math.round(canvasH),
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

      document.getElementById('doneHash').textContent  = data.hash?.slice(0, 24) + '...';
      document.getElementById('doneSize').textContent  = data.sizeKb + ' KB';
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