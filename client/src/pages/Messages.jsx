import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import AlertMessage from '../components/AlertMessage';
import EmptyState from '../components/EmptyState';
import { formatDateTime } from '../utils/format';

// Secure messaging between a user and their doctors.
// Messages are saved in MongoDB and delivered instantly with Socket.io.
function Messages() {
  const { personId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const socket = useSocket();
  const bottomRef = useRef(null);

  const [conversations, setConversations] = useState([]);
  const [person, setPerson] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [alert, setAlert] = useState(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get('/messages/conversations');
      setConversations(res.data.conversations);
    } catch (error) {
      setAlert(getErrorMessage(error));
    }
  }, []);

  const loadThread = useCallback(async () => {
    if (!personId) return;
    try {
      const res = await api.get(`/messages/${personId}`);
      setPerson(res.data.person);
      setMessages(res.data.messages);
      loadConversations(); // unread counts changed
    } catch (error) {
      setAlert(getErrorMessage(error));
      setPerson(null);
      setMessages([]);
    }
  }, [personId, loadConversations]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    setAlert(null);
    loadThread();
  }, [loadThread]);

  // New messages arrive through Socket.io
  useEffect(() => {
    if (!socket) return undefined;
    function handleMessage({ message }) {
      const other = String(message.from) === String(user._id) ? String(message.to) : String(message.from);
      if (other === personId) {
        setMessages((list) => (list.some((m) => m._id === message._id) ? list : [...list, message]));
        if (String(message.from) !== String(user._id)) api.get(`/messages/${personId}`).catch(() => {}); // mark as read
      }
      loadConversations();
    }
    socket.on('message', handleMessage);
    return () => socket.off('message', handleMessage);
  }, [socket, personId, user._id, loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed.length > 2000) {
      setAlert('Messages must be 2000 characters or fewer.');
      return;
    }
    setSending(true);
    try {
      const res = await api.post(`/messages/${personId}`, { text: trimmed });
      setMessages((list) => (list.some((m) => m._id === res.data.message._id) ? list : [...list, res.data.message]));
      setText('');
      loadConversations();
    } catch (error) {
      setAlert(getErrorMessage(error));
    } finally {
      setSending(false);
    }
  }

  const displayName = (p) => (p.role === 'doctor' ? `Dr. ${p.name}` : p.name);

  return (
    <div>
      <h1 className="h3 fw-bold mb-1">Messages</h1>
      <p className="text-secondary">Secure messages with {user.role === 'doctor' ? 'your patients' : 'the doctors you have booked'}.</p>

      <div className="row g-3">
        <div className={`col-md-4 ${personId ? 'd-none d-md-block' : ''}`}>
          <div className="card hp-card">
            <div className="list-group list-group-flush">
              {conversations.length === 0 ? (
                <EmptyState icon="bi-chat-dots" title="No conversations"
                  text={user.role === 'doctor' ? 'Patients appear here after they book an appointment.' : 'Book an appointment to message a doctor.'}>
                  {user.role !== 'doctor' && <Link to="/doctors" className="btn btn-sm btn-primary">Find a doctor</Link>}
                </EmptyState>
              ) : conversations.map((c) => (
                <button type="button" key={c.person._id}
                  className={`list-group-item list-group-item-action ${c.person._id === personId ? 'active' : ''}`}
                  onClick={() => navigate(`/messages/${c.person._id}`)} aria-current={c.person._id === personId}>
                  <div className="d-flex justify-content-between">
                    <span className="fw-semibold">{displayName(c.person)}</span>
                    {c.unread > 0 && <span className="badge bg-danger rounded-pill">{c.unread}<span className="visually-hidden"> unread</span></span>}
                  </div>
                  <div className={`small text-truncate ${c.person._id === personId ? '' : 'text-secondary'}`}>
                    {c.lastMessage ? c.lastMessage.text : 'No messages yet'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={`col-md-8 ${personId ? '' : 'd-none d-md-block'}`}>
          <div className="card hp-card">
            {alert && <div className="p-2"><AlertMessage type="danger" message={alert} onClose={() => setAlert(null)} /></div>}
            {!personId || !person ? (
              <EmptyState icon="bi-chat-left-text" title="Choose a conversation" />
            ) : (
              <>
                <div className="card-header bg-white d-flex align-items-center gap-2">
                  <Link to="/messages" className="btn btn-sm btn-link d-md-none" aria-label="Back to conversations"><i className="bi bi-arrow-left" aria-hidden="true"></i></Link>
                  <i className="bi bi-lock-fill text-success" aria-hidden="true"></i>
                  <span className="fw-semibold">{displayName(person)}</span>
                  {person.doctorProfile?.specialization && <span className="small text-secondary">· {person.doctorProfile.specialization}</span>}
                </div>
                <div className="card-body hp-chat-window" role="log" aria-live="polite" aria-label={`Conversation with ${displayName(person)}`}>
                  {messages.length === 0 && <p className="text-secondary text-center small">No messages yet. Say hello!</p>}
                  {messages.map((m) => {
                    const mine = String(m.from) === String(user._id);
                    return (
                      <div key={m._id} className={`d-flex flex-column mb-2 ${mine ? 'align-items-end' : 'align-items-start'}`}>
                        <div className={`hp-bubble ${mine ? 'hp-bubble-me' : 'hp-bubble-them'}`}>
                          <span className="visually-hidden">{mine ? 'You' : displayName(person)}: </span>{m.text}
                        </div>
                        <span className="small text-secondary">{formatDateTime(m.createdAt)}</span>
                      </div>
                    );
                  })}
                  <div ref={bottomRef}></div>
                </div>
                <form className="card-footer bg-white d-flex gap-2" onSubmit={send}>
                  <label htmlFor="message-text" className="visually-hidden">Type a message</label>
                  <input id="message-text" className="form-control" value={text} maxLength={2000} autoComplete="off"
                    onChange={(e) => setText(e.target.value)} placeholder="Type a message..." />
                  <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()} aria-label="Send message">
                    <i className="bi bi-send" aria-hidden="true"></i>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Messages;
