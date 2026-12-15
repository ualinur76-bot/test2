'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { TEAM_ROLES } from '@/lib/roles';
import Sheet from '@/components/Sheet';

const EMPTY = { email: '', name: '', role: 'reception', active: true, isNew: true };

export default function TeamEditor({ items, roles }) {
  const router = useRouter();
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));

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
        <div>
          <h2 style={{ margin: 0 }}>Команда: {items.length}</h2>
          <p className="muted">Помощники входят в админку со своим Gmail по коду из письма. Пароль им не нужен</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => { setError(''); setEdit({ ...EMPTY }); }}>
          + Добавить помощника
        </button>
      </div>

      <div className="edit-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
        {Object.entries(roles).map(([k, r]) => (
          <div key={k} className="card" style={{ padding: 16 }}>
            <b>{r.title}</b>
            <p className="muted" style={{ fontSize: 14, marginTop: 4 }}>{r.note}</p>
          </div>
        ))}
      </div>

      <div className="table-wrap" style={{ marginTop: 20 }}>
        <table className="table">
          <thead>
            <tr><th>Помощник</th><th>Роль</th><th>Доступ</th><th>Последний вход</th><th /></tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={5} className="muted">Пока никого нет. Нажмите «Добавить помощника»</td></tr>
            )}
            {items.map((m) => (
              <tr key={m.email}>
                <td><b>{m.name || '-'}</b><br /><span className="muted">{m.email}</span></td>
                <td>{roles[m.role]?.title}</td>
                <td><span className={`status ${m.active ? 'done' : 'cancelled'}`}>{m.active ? 'Включён' : 'Отключён'}</span></td>
                <td>{m.lastLogin}</td>
                <td><button type="button" className="mini go" onClick={() => { setError(''); setEdit({ ...m }); }}>Изменить</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && (
        <Sheet onClose={() => setEdit(null)} label="Помощник">
          <form
            className="sheet-body stack"
            onSubmit={(e) => {
              e.preventDefault();
              call({ action: 'save', email: edit.email, name: edit.name, role: edit.role, active: edit.active });
            }}
          >
            <h3>{edit.isNew ? 'Новый помощник' : 'Изменить доступ'}</h3>
            <div className="field">
              <label htmlFor="tm-email">Gmail помощника</label>
              <input id="tm-email" className="input" type="email" value={edit.email} onChange={(e) => set('email', e.target.value)} readOnly={!edit.isNew} inputMode="email" placeholder="name@gmail.com" required />
            </div>
            <div className="field">
              <label htmlFor="tm-name">Имя</label>
              <input id="tm-name" className="input" value={edit.name} onChange={(e) => set('name', e.target.value)} maxLength={60} />
            </div>
            <div className="field">
              <label>Роль</label>
              <div className="stack" style={{ gap: 8 }}>
                {TEAM_ROLES.map((k) => (
                  <label key={k} className={`chip${edit.role === k ? ' on' : ''}`} style={{ cursor: 'pointer', display: 'flex', alignItems: 'flex-start' }}>
                    <input type="radio" name="role" checked={edit.role === k} onChange={() => set('role', k)} style={{ marginTop: 4, accentColor: 'var(--accent)' }} />
                    <span>
                      <b>{roles[k].title}</b>
                      <br />
                      <small>{roles[k].note}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <label className="consent" style={{ margin: 0 }}>
              <input type="checkbox" checked={edit.active} onChange={(e) => set('active', e.target.checked)} />
              <span>Доступ включён</span>
            </label>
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
