'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { normEmail, passwordProblem } from '@/lib/validate';

const GOOGLE_ERRORS = {
  config: 'Вход через Google ещё не настроен: в Vercel нет GOOGLE_CLIENT_ID',
  state: 'Сессия входа устарела. Нажмите «Войти через Google» ещё раз',
  token: 'Google не принял ключи сайта. Проверьте GOOGLE_CLIENT_SECRET и адрес возврата в Google Console',
  userinfo: 'Google не отдал данные профиля. Попробуйте ещё раз',
  email: 'Почта в этом Google-аккаунте не подтверждена',
  server: 'Сайт не смог сохранить вход: проверьте подключение базы данных',
  denied: 'Вход через Google отменён',
  reserved: 'Эта почта занята под админ-панель. Админ-панель открывается по своему адресу, а для записи войдите с другой почтой',
  rate: 'Слишком много попыток входа. Подождите пару минут и попробуйте снова',
  session: 'Google пустил, но сайт не смог сохранить вход. Напишите разработчику код ошибки из адреса страницы',
};

const GOOGLE_CODES = {
  invalid_client: 'GOOGLE_CLIENT_SECRET в Vercel не подходит к GOOGLE_CLIENT_ID. Вставьте пару от одного клиента и сделайте Redeploy',
  invalid_grant: 'Код входа от Google устарел. Нажмите «Войти через Google» ещё раз',
  redirect_uri_mismatch: 'В Google Console у клиента не указан адрес возврата этого сайта',
  unauthorized_client: 'Этот клиент Google не разрешён для входа на сайт',
};

function GoogleButton({ label, register = false }) {
  return (
    <a href={register ? '/api/auth/google?mode=register' : '/api/auth/google'} className="google">
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {label}
    </a>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder = 'Не меньше 8 символов' }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <input id={id} className="input" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} maxLength={128} placeholder={placeholder} style={{ paddingRight: 92 }} />
      <button type="button" className="link" onClick={() => setShow((v) => !v)} style={{ position: 'absolute', right: 16, top: 0, height: 52 }} aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}>
        {show ? 'Скрыть' : 'Показать'}
      </button>
    </div>
  );
}

const Err = ({ text }) => (text ? <p className="error" role="alert">{text}</p> : null);

// ===== Вход: Google, пароль или код на почту =====
function Login({ initialError }) {
  const [how, setHow] = useState('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function run(fn) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const submitPassword = (e) => {
    e.preventDefault();
    if (!normEmail(email)) return setError('Проверьте адрес почты');
    if (!password) return setError('Введите пароль');
    run(async () => {
      await api('/api/auth/login', { email, password });
      window.location.assign('/account');
    });
  };

  const sendCode = (e) => {
    e?.preventDefault();
    if (!normEmail(email)) return setError('Проверьте адрес почты');
    run(async () => {
      await api('/api/auth/email/send', { email, purpose: 'login' });
      setCodeSent(true);
      setWait(30);
      setBusy(false);
    });
  };

  const submitCode = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError('Введите 6 цифр из письма');
    run(async () => {
      await api('/api/auth/email/verify', { email, code, purpose: 'login' });
      window.location.assign('/account');
    });
  };

  const switchTo = (v) => {
    setHow(v);
    setError('');
    setCodeSent(false);
    setCode('');
  };

  return (
    <>
      <GoogleButton label="Войти через Google" />
      <div className="divider">или по почте</div>
      <div className="seg" role="tablist" aria-label="Способ входа">
        <button type="button" role="tab" aria-selected={how === 'password'} className={how === 'password' ? 'on' : ''} onClick={() => switchTo('password')}>
          По паролю
        </button>
        <button type="button" role="tab" aria-selected={how === 'code'} className={how === 'code' ? 'on' : ''} onClick={() => switchTo('code')}>
          По коду из письма
        </button>
      </div>

      {how === 'password' ? (
        <form className="stack" onSubmit={submitPassword} noValidate>
          <div className="field">
            <label htmlFor="email">Почта</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="name@gmail.com" />
          </div>
          <div className="field">
            <label htmlFor="password">Пароль</label>
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Ваш пароль" />
            <div style={{ textAlign: 'right', marginTop: 8 }}>
              <a href="/reset" className="link" style={{ fontSize: 14 }}>
                Забыли пароль?
              </a>
            </div>
          </div>
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Входим…' : 'Войти'}
          </button>
          <Err text={error} />
        </form>
      ) : !codeSent ? (
        <form className="stack" onSubmit={sendCode} noValidate>
          <div className="field">
            <label htmlFor="email">Почта</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="name@gmail.com" />
          </div>
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Отправляем…' : 'Получить код на почту'}
          </button>
          <Err text={error} />
        </form>
      ) : (
        <form className="stack" onSubmit={submitCode} noValidate>
          <p className="muted">
            Если аккаунт с почтой <b style={{ color: 'var(--text)' }}>{email}</b> есть, код уже в письме. Проверьте и папку «Спам»
          </p>
          <input className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" autoFocus aria-label="Код из письма" />
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Проверяем…' : 'Войти'}
          </button>
          <Err text={error} />
          <p className="muted">
            {wait > 0 ? `Отправить код повторно через ${wait} с` : <button type="button" className="link" onClick={sendCode}>Отправить код ещё раз</button>}
          </p>
        </form>
      )}
      <p className="muted" style={{ marginTop: 18 }}>
        Нет аккаунта? <a href="/register" className="link">Зарегистрироваться</a>
      </p>
    </>
  );
}

// ===== Регистрация и сброс: почта → код → пароль =====
function CodeFlow({ mode, initialError = '' }) {
  const register = mode === 'register';
  const [step, setStep] = useState('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Имя из записи без аккаунта на этом устройстве: второй раз вводить не нужно
  useEffect(() => {
    if (!register) return;
    fetch('/api/me/guest', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => d?.name && setName((n) => n || d.name))
      .catch(() => {});
  }, [register]);

  async function run(fn) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const sendCode = (e) => {
    e?.preventDefault();
    if (register && name.trim().length < 2) return setError('Введите имя');
    if (!normEmail(email)) return setError('Проверьте адрес почты');
    if (register && !consent) return setError('Нужно согласие на обработку данных');
    run(async () => {
      await api('/api/auth/email/send', { email, name, purpose: mode });
      setStep('code');
      setWait(30);
    });
  };

  const verify = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError('Введите 6 цифр из письма');
    run(async () => {
      const res = await api('/api/auth/email/verify', { email, code, purpose: mode });
      setTicket(res.ticket);
      if (res.name && !name) setName(res.name);
      setStep('password');
    });
  };

  const save = (e) => {
    e.preventDefault();
    const problem = passwordProblem(password, email);
    if (problem) return setError(problem);
    if (password !== password2) return setError('Пароли не совпадают');
    run(async () => {
      await api('/api/auth/password', { email, ticket, password, name, purpose: mode });
      window.location.assign('/account');
    });
  };

  return (
    <>
      {register && step === 'email' && (
        <>
          <GoogleButton label="Зарегистрироваться через Google" register />
          <div className="divider">или по почте</div>
        </>
      )}

      {step === 'email' && (
        <form className="stack" onSubmit={sendCode} noValidate style={{ marginTop: register ? 0 : 24 }}>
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
          {register && (
            <label className="consent" style={{ margin: 0 }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                Согласен на <a href="/privacy#consent">обработку данных</a>
              </span>
            </label>
          )}
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Отправляем…' : 'Получить код на почту'}
          </button>
          <Err text={error} />
        </form>
      )}

      {step === 'code' && (
        <form className="stack" onSubmit={verify} noValidate style={{ marginTop: 24 }}>
          <p className="muted">
            Отправили код на <b style={{ color: 'var(--text)' }}>{email}</b>. Проверьте и папку «Спам»
          </p>
          <label className="sr-only" htmlFor="code">Код из письма</label>
          <input id="code" className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" autoFocus />
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Проверяем…' : 'Подтвердить почту'}
          </button>
          <Err text={error} />
          <p className="muted">
            {wait > 0 ? `Отправить код повторно через ${wait} с` : <button type="button" className="link" onClick={sendCode}>Отправить код ещё раз</button>}
            {' · '}
            <button type="button" className="link" onClick={() => { setStep('email'); setCode(''); setError(''); }}>
              Другая почта
            </button>
          </p>
        </form>
      )}

      {step === 'password' && (
        <form className="stack" onSubmit={save} noValidate style={{ marginTop: 24 }}>
          <p className="muted">Почта подтверждена. {register ? 'Придумайте пароль для входа' : 'Придумайте новый пароль'}</p>
          <input type="email" value={email} autoComplete="username" readOnly hidden />
          <div className="field">
            <label htmlFor="p1">{register ? 'Пароль' : 'Новый пароль'}</label>
            <PasswordInput id="p1" value={password} onChange={setPassword} autoComplete="new-password" />
          </div>
          <div className="field">
            <label htmlFor="p2">Повторите пароль</label>
            <PasswordInput id="p2" value={password2} onChange={setPassword2} autoComplete="new-password" placeholder="Ещё раз" />
          </div>
          <p className="muted" style={{ fontSize: 13 }}>От 8 символов, буквы и цифры</p>
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Сохраняем…' : register ? 'Создать аккаунт' : 'Сохранить пароль и войти'}
          </button>
          <Err text={error} />
        </form>
      )}

      <p className="muted" style={{ marginTop: 18 }}>
        {register ? 'Уже есть аккаунт? ' : 'Вспомнили пароль? '}
        <a href="/login" className="link">Войти</a>
      </p>
    </>
  );
}

export default function LoginForm({ mode = 'login', googleError, why, g }) {
  if (mode === 'register' || mode === 'reset') {
    const exists = why === 'exists' ? 'Аккаунт с этой почтой уже есть. Нажмите «Войти» внизу' : '';
    return <CodeFlow mode={mode} initialError={exists} />;
  }
  const initial = googleError ? GOOGLE_CODES[g] || GOOGLE_ERRORS[why] || 'Не получилось войти через Google. Попробуйте ещё раз' : '';
  return <Login initialError={initial} />;
}
