import { useEffect, useState } from 'react';
import { fileIcon, loadChatFile, openChatFile } from '../utils/chatFiles';
import { formatFileSize } from '../utils/care';

// Shows a file that was sent in chat.
// Images are shown as a small picture; other files (PDF, Word, Excel...) as a card.
// Clicking opens the image/PDF in a new tab or downloads the other files.
function ChatAttachment({ message, mine, onError }) {
  const { originalName, mimeType, size } = message.attachment;
  const isImage = mimeType.startsWith('image/');
  const [preview, setPreview] = useState(null);

  // Images are protected, so we load them with the login token and show a temporary URL
  useEffect(() => {
    if (!isImage) return undefined;
    let url = null;
    let cancelled = false;
    loadChatFile(message._id)
      .then((objectUrl) => {
        url = objectUrl;
        if (!cancelled) setPreview(objectUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [isImage, message._id]);

  async function open() {
    try {
      await openChatFile(message);
    } catch (error) {
      onError(error.message);
    }
  }

  if (isImage) {
    return (
      <button type="button" className="hp-chat-image btn p-0 border-0" onClick={open} aria-label={`Open image ${originalName}`}>
        {preview
          ? <img src={preview} alt={originalName} />
          : <span className="d-flex align-items-center justify-content-center h-100"><span className="spinner-border spinner-border-sm" aria-hidden="true"></span></span>}
      </button>
    );
  }

  return (
    <button type="button" onClick={open} aria-label={`Open file ${originalName}`}
      className={`hp-chat-file btn btn-sm d-flex align-items-center gap-2 text-start ${mine ? 'btn-light' : 'btn-outline-secondary'}`}>
      <i className={`bi ${fileIcon(originalName)} fs-3`} aria-hidden="true"></i>
      <span className="text-truncate">
        <span className="d-block fw-semibold text-truncate">{originalName}</span>
        <span className="small">{formatFileSize(size)} · click to open</span>
      </span>
    </button>
  );
}

export default ChatAttachment;
