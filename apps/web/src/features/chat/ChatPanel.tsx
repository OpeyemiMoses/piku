import React, { useEffect, useRef } from 'react';

export interface ChatSemanticHit {
  memoryId: string;
  summary: string;
  category: string;
  destinationId: string | null;
  emotionalContext: string | null;
  score: number;
  source: 'pinecone' | 'local_semantic';
}

export interface ChatPanelProps {
  companionName: string;
  speciesSlug: string;
  avatarBg: string;
  messages: any[];
  chatInput: string;
  busy: boolean;
  pineconeConfigured?: boolean;
  lastSemanticHits?: ChatSemanticHit[];
  lastRecallSource?: 'pinecone' | 'local_semantic' | null;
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
  pineconeConfigured = false,
  lastSemanticHits = [],
  lastRecallSource = null,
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

  const lastCompanionIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.role === 'companion') return i;
    }
    return -1;
  })();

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
            <div className="section-kicker">
              {pineconeConfigured ? 'Pinecone Semantic Memory' : 'Semantic Long-Term Memory'}
            </div>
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
              Hi!! Say hello or ask me about my adventures, my favorite spots, or what I remember!
            </div>
          </div>
        )}
        {messages.map((m, idx) => {
          const isCompanion = m.role === 'companion';
          const showHits = isCompanion && idx === lastCompanionIdx && lastSemanticHits.length > 0;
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
                  <div style={{ fontSize: 10.5, opacity: 0.65, marginTop: 4, fontWeight: 700 }}>
                    {m.connector_used ? 'Fly.io OpenRouter Connector' : 'Local voice'}
                    {Array.isArray(m.referenced_memory_ids) && m.referenced_memory_ids.length > 0
                      ? ` · ${m.referenced_memory_ids.length} memories recalled`
                      : ''}
                  </div>
                )}
                {showHits && (
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 7,
                      borderTop: '1px dashed rgba(30, 50, 40, 0.14)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#1F6D48' }}>
                      {lastRecallSource === 'pinecone'
                        ? 'Recalled via Pinecone Vector Memory'
                        : 'Recalled via Semantic Memory Brain'}
                    </div>
                    {lastSemanticHits.slice(0, 3).map((hit) => (
                      <div
                        key={hit.memoryId}
                        style={{
                          fontSize: 11,
                          lineHeight: 1.35,
                          background: 'rgba(26, 152, 89, 0.08)',
                          borderRadius: 10,
                          padding: '5px 8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 8,
                        }}
                      >
                        <span style={{ color: '#24342B' }}>{hit.summary}</span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            color: '#157347',
                            background: 'rgba(255,255,255,0.85)',
                            padding: '2px 6px',
                            borderRadius: 99,
                            flexShrink: 0,
                          }}
                        >
                          {Math.round(hit.score * 100)}%
                        </span>
                      </div>
                    ))}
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
