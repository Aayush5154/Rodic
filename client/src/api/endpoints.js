import { api } from './client';

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const packageApi = {
  list: () => api.get('/packages'),
  get: (id) => api.get(`/packages/${id}`),
  create: (body) => api.post('/packages', body),
  update: (id, body) => api.patch(`/packages/${id}`, body),
  updateLayer: (id, layerId, body) => api.patch(`/packages/${id}/layers/${layerId}`, body),
  plans: (id) => api.get(`/packages/${id}/plans`),
  updatePlans: (id, plans) => api.put(`/packages/${id}/plans`, { plans }),
};

export const rfiApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, value);
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return api.get(`/rfis${suffix}`);
  },
  get: (id) => api.get(`/rfis/${id}`),
  create: (body) => api.post('/rfis', body),
  update: (id, body) => api.patch(`/rfis/${id}`, body),
  submit: (id, expectedVersion) => api.post(`/rfis/${id}/submit`, { expectedVersion }),
  schedule: (id, expectedVersion, scheduledFor) =>
    api.post(`/rfis/${id}/schedule`, { expectedVersion, scheduledFor }),
  inspect: (id, expectedVersion, inspectionRemarks) =>
    api.post(`/rfis/${id}/inspect`, { expectedVersion, inspectionRemarks }),
  approve: (id, expectedVersion, decisionRemarks) =>
    api.post(`/rfis/${id}/approve`, { expectedVersion, decisionRemarks }),
  reject: (id, expectedVersion, decisionRemarks) =>
    api.post(`/rfis/${id}/reject`, { expectedVersion, decisionRemarks }),
  partialApprove: (id, expectedVersion, approvedRanges, decisionRemarks) =>
    api.post(`/rfis/${id}/partial-approve`, {
      expectedVersion,
      approvedRanges,
      decisionRemarks,
    }),
  revisions: (id) => api.get(`/rfis/${id}/revisions`),
  createRevision: (id, body) => api.post(`/rfis/${id}/revisions`, body),
  audit: (id) => api.get(`/rfis/${id}/audit`),
};

export const progressApi = {
  package: (id) => api.get(`/progress/packages/${id}`),
  monthly: (id) => api.get(`/progress/packages/${id}/monthly`),
  strip: (id) => api.get(`/progress/packages/${id}/strip`),
  stuck: (id) => api.get(`/progress/packages/${id}/stuck`),
};

export const userApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return api.get(`/users${query.toString() ? `?${query}` : ''}`);
  },
  create: (body) => api.post('/users', body),
  update: (id, body) => api.patch(`/users/${id}`, body),
  assignPackages: (id, packageIds) => api.put(`/users/${id}/packages`, { packageIds }),
};

export const auditApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return api.get(`/audit-logs${query.toString() ? `?${query}` : ''}`);
  },
};
