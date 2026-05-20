/**
 * Model: ApiService
 * Centraliza a comunicação com o backend AssineDoc.
 */

const BASE_URL = 'http://localhost:3001';

async function request(method, path, body = null, isFormData = false) {
  const opts = { method, headers: {} };

  if (body && !isFormData) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  } else if (body) {
    opts.body = body; // FormData
  }

  const res = await fetch(`${BASE_URL}${path}`, opts);
  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data.error || `Erro ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return data;
}

// ─── DocumentService ──────────────────────────────────────────────────────────

const DocumentService = {
  async upload(file) {
    const form = new FormData();
    form.append('file', file);
    return request('POST', '/api/documents/upload', form, true);
  },

  async getById(docId) {
    return request('GET', `/api/documents/${docId}`);
  },

  async listSigned() {
    return request('GET', '/api/documents');
  },

  async remove(docId) {
    return request('DELETE', `/api/documents/${docId}`);
  },

  getDownloadUrl(downloadUrl) {
    return `${BASE_URL}${downloadUrl}`;
  },
};

// ─── SignatureService ─────────────────────────────────────────────────────────

const SignatureService = {
  async addSigners(docId, signers) {
    return request('POST', `/api/signatures/${docId}/signers`, { signers });
  },

  async applySignature(docId, payload) {
    return request('POST', `/api/signatures/${docId}/apply`, payload);
  },

  async finalize(docId) {
    return request('POST', `/api/signatures/${docId}/finalize`);
  },

  async getStatus(docId) {
    return request('GET', `/api/signatures/${docId}/status`);
  },
};

export { DocumentService, SignatureService };
