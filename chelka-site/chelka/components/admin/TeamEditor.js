'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { GRANTABLE, PRESETS } from '@/lib/roles';
import Sheet from '@/components/Sheet';

const EMPTY = { email: '', name: '', role: 'Администратор', perms: PRESETS[1][1], isNew: true };
const label = (k) => GRANTABLE.find(([p]) => p === k)?.[1];

export default function TeamEditor({ items }) {
  const router = useRouter();
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  const toggle = (p) => setEdit((e) => ({ ...e, perms: e.perms.includes(p) ? e.perms.filter((x) => x !== p) : [...e.perms, p] }));

  async function call(body) {
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/team', body);
      setEdit(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row-head" style={{ marginTop: 24 }}>
        <h2 style={{ margin: 0 }}>Команда: {items.length}</h2>
        <button type="button" className="btn btn-sm" onClick={() => { setError(''); setEdit({ ...EMPTY }); }}>
          + Добавить помощника
        </button>
      </div>

      <div className="table-wrap" style={{ marginTop: 16 }}>
        <table className="table">
          <thead>
            <tr><th>Помощник</th><th>Должность</th><th>Что может</th><th>Вход в панель</th><th /></tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={5} className="muted">Пока никого нет. Нажмите «Добавить помощника»</td></tr>
            )}
            {items.map((m) => {
              const list = m.perms.filter((p) => p !== 'bookings.view').map(label).filter(Boolean);
              return (
                <tr key={m.email}>
                  <td><b>{m.name || '-'}</b><br /><span className="muted">{m.email}</span></td>
                  <td>{m.role}</td>
                  <td className="muted">{list.length ? list.join(', ') : 'Только смотрит записи'}</td>
                  <td>
                    {m.lastLogin ? m.lastLogin : <span className="status new">Ещё не заходил</span>}
                  </td>
                  <td><button type="button" className="mini go" onClick={() => { setError(''); setEdit({ ...m }); }}>Изменить</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {edit && (
        <Sheet onClose={() => setEdit(null)} label="Помощник">
          <form
            className="sheet-body stack"
            onSubmit={(e) => {
              e.preventDefault();
              call({ action: 'save', email: edit.email, name: edit.name, role: edit.role, perms: edit.perms });
            }}
          >
            <h3>{edit.isNew ? 'Новый помощник' : 'Изменить помощника'}</h3>
            <div className="field">
              <label htmlFor="tm-email">Gmail</label>
              <input id="tm-email" className="input" type="email" value={edit.email} onChange={(e) => set('email', e.target.value)} readOnly={!edit.isNew} inputMode="email" placeholder="name@gmail.com" required />
            </div>
            <div className="fields">
              <div className="field">
                <label htmlFor="tm-name">Имя</label>
                <input id="tm-name" className="input" value={edit.name} onChange={(e) => set('name', e.target.value)} maxLength={60} />
              </div>
              <div className="field">
                <label htmlFor="tm-role">Должность</label>
                <input id="tm-role" className="input" list="tm-roles" value={edit.role} onChange={(e) => set('role', e.target.value)} maxLength={40} />
                <datalist id="tm-roles">{PRESETS.map(([t]) => <option key={t} value={t} />)}</datalist>
              </div>
            </div>
            <div className="field">
              <label>Что может (записи видят все)</label>
              <div className="chips" style={{ marginBottom: 8 }}>
                {PRESETS.map(([t, perms]) => (
                  <button key={t} type="button" className="mini" onClick={() => setEdit((e) => ({ ...e, role: t, perms }))}>
                    Как {t.toLowerCase()}
                  </button>
                ))}
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {GRANTABLE.map(([k, title, note]) => (
                  <label key={k} className={`chip${edit.perms.includes(k) ? ' on' : ''}`} style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                    <input type="checkbox" checked={edit.perms.includes(k)} onChange={() => toggle(k)} style={{ marginTop: 4, accentColor: 'var(--accent)' }} />
                    <span>
                      <b>{title}</b>
                      <br />
                      <small>{note}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn-block" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
            {!edit.isNew && (
              <button type="button" className="mini no" disabled={busy} onClick={() => window.confirm('Убрать помощника из команды? Он сразу потеряет доступ') && call({ action: 'delete', email: edit.email })}>
                Убрать из команды
              </button>
            )}
            {error && <p className="error">{error}</p>}
          </form>
        </Sheet>
      )}
    </>
  );
}
