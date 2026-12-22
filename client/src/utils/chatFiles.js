import api from '../api/axios';

// File types that can be sent in chat (must match the server list in uploadMiddleware.js)
export const CHAT_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.rtf', '.odt'];
export const CHAT_MAX_MB = 10;

// Value for the accept="" attribute of the file input
export const CHAT_ACCEPT = CHAT_EXTENSIONS.join(',');

function extensionOf(fileName) {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot).toLowerCase();
}

// Returns an error message, or '' when the file can be sent
export function checkChatFile(file) {
  if (!CHAT_EXTENSIONS.includes(extensionOf(file.name))) {
    return 'This file type cannot be sent. Allowed: images, PDF, Word, Excel, PowerPoint, TXT, CSV, RTF and ODT.';
  }
  if (file.size > CHAT_MAX_MB * 1024 * 1024) return `The file is too large. The maximum size is ${CHAT_MAX_MB} MB.`;
  if (file.size === 0) return 'This file is empty.';
  return '';
}

export function isImageFile(nameOrType) {
  return /^image\//.test(nameOrType) || ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(extensionOf(nameOrType));
}

// A Bootstrap icon that matches the file type
export function fileIcon(fileName) {
  const ext = extensionOf(fileName);
  if (ext === '.pdf') return 'bi-file-earmark-pdf';
  if (['.doc', '.docx', '.rtf', '.odt'].includes(ext)) return 'bi-file-earmark-word';
  if (['.xls', '.xlsx', '.csv'].includes(ext)) return 'bi-file-earmark-excel';
  if (['.ppt', '.pptx'].includes(ext)) return 'bi-file-earmark-ppt';
  if (isImageFile(fileName)) return 'bi-file-earmark-image';
  return 'bi-file-earmark-text';
}

// Chat files are protected, so we download them with the login token.
// Returns a temporary browser address (object URL) for the file.
export async function loadChatFile(messageId) {
  const res = await api.get(`/messages/attachments/${messageId}`, { responseType: 'blob' });
  return URL.createObjectURL(res.data);
}

// Opens a chat file: images and PDFs open in a new tab, other files are downloaded
// with their original name (e.g. report.docx).
export async function openChatFile(message) {
  const { originalName, mimeType } = message.attachment;
  const viewable = mimeType.startsWith('image/') || mimeType === 'application/pdf' || mimeType === 'text/plain';
  const newTab = viewable ? window.open('', '_blank') : null; // open first, so pop-up blockers allow it
  try {
    const url = await loadChatFile(message._id);
    if (viewable && newTab) {
      newTab.location.href = url;
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
  } catch (error) {
    if (newTab) newTab.close();
    throw new Error('The file could not be opened.');
  }
}
