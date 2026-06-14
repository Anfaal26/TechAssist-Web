import { useEffect, useState } from 'react';
import { api } from '../api/client';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';

export default function ChatPage() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      loadMessages(activeSessionId);
    } else {
      setMessages([]);
    }
  }, [activeSessionId]);

  async function loadSessions() {
    const data = await api.listSessions();
    setSessions(data.sessions);
    if (data.sessions.length > 0 && !activeSessionId) {
      setActiveSessionId(data.sessions[0].id);
    }
  }

  async function loadMessages(sessionId) {
    const data = await api.getMessages(sessionId);
    setMessages(data.messages);
  }

  async function handleNewSession() {
    const data = await api.createSession('New chat');
    setSessions((prev) => [{ ...data.session, created_at: new Date().toISOString() }, ...prev]);
    setActiveSessionId(data.session.id);
    setMessages([]);
  }

  async function handleSelectSession(sessionId) {
    setActiveSessionId(sessionId);
  }

  async function handleDeleteSession(sessionId) {
    await api.deleteSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
    }
  }

  async function handleSendMessage(content) {
    setError('');
    setMessages((prev) => [
      ...prev,
      { id: `temp-${Date.now()}`, sender: 'USER', content, sources: [] },
    ]);
    setSending(true);
    try {
      const data = await api.sendMessage(activeSessionId, content);
      setMessages((prev) => [
        ...prev,
        { id: `temp-ai-${Date.now()}`, sender: 'AI', content: data.reply, sources: data.sources },
      ]);
      await loadSessions();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="app-layout">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
      />
      <main className="main-content">
        {error && <div className="error-banner">{error}</div>}
        <ChatWindow
          messages={messages}
          onSendMessage={handleSendMessage}
          sending={sending}
          sessionExists={!!activeSessionId}
        />
      </main>
    </div>
  );
}
