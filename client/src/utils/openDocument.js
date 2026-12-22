import api from '../api/axios';

// Documents are protected, so they cannot be opened with a normal link.
// We download the file with the login token and open it in a new tab.
export default async function openDocument(documentId) {
  const newTab = window.open('', '_blank'); // open first, so pop-up blockers allow it
  try {
    const res = await api.get(`/documents/${documentId}/file`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    if (newTab) newTab.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
  } catch (error) {
    if (newTab) newTab.close();
    throw new Error('The document could not be opened. You may no longer have access to it.');
  }
}
