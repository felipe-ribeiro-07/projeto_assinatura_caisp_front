/**
 * App: Entry Point
 * Inicializa todos os controllers da aplicação.
 */

import AppState from './models/AppState.js';
import UploadController from './controllers/UploadController.js';
import SignersController from './controllers/SignersController.js';
import SignController from './controllers/SignController.js';
import { showStep } from './views/UI.js';

function init() {
  UploadController.init();
  SignersController.init();

  // SignController é inicializado quando o passo "sign" é ativado
  const origShowStep = window._showStep = showStep;
  // patch para inicializar SignController no momento certo
  document.addEventListener('stepChanged', (e) => {
    if (e.detail === 'sign') {
      SignController.init();
    }
  });

  // botão "novo documento"
  document.getElementById('btnNewDoc')?.addEventListener('click', () => {
    AppState.reset();
    document.getElementById('fileInput').value = '';
    document.getElementById('dropzoneLabel').textContent = 'Arraste o PDF aqui ou clique para selecionar';
    document.getElementById('dropzoneIcon').textContent = '↑';
    document.getElementById('dropzoneIcon').style.color = '';
    document.getElementById('btnUpload').disabled = true;
    showStep('upload');
  });

  showStep('upload');
}

document.addEventListener('DOMContentLoaded', init);
