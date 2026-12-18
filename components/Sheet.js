'use client';

import { useEffect, useRef } from 'react';

// Окно: на компьютере по центру, на телефоне выезжает снизу. Закрывается по Esc и клику мимо.
// Настраивается один раз при открытии: ввод текста и галочки не сдвигают окно и не уводят курсор
export default function Sheet({ onClose, label, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    // Фокус на само окно (для клавиатуры и экранных чтецов), без обводки и без прокрутки
    ref.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && closeRef.current()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref} tabIndex={-1}>
        <button type="button" className="sheet-close" onClick={() => closeRef.current()} aria-label="Закрыть">
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}
