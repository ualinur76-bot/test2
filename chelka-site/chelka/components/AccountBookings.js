'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { STATUS } from '@/lib/status';

export default function AccountBookings({ items }) {
  const router = useRouter();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  async function cancel(id) {
    if (!window.confirm('Отменить запись?')) return;
    setBusy(id);
    setError('');
    try {
      await api('/api/me/bookings', { id });
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  if (!items.length) {
    return (
      <div className="card center">
        <p style={{ fontWeight: 700 }}>Записей пока нет</p>
        <p className="muted" style={{ marginTop: 4 }}>Выберите услугу и свободное время на главной</p>
      </div>
    );
  }

  return (
    <div className="list">
      {error && <p className="error">{error}</p>}
      {items.map((b) => (
        <div key={b.id} className="card" style={{ display: 'flex', gap: 16, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <span className={`status ${b.status}`}>{STATUS[b.status]}</span>
            <p style={{ fontWeight: 800, fontSize: 18, marginTop: 8 }}>{b.when}</p>
            <p className="muted">
              {b.services} · {b.master} · {b.total}
            </p>
          </div>
          {b.canCancel && (
            <button type="button" className="mini no" onClick={() => cancel(b.id)} disabled={busy === b.id}>
              {busy === b.id ? 'Отменяем…' : 'Отменить'}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
