'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { STATUS } from '@/lib/status';

const ACTIONS = {
  new: [['confirmed', 'Подтвердить', 'go'], ['cancelled', 'Отменить', 'no']],
  confirmed: [['done', 'Пришёл', 'ok'], ['no_show', 'Не пришёл', 'no'], ['cancelled', 'Отменить', 'no']],
  done: [],
  cancelled: [['new', 'Вернуть', '']],
  no_show: [['done', 'Всё же пришёл', 'ok']],
};

export default function AdminBookings({ items, canEdit = true }) {
  const router = useRouter();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  async function setStatus(id, status) {
    setBusy(id);
    setError('');
    try {
      await api('/api/admin/bookings', { id, status }, 'PATCH');
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  if (!items.length) return <div className="card center muted">Здесь пока пусто</div>;

  return (
    <>
      {error && <p className="error" style={{ marginBottom: 12 }}>{error}</p>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Когда</th>
              <th>Клиент</th>
              <th>Услуги</th>
              <th>Мастер</th>
              <th>Сумма</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td style={{ whiteSpace: 'nowrap' }}><b>{b.when}</b>{b.moved && <><br /><span className="muted">перенесена клиентом</span></>}</td>
                <td>
                  <b>{b.name}</b>
                  {b.registered && <span className="muted"> · аккаунт</span>}
                  <br />
                  {b.phoneRaw ? (
                    <>
                      <a href={`tel:${b.phoneRaw}`} style={{ color: 'var(--accent-ink)', fontWeight: 700 }}>{b.phone}</a>
                      {' · '}
                      <a href={`https://wa.me/${b.phoneRaw.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ok)', fontWeight: 700 }}>WhatsApp</a>
                    </>
                  ) : (
                    <span className="muted">{b.phone}</span>
                  )}
                  {b.comment && <p className="muted">{b.comment}</p>}
                </td>
                <td>{b.services}</td>
                <td>{b.master}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{b.total}</td>
                <td><span className={`status ${b.status}`}>{STATUS[b.status]}</span></td>
                <td>
                  <div className="actions">
                    {canEdit && ACTIONS[b.status].map(([st, label, cls]) => (
                      <button key={st} type="button" className={`mini ${cls}`} disabled={busy === b.id} onClick={() => setStatus(b.id, st)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
