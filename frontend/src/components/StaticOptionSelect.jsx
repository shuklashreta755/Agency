import React, { useEffect, useRef, useState } from 'react';

export default function StaticOptionSelect({
  options = [],
  value,
  multiple = false,
  onChange,
  placeholder = 'Search...',
  invalid = false,
  onBlur,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selected = multiple ? (Array.isArray(value) ? value : []) : (value || '');
  const q = query.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.value.toLowerCase().includes(q)) : options;

  useEffect(() => {
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        if (open) onBlur?.();
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open, onBlur]);

  const displayValue = open ? query : (multiple ? '' : (selected || ''));

  const pick = (name) => {
    if (multiple) {
      onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name]);
      return;
    }
    onChange(name);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
      inputRef.current?.blur();
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const exact = options.find((o) => o.value.toLowerCase() === q);
    if (exact) pick(exact.value);
    else if (filtered.length === 1) pick(filtered[0].value);
  };

  const border = invalid ? 'var(--red)' : 'var(--border)';

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      {multiple && selected.length > 0 && (
        <div className="chip-row" style={{ marginBottom: 8 }}>
          {selected.map((name) => (
            <span key={name} className="chip active" style={{ cursor: 'default' }}>
              {name}
              <button type="button" className="chip-remove" title="Remove" onClick={() => pick(name)}>×</button>
            </span>
          ))}
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          type="text"
          autoComplete="off"
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => { setOpen(true); setQuery(''); }}
          onClick={() => { setOpen(true); setQuery(''); }}
          onChange={(e) => { setQuery(e.target.value); if (!open) setOpen(true); }}
          onKeyDown={handleKeyDown}
          style={{
            width: '100%', boxSizing: 'border-box', border: `1px solid ${border}`, borderRadius: 9,
            padding: '10px 28px 10px 12px', fontSize: 13, background: 'var(--bg)', color: 'var(--text-900)',
            outline: open ? '2px solid var(--blue-500)' : 'none', outlineOffset: -1,
          }}
        />
        <span style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)', fontSize: 10, color: 'var(--text-400)', pointerEvents: 'none' }}>
          ▾
        </span>
      </div>

      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, maxHeight: 280,
          overflowY: 'auto', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10,
          boxShadow: 'var(--shadow)', zIndex: 60,
        }}>
          {filtered.map((row) => {
            const active = multiple ? selected.includes(row.value) : row.value === selected;
            return (
              <div
                key={row.id || row.value}
                onMouseDown={(e) => { e.preventDefault(); pick(row.value); }}
                style={{
                  padding: '8px 12px', cursor: 'pointer', fontSize: 13, color: 'var(--text-900)',
                  background: active ? 'var(--blue-100)' : 'transparent',
                }}
              >
                {row.value}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ padding: '16px 12px', textAlign: 'center', color: 'var(--text-600)', fontSize: 12.5 }}>
              No results found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
