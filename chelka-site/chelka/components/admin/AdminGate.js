'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { CodeCells, CodeHelp } from '@/components/CodeBox';

// Вход в админку: Gmail → пароль (только у владельца) → код из письма
export default function AdminGate() {
  const router = useRouter();
  const [step, setStep] = useState('email');
  const [owner, setOwner] = useState(true);
  const [email, setEmail] = useState('');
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

  async function run(fn) {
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

  const start = (e) => {
    e?.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Введите Gmail');
    run(async () => {
      const res = await api('/api/admin/auth', { step: 'start', email });
      setOwner(res.next === 'password');
      setStep(res.next);
      if (res.next === 'code') setWait(30);
    });
  };

  const sendPassword = (e) => {
    e?.preventDefault();
    run(async () => {
      await api('/api/admin/auth', { step: 'password', email, password });
      setStep('code');
      setWait(30);
    });
  };

  const verify = (e, full) => {
    e?.preventDefault();
    const c = full || code;
    if (c.length !== 6) return setError('Введите 6 цифр из письма');
    run(async () => {
      await api('/api/admin/auth', { step: 'code', email, code: c });
      router.refresh();
    });
  };

  const reset = () => {
    setStep('email');
    setPassword('');
    setCode('');
    setError('');
  };

  const total = owner ? 3 : 2;
  const num = step === 'email' ? 1 : step === 'password' ? 2 : total;

  return (
    <div className="card" style={{ width: 'min(440px, 100%)', padding: 28 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>Вход в админ-панель</h1>
      <p className="muted" style={{ marginTop: 6 }}>
        Шаг {num} из {total}
      </p>

      {step === 'email' && (
        <form className="stack" style={{ marginTop: 16 }} onSubmit={start}>
          <div className="field">
            <label htmlFor="a-email">Ваш Gmail</label>
            <input id="a-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" inputMode="email" autoFocus />
          </div>
          <button type="submit" className="btn btn-block" disabled={busy || !email}>
            {busy ? 'Проверяем…' : 'Далее'}
          </button>
        </form>
      )}

      {step === 'password' && (
        <form className="stack" style={{ marginTop: 16 }} onSubmit={sendPassword}>
          <p className="muted">
            {email} · <button type="button" className="link" onClick={reset}>изменить</button>
          </p>
          <input type="email" value={email} autoComplete="username" readOnly hidden />
          <div className="field">
            <label htmlFor="a-pass">Пароль</label>
            <input id="a-pass" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={200} autoFocus />
          </div>
          <button type="submit" className="btn btn-block" disabled={busy || !password}>
            {busy ? 'Проверяем…' : 'Получить код на почту'}
          </button>
        </form>
      )}

      {step === 'code' && (
        <form className="stack" style={{ marginTop: 16 }} onSubmit={verify}>
          <p className="muted center">
            Введите 6 цифр из письма на <b style={{ color: 'var(--text)' }}>{email}</b>. Доступ откроется на 12 часов на этом устройстве
          </p>
          <CodeCells value={code} onChange={setCode} onComplete={(v) => verify(null, v)} disabled={busy} />
          <button type="submit" className="btn btn-block" disabled={busy || code.length !== 6}>
            {busy ? 'Проверяем…' : 'Открыть панель'}
          </button>
          <CodeHelp wait={wait} onResend={owner ? sendPassword : start} noAccess={owner ? 'Смените ADMIN_EMAILS в Vercel' : 'Обратитесь к владельцу салона'} onCancel={reset} />
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
