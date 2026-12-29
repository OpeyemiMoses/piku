import React, { useEffect, useRef } from 'react';

export interface ChatPanelProps {
  companionName: string;
  speciesSlug: string;
  avatarBg: string;
  messages: any[];
  chatInput: string;
  busy: boolean;
  onChangeInput: (value: string) => void;
  onSendMessage: (message: string) => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  companionName,
  speciesSlug,
  avatarBg,
  messages,
  chatInput,
  busy,
  onChangeInput,
  onSendMessage,
}) => {
  const streamRef = useRef<HTMLDivElement | null>(null);
  const avatarSrc = `/pet-avatars/${speciesSlug || 'easter_bunny'}.png`;

  useEffect(() => {
    const el = streamRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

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
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="chat-avatar header" style={{ background: avatarBg }}>
            <img src={avatarSrc} alt={companionName} />
          </div>
          <div>
            <div className="section-kicker">Grounded in verified memories</div>
            <h2 className="section-heading">Chat with {companionName}</h2>
          </div>
        </div>
        <span style={{ fontSize: 11.5, fontWeight: 800, color: '#1A9859', flexShrink: 0 }}>● Awake</span>
      </div>

      <div className="chat-stream" ref={streamRef}>
        {messages.length === 0 && (
          <div className="chat-row companion">
            <div className="chat-avatar" style={{ background: avatarBg }}>
              <img src={avatarSrc} alt={companionName} />
            </div>
            <div className="chat-bubble companion">
              Hi!! Say hello or ask me about my day, my outfit, or where I want to explore next!
            </div>
          </div>
        )}
        {messages.map((m) => {
          const isCompanion = m.role === 'companion';
          return (
            <div key={m.id} className={`chat-row ${isCompanion ? 'companion' : 'player'}`}>
              {isCompanion && (
                <div className="chat-avatar" style={{ background: avatarBg }}>
                  <img src={avatarSrc} alt={companionName} />
                </div>
              )}
              <div className={`chat-bubble ${isCompanion ? 'companion' : 'player'}`}>
                <div>{m.content}</div>
                {isCompanion && (
                  <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 4, fontWeight: 700 }}>
                    {m.connector_used ? 'Fly.io OpenRouter Connector' : 'Local voice'}
                    {Array.isArray(m.referenced_memory_ids) && m.referenced_memory_ids.length > 0
                      ? ` · ${m.referenced_memory_ids.length} memories`
                      : ''}
                  </div>
                )}
              </div>
            </div>
          );
        })}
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
