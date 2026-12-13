'use client';

import { useEffect, useRef, useState } from 'react';
import { SALON } from '@/lib/catalog';

export default function Fab() {
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(true);
  const ref = useRef(null);

  // Подсказка исчезает через 6 секунд, чтобы не закрывать кнопки на странице
  useEffect(() => {
    const t = setTimeout(() => setTip(false), 6000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  return (
    <div className="fab" ref={ref}>
      {open ? (
        <div className="fab-menu">
          <a href={SALON.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a href={SALON.telegram} target="_blank" rel="noopener noreferrer">Telegram</a>
          <a href={SALON.phoneHref}>Позвонить</a>
        </div>
      ) : (
        tip && <div className="fab-tip">Тут отвечаем в 3 раза быстрее</div>
      )}
      <button type="button" className="fab-btn" aria-expanded={open} aria-label="Написать или позвонить" onClick={() => setOpen((v) => !v)}>
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z" /></svg>
        )}
      </button>
    </div>
  );
}
