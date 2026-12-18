'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { maskPhone } from '@/lib/validate';

export default function AccountProfile({ name: n0, phone: p0 }) {
  const router = useRouter();
  const [name, setName] = useState(n0);
  const [phone, setPhone] = useState(p0 ? maskPhone(p0) : '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [del, setDel] = useState(false);
  const [confirm, setConfirm] = useState('');

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api('/api/me/profile', { name, phone }, 'PATCH');
      setMsg('Сохранено');
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api('/api/me/profile', { confirm }, 'DELETE');
      window.location.assign('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ marginTop: 28 }}>
      <h2 style={{ fontSize: 20 }}>Личные данные</h2>
      <form className="stack" style={{ marginTop: 14 }} onSubmit={save}>
        <div className="fields">
          <div className="field">
            <label htmlFor="pr-name">Имя</label>
            <input id="pr-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="given-name" />
          </div>
          <div className="field">
            <label htmlFor="pr-phone">Телефон</label>
            <input id="pr-phone" className="input" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-sm" disabled={busy}>
            {busy ? 'Сохраняем…' : 'Сохранить'}
          </button>
          {msg && <span className="muted">{msg}</span>}
          <button type="button" className="link" style={{ marginLeft: 'auto', color: 'var(--bad)' }} onClick={() => setDel((v) => !v)}>
            Удалить аккаунт
          </button>
        </div>
        {del && (
          <div className="stack" style={{ padding: 14, borderRadius: 12, background: 'var(--bad-soft)' }}>
            <p style={{ fontSize: 14 }}>Аккаунт и вход будут удалены. Записи останутся у салона без привязки к вам. Введите слово УДАЛИТЬ</p>
            <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Подтверждение" />
            <button type="button" className="btn btn-sm" style={{ background: 'var(--bad)' }} disabled={busy || confirm !== 'УДАЛИТЬ'} onClick={remove}>
              Удалить навсегда
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}
