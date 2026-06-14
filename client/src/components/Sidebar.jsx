import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ sessions, activeSessionId, onSelectSession, onNewSession, onDeleteSession }) {
  const { user, logout } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  async function loadDocuments() {
    try {
      const data = await api.listDocuments();
      setDocuments(data.documents);
    } catch {
      // ignore on initial load
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError('');
    try {
      await api.uploadDocument(file);
      await loadDocuments();
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteDocument(id) {
    await api.deleteDocument(id);
    await loadDocuments();
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2>TechAssist KB</h2>
        <div className="user-info">
          <span>{user?.name}</span>
          <button className="link-button" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <button className="new-chat-button" onClick={onNewSession}>
        + New chat
      </button>

      <div className="sidebar-section">
        <h3>Chat history</h3>
        <ul className="session-list">
          {sessions.map((session) => (
            <li
              key={session.id}
              className={session.id === activeSessionId ? 'active' : ''}
              onClick={() => onSelectSession(session.id)}
            >
              <span className="session-title">{session.title}</span>
              <button
                className="delete-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSession(session.id);
                }}
                title="Delete chat"
              >
                ×
              </button>
            </li>
          ))}
          {sessions.length === 0 && <li className="empty">No conversations yet</li>}
        </ul>
      </div>

      <div className="sidebar-section">
        <h3>Knowledge base</h3>
        <label className="upload-button">
          {uploading ? 'Uploading…' : 'Upload document (.txt / .pdf)'}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.pdf"
            onChange={handleFileChange}
            disabled={uploading}
            hidden
          />
        </label>
        {uploadError && <div className="error-banner small">{uploadError}</div>}

        <ul className="document-list">
          {documents.map((doc) => (
            <li key={doc.id}>
              <span className="doc-title" title={doc.title}>
                {doc.title}
              </span>
              <span className="doc-meta">{doc.chunk_count} chunks</span>
              <button className="delete-button" onClick={() => handleDeleteDocument(doc.id)} title="Delete document">
                ×
              </button>
            </li>
          ))}
          {documents.length === 0 && <li className="empty">No documents uploaded</li>}
        </ul>
      </div>
    </aside>
  );
}
