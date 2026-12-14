'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

// Вход в админку: почта владельца и пароль из Vercel, затем код из Gmail
export default function AdminGate({ email: presetEmail = '' }) {
  const router = useRouter();
  const [step, setStep] = useState('password');
  const [email, setEmail] = useState(presetEmail);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function run(e, fn) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const sendPassword = (e) =>
    run(e, async () => {
      await api('/api/admin/auth', { step: 'password', email, password });
      setStep('code');
      setWait(30);
    });

  return (
    <div className="card" style={{ width: 'min(420px, 100%)', padding: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>Вход в админ-панель</h1>
      {step === 'password' ? (
        <form className="stack" style={{ marginTop: 20 }} onSubmit={sendPassword}>
          <div className="field">
            <label htmlFor="a-email">Почта владельца</label>
            <input id="a-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" inputMode="email" />
          </div>
          <div className="field">
            <label htmlFor="a-pass">Пароль</label>
            <input id="a-pass" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={200} autoFocus={Boolean(presetEmail)} />
          </div>
          <button type="submit" className="btn btn-block" disabled={busy || !email || !password}>
            {busy ? 'Проверяем…' : 'Получить код на почту'}
          </button>
        </form>
      ) : (
        <form
          className="stack"
          style={{ marginTop: 20 }}
          onSubmit={(e) =>
            run(e, async () => {
              await api('/api/admin/auth', { step: 'code', email, code });
              router.refresh();
            })
          }
        >
          <p className="muted">Отправили код на {email}. Доступ откроется на 12 часов на этом устройстве</p>
          <input className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" autoFocus aria-label="Код из письма" />
          <button type="submit" className="btn btn-block" disabled={busy || code.length !== 6}>
            {busy ? 'Проверяем…' : 'Открыть панель'}
          </button>
          <p className="muted">
            {wait > 0 ? `Отправить код повторно через ${wait} с` : <button type="button" className="link" onClick={sendPassword}>Отправить код ещё раз</button>}
          </p>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
