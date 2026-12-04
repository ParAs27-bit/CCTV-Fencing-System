import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

const client = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
});

export const api = {
  // System Status
  getStatus: () => client.get('/status'),
  getStats: () => client.get('/stats'),

  // Camera
  getCameraStatus: () => client.get('/camera/status'),
  startCamera: (source) => client.post('/camera/start', { source }),
  stopCamera: () => client.post('/camera/stop'),
  getVideoFeedUrl: () => `${API_BASE}/video_feed`,
  getSnapshotUrl: () => `${API_BASE}/snapshot?t=${Date.now()}`,

  // Detections & Alerts
  getDetections: () => client.get('/detections'),
  getAlerts: (params = {}) => client.get('/alerts', { params }),
  getRecentAlerts: (sinceId) => client.get('/alerts/recent', { params: sinceId ? { since_id: sinceId } : {} }),
  clearAlerts: () => client.delete('/alerts'),

  // Virtual Boundary
  getBoundary: () => client.get('/boundary'),
  updateBoundary: (zones) => client.post('/boundary', { zones }),

  // Settings
  getSettings: () => client.get('/settings'),
  updateSettings: (settings) => client.post('/settings', settings),

  // Evidence
  getEvidence: () => client.get('/evidence'),
  getEvidenceImageUrl: (filename) => `${API_BASE}/evidence/${filename}`,
  deleteEvidence: (id) => client.delete(`/evidence/${id}`),
  deleteEvidenceFile: (filename) => client.delete(`/evidence/file/${encodeURIComponent(filename)}`),
  clearEvidence: () => client.delete('/evidence'),
};

export default api;
