import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../lib/portal-root.ts';
import { pikuSfx } from '../lib/audio-engine.ts';

export interface ModalSelectOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  icon?: string;
  imageUrl?: string;
}

export interface ModalSelectProps {
  value: string;
  options: ModalSelectOption[];
  onChange: (value: string) => void;
  title?: string;
  kicker?: string;
  placeholder?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

export const ModalSelect: React.FC<ModalSelectProps> = ({
  value,
  options,
  onChange,
  title = 'Choose an Option',
  kicker = 'Select',
  placeholder = 'Choose...',
  disabled = false,
  style,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleOpen = () => {
    if (disabled) return;
    pikuSfx.tap();
    setQuery('');
    setOpen(true);
  };

  const handlePick = (nextValue: string) => {
    pikuSfx.tap();
    onChange(nextValue);
    setOpen(false);
  };

  const modalNode = open ? (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10060,
        background: 'rgba(17, 20, 24, 0.52)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 18,
          borderRadius: 22,
          background: '#ffffff',
          boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div>
            <div className="section-kicker">{kicker}</div>
            <h3 className="section-heading" style={{ margin: 0, fontSize: 18 }}>{title}</h3>
          </div>
          <button
            type="button"
            className="icon-circle"
            onClick={() => setOpen(false)}
            aria-label="Close selector"
          >
            ✕
          </button>
        </div>

        {options.length >= 7 && (
          <input
            className="piku-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter options..."
            autoFocus
            style={{ marginBottom: 10, padding: '9px 12px', fontSize: 13 }}
          />
        )}

        <div
          style={{
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            paddingRight: 2,
          }}
        >
          {filtered.length === 0 ? (
            <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
              No matching options.
            </div>
          ) : (
            filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value || '__empty'}
                  type="button"
                  onClick={() => handlePick(opt.value)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '11px 13px',
                    borderRadius: 14,
                    border: isSelected ? '2px solid #111114' : '1px solid rgba(17,17,20,0.1)',
                    background: isSelected ? '#f4f7f5' : '#ffffff',
                    color: '#111114',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    transition: 'background 0.14s ease, border-color 0.14s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    {opt.imageUrl && (
                      <img
                        src={opt.imageUrl}
                        alt=""
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          objectFit: 'contain',
                          background: '#f5f6f8',
                          border: '1px solid rgba(17,17,20,0.08)',
                          padding: 3,
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {!opt.imageUrl && opt.icon && <span>{opt.icon}</span>}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{opt.label}</span>
                      </div>
                      {opt.subtitle && (
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{opt.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {opt.badge && (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: 'rgba(17,17,20,0.06)',
                          color: '#374151',
                        }}
                      >
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && (
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: '#111114',
                          color: '#ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12,
                          fontWeight: 900,
                        }}
                      >
                        ✓
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        className={className ? `piku-select ${className}` : 'piku-select'}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          background: '#ffffff',
          color: '#111114',
          fontWeight: 700,
          ...style,
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {selected ? (
            <>
              {selected.imageUrl ? (
                <img
                  src={selected.imageUrl}
                  alt=""
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    objectFit: 'contain',
                    background: '#f3f4f6',
                    flexShrink: 0,
                  }}
                />
              ) : selected.icon ? (
                <span>{selected.icon}</span>
              ) : null}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{selected.label}</span>
            </>
          ) : (
            placeholder
          )}
        </span>
        <span
          aria-hidden="true"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 22,
            height: 22,
            borderRadius: 8,
            background: 'rgba(17,17,20,0.06)',
            fontSize: 11,
            flexShrink: 0,
          }}
        >
          ▾
        </span>
      </button>
      {modalNode && typeof document !== 'undefined' ? createPortal(modalNode, getModalPortalRoot()) : modalNode}
    </>
  );
};
