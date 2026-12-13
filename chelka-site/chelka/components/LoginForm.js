'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { normEmail } from '@/lib/validate';

const GOOGLE_ERRORS = {
  config: 'Вход через Google ещё не настроен: в Vercel нет GOOGLE_CLIENT_ID',
  state: 'Сессия входа устарела. Нажмите «Продолжить с Google» ещё раз',
  token: 'Google не принял ключи сайта. Проверьте GOOGLE_CLIENT_SECRET и адрес возврата в Google Console',
  userinfo: 'Google не отдал данные профиля. Попробуйте ещё раз',
  email: 'Почта в этом Google-аккаунте не подтверждена',
  server: 'Сайт не смог сохранить вход: проверьте подключение базы данных',
  denied: 'Вход через Google отменён',
};

const GOOGLE_CODES = {
  invalid_client: 'GOOGLE_CLIENT_SECRET в Vercel не подходит к GOOGLE_CLIENT_ID. Вставьте пару от одного клиента и сделайте Redeploy',
  invalid_grant: 'Код входа от Google устарел. Нажмите «Войти через Google» ещё раз',
  redirect_uri_mismatch: 'В Google Console у клиента не указан адрес возврата этого сайта',
  unauthorized_client: 'Этот клиент Google не разрешён для входа на сайт',
};

export default function LoginForm({ googleError, why, g, mode = 'login' }) {
  const register = mode === 'register';
  const [step, setStep] = useState('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(googleError ? GOOGLE_CODES[g] || GOOGLE_ERRORS[why] || 'Не получилось войти через Google. Попробуйте ещё раз или войдите по почте' : '');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode(e) {
    e?.preventDefault();
    setError('');
    if (register && name.trim().length < 2) return setError('Введите имя');
    if (!normEmail(email)) return setError('Проверьте адрес почты');
    if (!consent) return setError('Нужно согласие на обработку данных');
    setBusy(true);
    try {
      await api('/api/auth/email/send', { email, name, purpose: 'login' });
      setStep('code');
      setWait(60);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code)) return setError('Введите 6 цифр из письма');
    setBusy(true);
    try {
      await api('/api/auth/email/verify', { email, code, purpose: 'login' });
      window.location.assign('/account');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (step === 'code') {
    return (
      <form className="stack" onSubmit={verify} noValidate style={{ marginTop: 24 }}>
        <p className="muted">
          Отправили код на <b style={{ color: 'var(--text)' }}>{email}</b>. Проверьте и папку «Спам»
        </p>
        <label className="sr-only" htmlFor="code">Код из письма</label>
        <input id="code" className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" autoFocus />
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Проверяем…' : register ? 'Создать аккаунт' : 'Войти'}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="muted">
          {wait > 0 ? (
            `Отправить код повторно через ${wait} с`
          ) : (
            <button type="button" className="link" onClick={sendCode}>Отправить код ещё раз</button>
          )}
          {' · '}
          <button type="button" className="link" onClick={() => { setStep('email'); setCode(''); setError(''); }}>
            Другая почта
          </button>
        </p>
      </form>
    );
  }

  return (
    <>
      <a href="/api/auth/google" className="google">
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {register ? 'Зарегистрироваться через Google' : 'Войти через Google'}
      </a>
      <div className="divider">или по почте</div>
      <form className="stack" onSubmit={sendCode} noValidate>
        {register && (
          <div className="field">
            <label htmlFor="name">Имя</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} placeholder="Как к вам обращаться" />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Почта</label>
          <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="name@gmail.com" />
        </div>
        <label className="consent" style={{ margin: 0 }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Согласен на <a href="/privacy#consent">обработку данных</a>
          </span>
        </label>
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Отправляем…' : 'Получить код на почту'}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
      <p className="muted" style={{ marginTop: 18 }}>
        {register ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
        <a href={register ? '/login' : '/register'} className="link">
          {register ? 'Войти' : 'Зарегистрироваться'}
        </a>
      </p>
    </>
  );
}
