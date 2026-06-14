import { useEffect, useRef, useState } from 'react';

export default function ChatWindow({ messages, onSendMessage, sending, sessionExists }) {
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    onSendMessage(input.trim());
    setInput('');
  }

  return (
    <div className="chat-window">
      <div className="message-list">
        {!sessionExists && (
          <div className="empty-state">
            <h2>Welcome to TechAssist KB</h2>
            <p>Start a new chat or select one from the sidebar.</p>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`message ${msg.sender === 'USER' ? 'user' : 'ai'}`}>
            <div className="message-bubble">
              <p>{msg.content}</p>
              {msg.sources && msg.sources.length > 0 && (
                <div className="sources">
                  <strong>Sources:</strong>
                  <ul>
                    {msg.sources.map((src) => (
                      <li key={src.index}>
                        [{src.index}] {src.documentTitle} (chunk #{src.chunkIndex}, similarity{' '}
                        {src.similarity})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="message ai">
            <div className="message-bubble typing">Thinking…</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form className="message-input" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder={sessionExists ? 'Ask a question…' : 'Start a new chat to begin'}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!sessionExists || sending}
        />
        <button type="submit" disabled={!sessionExists || sending || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
