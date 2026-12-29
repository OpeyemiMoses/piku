import React from 'react';

export interface ChatPanelProps {
  companionName: string;
  messages: any[];
  chatInput: string;
  busy: boolean;
  onChangeInput: (value: string) => void;
  onSendMessage: (message: string) => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  companionName,
  messages,
  chatInput,
  busy,
  onChangeInput,
  onSendMessage,
}) => {
  return (
    <div className="clean-card">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 12,
          borderBottom: '1px solid var(--line)',
          marginBottom: 12,
        }}
      >
        <div>
          <div className="section-kicker">Grounded in verified memories</div>
          <h2 className="section-heading">Chat with {companionName}</h2>
        </div>
        <span style={{ fontSize: 11.5, fontWeight: 800, color: '#1A9859' }}>● Awake</span>
      </div>

      <div className="chat-stream">
        {messages.length === 0 && (
          <div className="chat-bubble companion">
            Hi!! Say hello or ask me about my day, my outfit, or where I want to explore next!
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`chat-bubble ${m.role}`}>
            <div>{m.content}</div>
            {m.role === 'companion' && (
              <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 4, fontWeight: 700 }}>
                {m.connector_used ? 'Fly.io OpenRouter Connector' : 'Local voice'}
                {Array.isArray(m.referenced_memory_ids) && m.referenced_memory_ids.length > 0
                  ? ` · ${m.referenced_memory_ids.length} memories`
                  : ''}
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          const msg = chatInput.trim();
          if (!msg) return;
          onChangeInput('');
          onSendMessage(msg);
        }}
      >
        <input
          placeholder={`Message ${companionName}...`}
          value={chatInput}
          onChange={(e) => onChangeInput(e.target.value)}
        />
        <button className="chat-send-btn" disabled={busy} type="submit" aria-label="Send">
          ↑
        </button>
      </form>
    </div>
  );
};
