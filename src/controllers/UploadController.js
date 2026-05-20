/**
 * Controller: Upload
 * Gerencia o passo 1: envio do PDF.
 */

import { DocumentService } from '../models/ApiService.js';
import AppState from '../models/AppState.js';
import { showToast, showStep, setLoading } from '../views/UI.js';

const UploadController = {
  init() {
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const btnUpload = document.getElementById('btnUpload');

    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });

    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('drag-over');
    });

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file) this._handleFile(file);
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) this._handleFile(fileInput.files[0]);
    });

    btnUpload.addEventListener('click', () => this._submit());
  },

  _handleFile(file) {
    if (file.type !== 'application/pdf') {
      showToast('Apenas arquivos PDF são aceitos.', 'error');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('Arquivo muito grande. Máximo: 20MB.', 'error');
      return;
    }

    this._selectedFile = file;

    // === NOVO CÓDIGO AQUI ===
    // Limpa a URL anterior da memória se o usuário escolher outro arquivo
    if (AppState.pdfUrl) {
      URL.revokeObjectURL(AppState.pdfUrl); 
    }
    // Cria uma URL temporária do PDF para ser usada pelo PDF.js no Passo 3
    AppState.pdfUrl = URL.createObjectURL(file);
    // ========================

    const label = document.getElementById('dropzoneLabel');
    const icon = document.getElementById('dropzoneIcon');
    label.textContent = file.name;
    icon.textContent = '✓';
    icon.style.color = 'var(--accent)';
    document.getElementById('btnUpload').disabled = false;
  },

  async _submit() {
    if (!this._selectedFile) return;

    setLoading(true, 'Enviando documento...');
    try {
      const data = await DocumentService.upload(this._selectedFile);
      AppState.docId = data.docId;
      AppState.filename = data.filename;
      AppState.pageCount = data.pageCount;
      AppState.dimensions = data.dimensions;
      AppState.status = 'signing';

      showToast(`"${data.filename}" enviado com sucesso!`, 'success');
      showStep('signers');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  },
};

export default UploadController;