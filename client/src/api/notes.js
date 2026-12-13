import http from './http.js';

export async function fetchNotes() {
  const { data } = await http.get('/api/notes');
  return data;
}

export async function fetchNote(noteId) {
  const { data } = await http.get(`/api/notes/${noteId}`);
  return data;
}

export async function createNote(title) {
  const { data } = await http.post('/api/notes', { title });
  return data;
}

export async function renameNote(noteId, title) {
  const { data } = await http.patch(`/api/notes/${noteId}`, { title });
  return data;
}

export async function deleteNote(noteId) {
  const { data } = await http.delete(`/api/notes/${noteId}`);
  return data;
}

export async function fetchCollaborators(noteId) {
  const { data } = await http.get(`/api/notes/${noteId}/share`);
  return data;
}

export async function shareNote(noteId, { email, role }) {
  const { data } = await http.post(`/api/notes/${noteId}/share`, { email, role });
  return data;
}

export async function updateCollaboratorRole(noteId, userId, role) {
  const { data } = await http.patch(`/api/notes/${noteId}/share/${userId}`, { role });
  return data;
}

export async function revokeNoteAccess(noteId, userId) {
  const { data } = await http.delete(`/api/notes/${noteId}/share/${userId}`);
  return data;
}

export async function fetchVersions(noteId) {
  const { data } = await http.get(`/api/notes/${noteId}/versions`);
  return data;
}

export async function createVersion(noteId, label) {
  const { data } = await http.post(`/api/notes/${noteId}/versions`, { label });
  return data;
}

export async function fetchVersionDetail(noteId, versionId) {
  const { data } = await http.get(`/api/notes/${noteId}/versions/${versionId}`);
  return data;
}

export async function restoreVersion(noteId, versionId) {
  const { data } = await http.post(`/api/notes/${noteId}/versions/${versionId}/restore`);
  return data;
}
