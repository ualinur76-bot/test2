'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

// Второй шаг защиты: даже после входа в аккаунт админка просит код из Gmail владельца
export default function AdminGate({ email }) {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send() {
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/email/send', { purpose: 'admin' });
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/email/verify', { purpose: 'admin', code });
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ width: 'min(420px, 100%)', padding: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>Подтвердите вход</h1>
      <p className="muted" style={{ marginTop: 8 }}>
        Отправим код на {email}. Доступ откроется на 12 часов на этом устройстве
      </p>
      {!sent ? (
        <button type="button" className="btn btn-block" style={{ marginTop: 20 }} onClick={send} disabled={busy}>
          {busy ? 'Отправляем…' : 'Отправить код на почту'}
        </button>
      ) : (
        <form className="stack" style={{ marginTop: 20 }} onSubmit={verify}>
          <input className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" autoFocus aria-label="Код из письма" />
          <button type="submit" className="btn btn-block" disabled={busy || code.length !== 6}>
            {busy ? 'Проверяем…' : 'Открыть панель'}
          </button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
