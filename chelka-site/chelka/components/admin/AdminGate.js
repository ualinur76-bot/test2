'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

// Вход в админку: почта владельца и пароль админки
export default function AdminGate() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/auth', { step: 'password', email, password });
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card stack" style={{ width: 'min(420px, 100%)', padding: 28 }} onSubmit={submit}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>Вход в админ-панель</h1>
      <div className="field">
        <label htmlFor="a-email">Почта владельца</label>
        <input id="a-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" inputMode="email" />
      </div>
      <div className="field">
        <label htmlFor="a-pass">Пароль админки</label>
        <input id="a-pass" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={200} />
      </div>
      <button type="submit" className="btn btn-block" disabled={busy || !email || !password}>
        {busy ? 'Проверяем…' : 'Войти'}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
