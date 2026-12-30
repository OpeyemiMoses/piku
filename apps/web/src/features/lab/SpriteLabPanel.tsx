import React, { useState } from 'react';
import type { ChatSemanticHit } from '../chat/ChatPanel.tsx';
import type { ClientVoiceProfile } from '../../shared/lib/pet-voice.ts';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';

export interface DeepgramVoiceStatusView {
  configured: boolean;
  provider: 'deepgram';
  connectionId: string;
  sttModel: string;
  gatewayUrlPreview: string;
  activeVoice: ClientVoiceProfile;
  allVoices: ClientVoiceProfile[];
}

export interface BoxVaultFileView {
  id: string;
  folder: 'Diaries' | 'Photos' | 'Mailbox';
  fileName: string;
  sourceType: 'diary' | 'photo' | 'caretaker_letter' | 'companion_reply';
  contentPreview: string;
  syncedToBox: boolean;
  readByCompanion: boolean;
  companionReaction: string | null;
  createdAt: string;
}

export interface BoxVaultStatusView {
  configured: boolean;
  provider: 'box';
  connectionId: string;
  rootFolderName: string;
  vaultPath: string;
  gatewayUrlPreview: string;
  archivedDiaries: number;
  archivedPhotos: number;
  mailboxLetters: number;
  unreadLetters: number;
  lastSyncedAt: string | null;
  files: BoxVaultFileView[];
}

export interface WorkosAuditEventView {
  id: string;
  action: string;
  actorType: 'caretaker' | 'sprite_agent';
  targetType: string;
  targetId: string;
  status: 'recorded' | 'synced_workos' | 'fallback';
  createdAt: string;
}

export interface WorkosIdentityStatusView {
  configured: boolean;
  provider: 'workos';
  clientId: string;
  organizationId: string | null;
  redirectUri: string;
  authKitUrl: string | null;
  linkedWorkosUserId: string | null;
  authProvider: 'local' | 'workos_authkit';
  agentBlueprint: {
    blueprintId: string;
    spriteId: string;
    delegatedCaretakerEmail: string;
    allowedConnectors: string[];
    grantedScopes: string[];
    zeroRawKeysOnSprite: boolean;
  };
  recentAuditEvents: WorkosAuditEventView[];
}

export interface MemoryBrainPattern {
  id: string;
  label: string;
  detail: string;
  count: number;
  category: string;
}

export interface MemoryBrainStatusView {
  configured: boolean;
  provider: 'pinecone';
  connectionId: string;
  indexName: string;
  embedModel: string;
  namespace: string;
  gatewayUrlPreview: string;
  totalMemories: number;
  syncedMemories: number;
  lastSyncedAt: string | null;
  patterns: MemoryBrainPattern[];
}

export interface SpriteLabPanelProps {
  simMinutes: number;
  onChangeSimMinutes: (minutes: number) => void;
  jobs: any[];
  connectorCalls: any[];
  assetContract: Record<string, unknown>;
  memoryBrainStatus: MemoryBrainStatusView | null;
  voiceStatus: DeepgramVoiceStatusView | null;
  boxVaultStatus: BoxVaultStatusView | null;
  workosStatus: WorkosIdentityStatusView | null;
  speakingKey?: string | null;
  onPreviewCuteVoice: (speciesSlug?: string) => void;
  onStopCuteVoice: () => void;
  onSearchMemoryBrain: (query: string, category?: string) => Promise<{
    hits: ChatSemanticHit[];
    source: 'pinecone' | 'local_semantic';
  }>;
  onSyncMemoryBrain: () => Promise<void>;
  onSyncBoxVault: () => Promise<void>;
  onDropBoxLetter: (title: string, message: string) => Promise<void>;
  onCheckBoxMailbox: () => Promise<void>;
  onVerifyWorkosDelegation: () => Promise<void>;
  busy?: boolean;
}

const PROVIDER_COLORS: Record<string, { bg: string; fg: string }> = {
  openrouter: { bg: '#EEF4FF', fg: '#2452B8' },
  pinecone: { bg: '#E6FAF0', fg: '#0E7A4B' },
  deepgram: { bg: '#F4ECFF', fg: '#6B2DC4' },
  box: { bg: '#E8F3FF', fg: '#0061D5' },
  workos: { bg: '#FFF1E6', fg: '#B85012' },
};

export const SpriteLabPanel: React.FC<SpriteLabPanelProps> = ({
  simMinutes,
  onChangeSimMinutes,
  jobs,
  connectorCalls,
  assetContract,
  memoryBrainStatus,
  voiceStatus,
  boxVaultStatus,
  workosStatus,
  speakingKey = null,
  onPreviewCuteVoice,
  onStopCuteVoice,
  onSearchMemoryBrain,
  onSyncMemoryBrain,
  onSyncBoxVault,
  onDropBoxLetter,
  onCheckBoxMailbox,
  onVerifyWorkosDelegation,
  busy = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<string>('all');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ChatSemanticHit[] | null>(null);
  const [searchSource, setSearchSource] = useState<'pinecone' | 'local_semantic' | null>(null);
  const [letterTitle, setLetterTitle] = useState('');
  const [letterBody, setLetterBody] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await onSearchMemoryBrain(q, searchCategory === 'all' ? undefined : searchCategory);
      setSearchResults(res.hits);
      setSearchSource(res.source);
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <img src="/partner-logos/pinecone.png" alt="Pinecone" style={{ height: 18, width: 'auto', objectFit: 'contain' }} />
              <span className="section-kicker" style={{ margin: 0 }}>Sprites Connector</span>
            </div>
            <h2 className="section-heading">Semantic Long-Term Memory Brain</h2>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              padding: '4px 10px',
              borderRadius: 99,
              background: memoryBrainStatus?.configured ? '#E6FAF0' : '#FFF4DC',
              color: memoryBrainStatus?.configured ? '#0E7A4B' : '#9A6300',
              whiteSpace: 'nowrap',
            }}
          >
            {memoryBrainStatus?.configured ? 'Pinecone Live' : 'Local Semantic Fallback'}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Namespace</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2, wordBreak: 'break-all' }}>
              {memoryBrainStatus?.namespace ?? 'comp_local'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Embed Model</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {memoryBrainStatus?.embedModel ?? 'llama-text-embed-v2'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Memories Stored</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {memoryBrainStatus?.totalMemories ?? 0} total
              {memoryBrainStatus?.configured ? ` · ${memoryBrainStatus.syncedMemories} in Pinecone` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            disabled={busy}
            onClick={() => void onSyncMemoryBrain()}
          >
            Sync All Memories to Pinecone
          </button>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            Index: <code>{memoryBrainStatus?.indexName ?? 'piku-memories'}</code> (zero keys on Sprite)
          </span>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <input
            className="piku-input"
            style={{ flex: '1 1 180px', padding: '8px 12px', fontSize: 13 }}
            placeholder="Search pet memories semantically (e.g. 'beach sunset', 'friends', 'food')..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <ModalSelect
            kicker="Memory Filter"
            title="Filter Memory Category"
            value={searchCategory}
            onChange={setSearchCategory}
            style={{ width: 136, padding: '8px 10px', fontSize: 12.5 }}
            options={[
              { value: 'all', label: 'All types', subtitle: 'Search every memory category' },
              { value: 'world', label: 'World', subtitle: 'Explorations and discoveries' },
              { value: 'social', label: 'Social', subtitle: 'Friends, visits, and meetups' },
              { value: 'personal', label: 'Personal', subtitle: 'Moods, care, and home moments' },
              { value: 'preference', label: 'Preference', subtitle: 'Likes, habits, and favorites' },
            ]}
          />
          <button
            type="submit"
            className="btn-black"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            disabled={searching || !searchQuery.trim()}
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        {searchResults && (
          <div style={{ marginTop: 8, marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#0E7A4B', marginBottom: 6 }}>
              {searchResults.length} semantic matches ({searchSource === 'pinecone' ? 'Pinecone Vector Index' : 'Local Semantic Engine'})
            </div>
            {searchResults.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>No memories matched that query yet.</div>
            ) : (
              searchResults.map((hit) => (
                <div key={hit.memoryId} className="list-row" style={{ display: 'block', padding: '8px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700 }}>{hit.summary}</span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: '#0E7A4B',
                        background: '#E6FAF0',
                        padding: '2px 8px',
                        borderRadius: 99,
                        flexShrink: 0,
                      }}
                    >
                      {Math.round(hit.score * 100)}%
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
                    {hit.category}
                    {hit.destinationId ? ` · ${hit.destinationId}` : ''}
                    {hit.emotionalContext ? ` · mood: ${hit.emotionalContext}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {memoryBrainStatus && memoryBrainStatus.patterns.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div className="section-kicker" style={{ marginBottom: 6 }}>
              Emerging Companion Life Patterns
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {memoryBrainStatus.patterns.map((pat) => (
                <div
                  key={pat.id}
                  style={{
                    background: '#F4F8F5',
                    border: '1px solid rgba(14, 122, 75, 0.16)',
                    borderRadius: 12,
                    padding: '6px 10px',
                    fontSize: 11.5,
                  }}
                >
                  <div style={{ fontWeight: 800, color: '#144D31' }}>{pat.label}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>{pat.detail}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <img src="/partner-logos/deepgram.png" alt="Deepgram" style={{ height: 17, width: 'auto', objectFit: 'contain' }} />
              <span className="section-kicker" style={{ margin: 0 }}>Sprites Connector</span>
            </div>
            <h2 className="section-heading">Cute Companion Voice Studio</h2>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              padding: '4px 10px',
              borderRadius: 99,
              background: voiceStatus?.configured ? '#F4ECFF' : '#FFF4DC',
              color: voiceStatus?.configured ? '#6B2DC4' : '#9A6300',
              whiteSpace: 'nowrap',
            }}
          >
            {voiceStatus?.configured ? 'Deepgram Live' : 'Cute Browser Fallback'}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Species Voice Persona</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {voiceStatus?.activeVoice.personaName ?? 'Bubbly Meadow Pip'}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 2 }}>
              {voiceStatus?.activeVoice.voiceStyle ?? 'Bright cute companion tone'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Deepgram Models</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {voiceStatus?.activeVoice.deepgramModel ?? 'aura-2-phoebe-en'}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 2 }}>
              STT: {voiceStatus?.sttModel ?? 'nova-3'} (zero keys on Sprite)
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Cute Vocal DSP</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              +{voiceStatus?.activeVoice.pitchSemitones ?? 3.0} st · {voiceStatus?.activeVoice.formantBrightHz ?? 2600} Hz
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 2 }}>
              Warmth +{voiceStatus?.activeVoice.warmthGainDb ?? 3.0} dB · Sparkle +{voiceStatus?.activeVoice.airSparkleDb ?? 2.5} dB
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            disabled={busy}
            onClick={() => (speakingKey === 'lab_preview' ? onStopCuteVoice() : onPreviewCuteVoice())}
          >
            {speakingKey === 'lab_preview' ? '⏹ Stop Voice Preview' : '🔊 Preview My Pet Voice'}
          </button>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            Natural easygoing Chipmunk varispeed (+3.2 to +5.4 st) · Deepgram Aura-2 studio speech when connected
          </span>
        </div>

        {voiceStatus && voiceStatus.allVoices.length > 0 && (
          <div>
            <div className="section-kicker" style={{ marginBottom: 6 }}>
              Audition All 12 Cute Species Voices
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {voiceStatus.allVoices.map((v) => {
                const k = `lab_voice_${v.speciesSlug}`;
                const active = speakingKey === k;
                const isMine = v.speciesSlug === voiceStatus.activeVoice.speciesSlug;
                return (
                  <button
                    key={v.speciesSlug}
                    type="button"
                    onClick={() => (active ? onStopCuteVoice() : onPreviewCuteVoice(v.speciesSlug))}
                    style={{
                      border: isMine ? '1.5px solid #6B2DC4' : '1px solid var(--line)',
                      background: active ? '#6B2DC4' : isMine ? '#F4ECFF' : '#fff',
                      color: active ? '#fff' : '#24292E',
                      borderRadius: 99,
                      padding: '5px 10px',
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                    title={`${v.personaName}: ${v.voiceStyle} (${v.deepgramModel})`}
                  >
                    {active ? '⏹ ' : '🔊 '}
                    {v.personaName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <img src="/partner-logos/box.png" alt="Box" style={{ height: 18, width: 'auto', objectFit: 'contain' }} />
              <span className="section-kicker" style={{ margin: 0 }}>Sprites OAuth Connector</span>
            </div>
            <h2 className="section-heading">Living Keepsake Vault &amp; Two-Way Mailbox</h2>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              padding: '4px 10px',
              borderRadius: 99,
              background: boxVaultStatus?.configured ? '#E8F3FF' : '#FFF4DC',
              color: boxVaultStatus?.configured ? '#0061D5' : '#9A6300',
              whiteSpace: 'nowrap',
            }}
          >
            {boxVaultStatus?.configured ? 'Box Live Sync' : 'Local Vault Mirror'}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Vault Folder</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2, wordBreak: 'break-all' }}>
              {boxVaultStatus?.vaultPath ?? '/PIKU/Companion/'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Archived Keepsakes</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {boxVaultStatus?.archivedDiaries ?? 0} diaries · {boxVaultStatus?.archivedPhotos ?? 0} photos
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Two-Way Mailbox</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {boxVaultStatus?.mailboxLetters ?? 0} letters
              {boxVaultStatus && boxVaultStatus.unreadLetters > 0 ? ` · ${boxVaultStatus.unreadLetters} unread` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            disabled={busy}
            onClick={() => void onSyncBoxVault()}
          >
            📦 Archive Scrapbook to Box
          </button>
          <button
            type="button"
            className="btn-mist"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            disabled={busy}
            onClick={() => void onCheckBoxMailbox()}
          >
            📬 Have Pet Check Mailbox{boxVaultStatus && boxVaultStatus.unreadLetters > 0 ? ` (${boxVaultStatus.unreadLetters})` : ''}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = letterBody.trim();
            if (!body) return;
            const title = letterTitle.trim() || 'Note for You';
            setLetterTitle('');
            setLetterBody('');
            void onDropBoxLetter(title, body);
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 10 }}
        >
          <div className="section-kicker">Drop a Letter in /Mailbox/ (Companion Reads &amp; Replies)</div>
          <input
            className="piku-input"
            style={{ padding: '8px 12px', fontSize: 12.5 }}
            placeholder="Letter subject (e.g. 'Thinking of you today!')"
            value={letterTitle}
            onChange={(e) => setLetterTitle(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="piku-input"
              style={{ flex: 1, padding: '8px 12px', fontSize: 12.5 }}
              placeholder="Write a personal note to drop into your companion's Box Mailbox..."
              value={letterBody}
              onChange={(e) => setLetterBody(e.target.value)}
            />
            <button
              type="submit"
              className="btn-black"
              style={{ padding: '8px 14px', fontSize: 12.5 }}
              disabled={busy || !letterBody.trim()}
            >
              Send Letter
            </button>
          </div>
        </form>

        {boxVaultStatus && boxVaultStatus.files.length > 0 && (
          <div>
            <div className="section-kicker" style={{ marginBottom: 6 }}>
              Recent Vault Files &amp; Replies ({boxVaultStatus.files.length})
            </div>
            {boxVaultStatus.files.slice(0, 6).map((f) => (
              <div key={f.id} className="list-row" style={{ display: 'block', padding: '7px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  <strong>
                    /{f.folder}/{f.fileName}
                  </strong>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      color: f.syncedToBox ? '#0061D5' : f.readByCompanion ? '#157347' : '#B57A1A',
                      flexShrink: 0,
                    }}
                  >
                    {f.sourceType === 'caretaker_letter'
                      ? f.readByCompanion
                        ? 'Read & Replied'
                        : 'Unread in Mailbox'
                      : f.syncedToBox
                        ? 'Synced to Box'
                        : 'Archived'}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                  {f.companionReaction ? `Pet reply: "${f.companionReaction}"` : f.contentPreview}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <img src="/partner-logos/workos.png" alt="WorkOS" style={{ height: 17, width: 'auto', objectFit: 'contain' }} />
              <span className="section-kicker" style={{ margin: 0 }}>AuthKit &amp; Delegated Agent Auth</span>
            </div>
            <h2 className="section-heading">Sprite Security Blueprint &amp; Audit Trail</h2>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              padding: '4px 10px',
              borderRadius: 99,
              background: workosStatus?.configured ? '#FFF1E6' : '#F2F4F7',
              color: workosStatus?.configured ? '#B85012' : '#475467',
              whiteSpace: 'nowrap',
            }}
          >
            {workosStatus?.authProvider === 'workos_authkit'
              ? 'WorkOS AuthKit Active'
              : workosStatus?.configured
                ? 'WorkOS Ready'
                : 'Local Security Audit'}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Agent Blueprint</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2 }}>
              {workosStatus?.agentBlueprint.blueprintId ?? 'bp_piku'}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 2 }}>
              Zero raw keys on Sprite
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Delegated Caretaker</div>
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 2, wordBreak: 'break-all' }}>
              {workosStatus?.agentBlueprint.delegatedCaretakerEmail ?? 'caretaker'}
            </div>
          </div>
          <div style={{ background: 'var(--bg-soft, #F6F7F5)', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--muted)' }}>Allowed Connectors</div>
            <div style={{ fontSize: 11.5, fontWeight: 800, marginTop: 2 }}>
              {(workosStatus?.agentBlueprint.allowedConnectors ?? ['openrouter', 'pinecone', 'deepgram', 'box', 'workos']).join(', ')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            disabled={busy}
            onClick={() => void onVerifyWorkosDelegation()}
          >
            🛡️ Verify &amp; Log Sprite Delegation
          </button>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            Scopes: {(workosStatus?.agentBlueprint.grantedScopes ?? []).slice(0, 3).join(' · ')}
          </span>
        </div>

        {workosStatus && workosStatus.recentAuditEvents.length > 0 && (
          <div>
            <div className="section-kicker" style={{ marginBottom: 6 }}>
              Recent WorkOS Security Audit Events ({workosStatus.recentAuditEvents.length})
            </div>
            {workosStatus.recentAuditEvents.slice(0, 6).map((ev) => (
              <div key={ev.id} className="list-row" style={{ display: 'block', padding: '6px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <strong>{ev.action}</strong>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: ev.status === 'synced_workos' ? '#157347' : '#B85012' }}>
                    {ev.status}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                  Actor: {ev.actorType} · Target: {ev.targetType} ({ev.targetId})
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="clean-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <img src="/partner-logos/flyio.svg" alt="Fly.io" style={{ height: 22, width: 'auto', objectFit: 'contain' }} />
          <span className="section-kicker" style={{ margin: 0 }}>Hack-mas Telemetry</span>
        </div>
        <h2 className="section-heading" style={{ marginBottom: 10 }}>
          Live Sprite & Partner Connectors
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>Simulation window (min):</span>
          <input
            className="piku-input"
            type="number"
            style={{ width: 96, padding: '8px 12px' }}
            value={simMinutes}
            min={15}
            max={240}
            onChange={(e) => onChangeSimMinutes(Number(e.target.value))}
          />
        </div>

        {jobs.slice(0, 4).map((j) => (
          <div key={j.id} className="list-row" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <code>{j.id}</code>
              <b style={{ color: '#157347' }}>{j.status}</b>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
              Sprite: {j.spriteId} · {j.eventsCreated} events · {j.durationMs ?? 0}ms
            </div>
          </div>
        ))}

        <div className="section-kicker" style={{ marginTop: 14, marginBottom: 6 }}>
          Partner Connector Audit Calls ({connectorCalls.length})
        </div>
        {connectorCalls.slice(0, 8).map((c) => {
          const palette = PROVIDER_COLORS[String(c.provider).toLowerCase()] ?? { bg: '#F2F4F7', fg: '#344054' };
          return (
            <div key={c.id} className="list-row" style={{ display: 'block' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      padding: '2px 7px',
                      borderRadius: 99,
                      background: palette.bg,
                      color: palette.fg,
                    }}
                  >
                    {c.provider}
                  </span>
                  <strong>{c.task_type}</strong>
                </div>
                <b style={{ color: c.status === 'success' ? '#157347' : '#B57A1A' }}>{c.status}</b>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                Conn: {c.connection_id} · {c.latency_ms}ms · {c.model}
              </div>
            </div>
          );
        })}
      </div>

      <div className="clean-card">
        <div className="section-kicker" style={{ marginBottom: 8 }}>
          Active 3D Blender Asset Contract
        </div>
        <div className="code-block">{JSON.stringify(assetContract, null, 2)}</div>
      </div>
    </>
  );
};
