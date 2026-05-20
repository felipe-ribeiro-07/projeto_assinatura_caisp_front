/**
 * Controller: Signers
 * Gerencia o passo 2: cadastro de signatários.
 */

import { SignatureService } from '../models/ApiService.js';
import AppState from '../models/AppState.js';
import { showToast, showStep, setLoading, renderSignersList } from '../views/UI.js';

const SignersController = {
  _signers: [],

  init() {
    document.getElementById('btnAddSigner').addEventListener('click', () => this._addRow());
    document.getElementById('btnConfirmSigners').addEventListener('click', () => this._submit());
    document.getElementById('btnBackToUpload').addEventListener('click', () => showStep('upload'));
    this._addRow(); // começa com uma linha
  },

  _addRow() {
    this._signers.push({ id: Date.now(), name: '', email: '' });
    renderSignersList(this._signers, {
      onRemove: (id) => this._removeRow(id),
      onChange: (id, field, val) => this._updateRow(id, field, val),
    });
  },

  _removeRow(id) {
    if (this._signers.length === 1) {
      showToast('Deve haver ao menos um signatário.', 'error');
      return;
    }
    this._signers = this._signers.filter(s => s.id !== id);
    renderSignersList(this._signers, {
      onRemove: (id) => this._removeRow(id),
      onChange: (id, field, val) => this._updateRow(id, field, val),
    });
  },

  _updateRow(id, field, val) {
    const s = this._signers.find(s => s.id === id);
    if (s) s[field] = val;
  },

  async _submit() {
    const valid = this._signers.filter(s => s.name.trim());
    if (valid.length === 0) {
      showToast('Informe ao menos um signatário com nome.', 'error');
      return;
    }

    setLoading(true, 'Cadastrando signatários...');
    try {
      const data = await SignatureService.addSigners(
        AppState.docId,
        valid.map(s => ({ id: String(s.id), name: s.name.trim(), email: s.email.trim() || null }))
      );

      AppState.signers = data.signers;
      AppState.currentSignerIndex = 0;
      showToast('Signatários cadastrados!', 'success');
      showStep('sign');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  },
};

export default SignersController;
