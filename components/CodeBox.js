'use client';

import { useEffect, useRef } from 'react';

// 6 клеток для кода: можно вставить код целиком, курсор сам переходит дальше,
// после 6-й цифры форма отправляется сама
export function CodeCells({ value, onChange, onComplete, disabled }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const set = (next) => {
    const v = next.replace(/\D/g, '').slice(0, 6);
    onChange(v);
    if (v.length === 6) onComplete?.(v);
    return v;
  };

  function onInput(i, e) {
    const typed = e.target.value.replace(/\D/g, '');
    if (!typed) return;
    // Вставка или автозаполнение кода из SMS/письма сразу в одну клетку
    if (typed.length > 1) {
      const v = set(value.slice(0, i) + typed);
      refs.current[Math.min(v.length, 5)]?.focus();
      return;
    }
    const arr = digits.slice();
    arr[i] = typed;
    set(arr.join(''));
    refs.current[i + 1]?.focus();
  }

  function onKey(i, e) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const arr = digits.slice();
      if (arr[i]) arr[i] = '';
      else if (i > 0) {
        arr[i - 1] = '';
        refs.current[i - 1]?.focus();
      }
      onChange(arr.join('').slice(0, 6));
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
  }

  function onPaste(e) {
    const text = (e.clipboardData.getData('text') || '').replace(/\D/g, '');
    if (!text) return;
    e.preventDefault();
    const v = set(text);
    refs.current[Math.min(v.length, 5)]?.focus();
  }

  return (
    <div className="cells" role="group" aria-label="Код из письма">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className={`cell${i === 3 ? ' gap' : ''}`}
          value={d}
          onChange={(e) => onInput(i, e)}
          onKeyDown={(e) => onKey(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          disabled={disabled}
          aria-label={`Цифра ${i + 1}`}
        />
      ))}
    </div>
  );
}

// Подсказки под кодом, как у Vercel
export function CodeHelp({ wait, onResend, noAccess, onCancel }) {
  return (
    <div className="code-help">
      <a href="https://mail.google.com/mail/u/0/#inbox" target="_blank" rel="noopener noreferrer">
        Открыть Gmail ↗
      </a>
      <p>
        Не пришёл код?{' '}
        {wait > 0 ? <span>Отправить ещё раз через {wait} с</span> : <button type="button" onClick={onResend}>Отправить ещё раз</button>}
      </p>
      <p className="muted">Проверьте папку «Спам» и «Промоакции»</p>
      {noAccess && (
        <p>
          Нет доступа к почте? <span className="strong">{noAccess}</span>
        </p>
      )}
      {onCancel && (
        <button type="button" className="cancel" onClick={onCancel}>
          Отменить
        </button>
      )}
    </div>
  );
}
