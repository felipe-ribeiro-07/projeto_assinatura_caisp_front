/**
 * Model: AppState
 * Estado centralizado da aplicação (sem framework).
 */

const AppState = {
  docId: null,
  filename: null,
  pageCount: 0,
  dimensions: null,
  pdfUrl: null, // <-- Nova propriedade para armazenar a visualização do PDF
  signers: [],
  currentSignerIndex: 0,
  signatures: [], // { signerId, imgData, page, x, y, w, h }
  status: 'idle', // idle | uploading | signing | finalized

  reset() {
    this.docId = null;
    this.filename = null;
    this.pageCount = 0;
    this.dimensions = null;
    
    // Limpa a URL temporária da memória do navegador se ela existir
    if (this.pdfUrl) {
      URL.revokeObjectURL(this.pdfUrl);
    }
    this.pdfUrl = null; // <-- Limpa o estado da URL
    
    this.signers = [];
    this.currentSignerIndex = 0;
    this.signatures = [];
    this.status = 'idle';
  },

  currentSigner() {
    return this.signers[this.currentSignerIndex] || null;
  },

  allSigned() {
    return this.signers.length > 0 &&
      this.signers.every(s => s.status === 'signed');
  },

  signerIsSigned(signerId) {
    return this.signatures.some(s => String(s.signerId) === String(signerId));
  },
};

export default AppState;