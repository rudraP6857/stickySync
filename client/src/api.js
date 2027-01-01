async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  createWorkspace: (pin, demo = false) =>
    request('/api/workspace/create', {
      method: 'POST',
      body: JSON.stringify({ ...(pin ? { pin } : {}), demo }),
    }),
  clearWorkspace: (pin) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/clear`, {
      method: 'POST',
    }),
  connectByPin: (pin) =>
    request('/api/workspace/connect', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  getWorkspace: (pin) => request(`/api/workspace/${encodeURIComponent(pin)}`),
  changePin: (pin, newPin) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/pin`, {
      method: 'PATCH',
      body: JSON.stringify({ newPin }),
    }),

  addNote: (pin, payload) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateNote: (pin, noteId, payload) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/notes/${encodeURIComponent(noteId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteNote: (pin, noteId) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/notes/${encodeURIComponent(noteId)}`, {
      method: 'DELETE',
    }),

  addArrow: (pin, payload) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/arrows`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateArrow: (pin, arrowId, payload) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/arrows/${encodeURIComponent(arrowId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteArrow: (pin, arrowId) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/arrows/${encodeURIComponent(arrowId)}`, {
      method: 'DELETE',
    }),

  addTracker: (pin, payload) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/trackers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTracker: (pin, trackerId, payload) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/trackers/${encodeURIComponent(trackerId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTracker: (pin, trackerId) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/trackers/${encodeURIComponent(trackerId)}`, {
      method: 'DELETE',
    }),
  addAccount: (pin, trackerId, payload) =>
    request(
      `/api/workspace/${encodeURIComponent(pin)}/trackers/${encodeURIComponent(trackerId)}/accounts`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  deleteAccount: (pin, trackerId, accountId) =>
    request(
      `/api/workspace/${encodeURIComponent(pin)}/trackers/${encodeURIComponent(trackerId)}/accounts/${encodeURIComponent(accountId)}`,
      { method: 'DELETE' }
    ),

  toggleDailyTask: (pin, date, accountId, statusOrDone) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify(
        typeof statusOrDone === 'string'
          ? { date, accountId, status: statusOrDone }
          : { date, accountId, done: statusOrDone }
      ),
    }),

  toggleDailyTasksBulk: (pin, date, accountIds, statusOrDone) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/toggle-bulk`, {
      method: 'PATCH',
      body: JSON.stringify(
        typeof statusOrDone === 'string'
          ? { date, accountIds, status: statusOrDone }
          : { date, accountIds, done: statusOrDone }
      ),
    }),

  backupWorkspace: (pin, backupPin, safeMode = false) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/backup`, {
      method: 'POST',
      body: JSON.stringify({ backupPin, safeMode }),
    }),

  restoreSnapshot: (pin, snapshot) =>
    request(`/api/workspace/${encodeURIComponent(pin)}/snapshot`, {
      method: 'PUT',
      body: JSON.stringify(snapshot),
    }),
};
