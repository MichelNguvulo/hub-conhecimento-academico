const API_BASE = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Erro de rede' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ user: any; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (data: { email: string; password: string; name: string; role?: string }) =>
      request<{ user: any; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    me: () => request<any>('/auth/me'),
  },

  contents: {
    list: (params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      return request<{ data: any[]; pagination: any }>(`/contents${query}`);
    },
    get: (id: string) => request<any>(`/contents/${id}`),
    create: (data: any) =>
      request<any>('/contents', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) =>
      request<any>(`/contents/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<any>(`/contents/${id}`, { method: 'DELETE' }),
  },

  submissions: {
    create: (contentId: string, file: File) => {
      const formData = new FormData();
      formData.append('contentId', contentId);
      formData.append('file', file);
      return fetch(`${API_BASE}/submissions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: formData,
      }).then((r) => { if (!r.ok) return r.json().then(e => { throw new Error(e.error || 'Erro'); }); return r.json(); });
    },
    list: (params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      return request<any[]>(`/submissions${query}`);
    },
    receipt: (id: string, format: 'json' | 'pdf' = 'pdf') =>
      fetch(`${API_BASE}/submissions/${id}/receipt?format=${format}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      }),
    verify: (id: string) => request<any>(`/submissions/${id}/verify`),
    viewFile: (id: string, download = false) =>
      `${API_BASE}/submissions/${id}/file${download ? '?download=1' : ''}`,
  },

  files: {
    upload: (sessionId: string, file: File, category: string, mandatory: boolean) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('sessionId', sessionId);
      formData.append('category', category);
      formData.append('mandatory', String(mandatory));

      return fetch(`${API_BASE}/files/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: formData,
      }).then((r) => r.json());
    },
    viewUrl: (id: string) => `${API_BASE}/files/view/${id}`,
    downloadUrl: (id: string) => `${API_BASE}/files/download/${id}`,
    toggleVisibility: (id: string, visible: boolean) =>
      request<any>(`/files/${id}/visibility`, { method: 'PATCH', body: JSON.stringify({ visible }) }),
    remove: (id: string) => request<any>(`/files/${id}`, { method: 'DELETE' }),
  },

  progress: {
    getContent: (contentId: string) => request<any>(`/progress/content/${contentId}`),
    completeSession: (sessionId: string) =>
      request<any>(`/progress/session/${sessionId}/complete`, { method: 'POST' }),
    dashboard: () => request<any>('/progress/dashboard'),
  },

  disciplines: {
    list: () => request<any[]>('/disciplines'),
    get: (id: string) => request<any>(`/disciplines/${id}`),
    students: (id: string) => request<any[]>(`/disciplines/${id}/students`),
    enroll: (id: string, studentIds: string[]) =>
      request<any>(`/disciplines/${id}/enroll`, { method: 'POST', body: JSON.stringify({ studentIds }) }),
    unenroll: (id: string, studentId: string) =>
      request<any>(`/disciplines/${id}/enroll/${studentId}`, { method: 'DELETE' }),
  },

  sessions: {
    create: (disciplineId: string, data: { contentId: string; title: string; description?: string; order?: number }) =>
      request<any>(`/disciplines/${disciplineId}/sessions`, { method: 'POST', body: JSON.stringify(data) }),
    update: (sessionId: string, data: { title?: string; description?: string; order?: number }) =>
      request<any>(`/disciplines/sessions/${sessionId}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (sessionId: string) =>
      request<any>(`/disciplines/sessions/${sessionId}`, { method: 'DELETE' }),
  },

  links: {
    list: (sessionId: string) => request<any[]>(`/links/session/${sessionId}`),
    create: (data: { sessionId: string; title: string; url: string }) =>
      request<any>('/links', { method: 'POST', body: JSON.stringify(data) }),
    remove: (id: string) => request<any>(`/links/${id}`, { method: 'DELETE' }),
  },

  grades: {
    set: (submissionId: string, grade?: number, feedback?: string) =>
      request<any>(`/submissions/${submissionId}/grade`, {
        method: 'PATCH',
        body: JSON.stringify({ ...(grade !== undefined && { grade }), ...(feedback !== undefined && { feedback }) }),
      }),
  },
};
