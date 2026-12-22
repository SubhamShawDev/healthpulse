import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatDay, formatTime } from '../utils/care';

// Video consultation using WebRTC.
// How it works (simplified):
//  1. Both people open this page and "join" the call room through Socket.io.
//  2. When the second person joins, the first one creates an "offer" (connection details).
//  3. The other answers, and both exchange network "ICE candidates" through Socket.io.
//  4. The video and audio then travel directly between the two browsers.
// No external server is used. This works on the same computer or the same local network.
const RTC_CONFIG = { iceServers: [] };

function VideoCall() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const socket = useSocket();

  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const peerRef = useRef(null);
  const streamRef = useRef(null);

  const [appointment, setAppointment] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | waiting | connecting | connected | ended | error
  const [message, setMessage] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => {
    api.get(`/appointments/${appointmentId}`)
      .then((res) => {
        setAppointment(res.data.appointment);
        setStatus('ready');
      })
      .catch((error) => {
        setMessage(getErrorMessage(error));
        setStatus('error');
      });
  }, [appointmentId]);

  // Creates the peer connection and connects it to our camera stream
  const createPeer = useCallback(() => {
    const peer = new RTCPeerConnection(RTC_CONFIG);
    streamRef.current.getTracks().forEach((track) => peer.addTrack(track, streamRef.current));
    peer.onicecandidate = (event) => {
      if (event.candidate) socket.emit('call:ice', { candidate: event.candidate });
    };
    peer.ontrack = (event) => {
      if (remoteVideo.current) remoteVideo.current.srcObject = event.streams[0];
      setStatus('connected');
    };
    peer.onconnectionstatechange = () => {
      if (['failed', 'disconnected'].includes(peer.connectionState)) {
        setMessage('The connection was lost.');
      }
    };
    peerRef.current = peer;
    return peer;
  }, [socket]);

  const cleanup = useCallback(() => {
    if (peerRef.current) peerRef.current.close();
    peerRef.current = null;
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Signalling events from the other person
  useEffect(() => {
    if (!socket) return undefined;

    async function onPeerJoined({ name }) {
      // We were waiting: we start the connection by sending an offer
      setMessage(`${name} joined. Connecting...`);
      setStatus('connecting');
      const peer = createPeer();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.emit('call:offer', { sdp: offer });
    }
    async function onOffer({ sdp }) {
      setStatus('connecting');
      const peer = peerRef.current || createPeer();
      await peer.setRemoteDescription(sdp);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      socket.emit('call:answer', { sdp: answer });
    }
    async function onAnswer({ sdp }) {
      if (peerRef.current) await peerRef.current.setRemoteDescription(sdp);
    }
    async function onIce({ candidate }) {
      try {
        if (peerRef.current) await peerRef.current.addIceCandidate(candidate);
      } catch {
        // candidates can arrive before the connection is ready - safe to ignore
      }
    }
    function onPeerLeft({ name }) {
      setMessage(`${name} left the call.`);
      if (peerRef.current) peerRef.current.close();
      peerRef.current = null;
      if (remoteVideo.current) remoteVideo.current.srcObject = null;
      setStatus('waiting');
    }

    socket.on('call:peer-joined', onPeerJoined);
    socket.on('call:offer', onOffer);
    socket.on('call:answer', onAnswer);
    socket.on('call:ice', onIce);
    socket.on('call:peer-left', onPeerLeft);
    return () => {
      socket.off('call:peer-joined', onPeerJoined);
      socket.off('call:offer', onOffer);
      socket.off('call:answer', onAnswer);
      socket.off('call:ice', onIce);
      socket.off('call:peer-left', onPeerLeft);
    };
  }, [socket, createPeer]);

  // Leave the call when the page is closed
  useEffect(() => () => {
    if (socket) socket.emit('call:leave');
    cleanup();
  }, [socket, cleanup]);

  async function joinCall() {
    setMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('This browser does not support video calls. Please use a recent version of Chrome, Edge or Firefox.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (localVideo.current) localVideo.current.srcObject = stream;
    } catch {
      setMessage('Could not use your camera or microphone. Please allow access in your browser and try again.');
      return;
    }
    socket.emit('call:join', { appointmentId }, (reply) => {
      if (!reply?.ok) {
        setMessage(reply?.message || 'Could not join the call.');
        cleanup();
        setStatus('ready');
        return;
      }
      setStatus(reply.waiting ? 'waiting' : 'connecting');
      if (reply.waiting) setMessage('Waiting for the other person to join...');
    });
  }

  function leaveCall() {
    socket.emit('call:leave');
    cleanup();
    setStatus('ended');
  }

  function toggleTrack(kind) {
    const track = streamRef.current?.getTracks().find((t) => t.kind === kind);
    if (!track) return;
    track.enabled = !track.enabled;
    if (kind === 'audio') setMicOn(track.enabled);
    else setCamOn(track.enabled);
  }

  if (status === 'loading') return <LoadingSpinner />;
  if (status === 'error') {
    return (
      <div>
        <AlertMessage type="danger" message={message} />
        <Link to="/appointments">Back to appointments</Link>
      </div>
    );
  }

  const otherName = user.role === 'doctor' ? appointment.user?.name : `Dr. ${appointment.doctor?.name}`;
  const inCall = ['waiting', 'connecting', 'connected'].includes(status);

  return (
    <div className="mx-auto" style={{ maxWidth: 960 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h4 fw-bold mb-0">Video consultation with {otherName}</h1>
          <div className="text-secondary small">{formatDay(appointment.startAt)}, {formatTime(appointment.startAt)}–{formatTime(appointment.endAt)}</div>
        </div>
        <Link to="/appointments" className="btn btn-sm btn-outline-secondary">Back to appointments</Link>
      </div>

      {message && <div className="alert alert-info" role="status">{message}</div>}

      <div className="position-relative mb-3">
        <video ref={remoteVideo} className="hp-video-remote" autoPlay playsInline aria-label={`Video of ${otherName}`}></video>
        <video ref={localVideo} className="hp-video-local" autoPlay playsInline muted aria-label="Your camera"></video>
        {status !== 'connected' && (
          <div className="position-absolute top-50 start-50 translate-middle text-white text-center">
            <i className="bi bi-camera-video fs-1" aria-hidden="true"></i>
            <div>{status === 'ended' ? 'You left the call.' : status === 'ready' ? 'Press "Join call" to start.' : 'Waiting for video...'}</div>
          </div>
        )}
      </div>

      <div className="d-flex justify-content-center gap-2">
        {!inCall ? (
          <button type="button" className="btn btn-primary btn-lg" onClick={joinCall} disabled={!socket}>
            <i className="bi bi-camera-video me-2" aria-hidden="true"></i>{status === 'ended' ? 'Rejoin call' : 'Join call'}
          </button>
        ) : (
          <>
            <button type="button" className={`btn btn-lg ${micOn ? 'btn-outline-secondary' : 'btn-warning'}`} onClick={() => toggleTrack('audio')}
              aria-pressed={!micOn} aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}>
              <i className={`bi ${micOn ? 'bi-mic' : 'bi-mic-mute'}`} aria-hidden="true"></i>
            </button>
            <button type="button" className={`btn btn-lg ${camOn ? 'btn-outline-secondary' : 'btn-warning'}`} onClick={() => toggleTrack('video')}
              aria-pressed={!camOn} aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}>
              <i className={`bi ${camOn ? 'bi-camera-video' : 'bi-camera-video-off'}`} aria-hidden="true"></i>
            </button>
            <button type="button" className="btn btn-danger btn-lg" onClick={leaveCall}>
              <i className="bi bi-telephone-x me-2" aria-hidden="true"></i>Leave
            </button>
          </>
        )}
        {status === 'ended' && (
          <button type="button" className="btn btn-outline-primary btn-lg" onClick={() => navigate('/appointments')}>Done</button>
        )}
      </div>
      <p className="small text-secondary text-center mt-3 mb-0">
        <i className="bi bi-lock me-1" aria-hidden="true"></i>
        The video goes directly between your browsers and is not recorded. You can also use <Link to={`/messages/${user.role === 'doctor' ? appointment.user?._id : appointment.doctor?._id}`}>secure messages</Link>.
      </p>
    </div>
  );
}

export default VideoCall;
