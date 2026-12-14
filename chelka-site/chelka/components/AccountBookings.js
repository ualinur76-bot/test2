'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { STATUS } from '@/lib/status';
import { nextDays, dayLabel } from '@/lib/slots';
import Sheet from './Sheet';

// Перенос: выбираем новый день и свободное время у того же мастера
function MoveSheet({ booking, onClose, onDone }) {
  const [days, setDays] = useState([]);
  const [day, setDay] = useState('');
  const [slots, setSlots] = useState(null);
  const [slot, setSlot] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const d = nextDays();
    setDays(d);
    setDay(d[0]);
  }, []);

  useEffect(() => {
    if (!day) return;
    let stop = false;
    setSlots(null);
    setSlot('');
    const q = new URLSearchParams({ day, master: booking.masterId, services: booking.serviceIds.join(','), exclude: String(booking.id) });
    fetch(`/api/slots?${q}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => !stop && (d.ok ? setSlots(d.slots) : setError(d.error)))
      .catch(() => !stop && setError('Не удалось загрузить время'));
    return () => {
      stop = true;
    };
  }, [day, booking]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api('/api/me/bookings', { action: 'move', id: booking.id, day, slot });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Sheet onClose={onClose} label="Перенос записи">
      <div className="sheet-body">
        <h3>Перенести запись</h3>
        <p className="muted" style={{ margin: '6px 0 16px' }}>
          Сейчас: {booking.when} · {booking.master}
        </p>
        <div className="days">
          {days.map((d) => {
            const l = dayLabel(d);
            return (
              <button key={d} type="button" className={`day${d === day ? ' on' : ''}`} onClick={() => setDay(d)}>
                <small>{l.wd}</small>
                <b>{l.d}</b>
                <small>{l.m}</small>
              </button>
            );
          })}
        </div>
        {slots === null ? (
          <p className="muted" style={{ marginTop: 12 }}>Ищем свободное время…</p>
        ) : slots.length === 0 ? (
          <p className="muted" style={{ marginTop: 12 }}>В этот день у мастера всё занято</p>
        ) : (
          <div className="times" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {slots.map((t) => (
              <button key={t} type="button" className={`time${t === slot ? ' on' : ''}`} onClick={() => setSlot(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="btn btn-block" style={{ marginTop: 18 }} disabled={!slot || busy} onClick={save}>
          {busy ? 'Переносим…' : slot ? `Перенести на ${slot}` : 'Выберите время'}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    </Sheet>
  );
}

function Card({ b, busy, onCancel, onMove }) {
  const again = `/?s=${encodeURIComponent(b.serviceIds.join(','))}&m=${encodeURIComponent(b.masterId)}#booking`;
  return (
    <div className="card" style={{ display: 'flex', gap: 16, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
      <div>
        <span className={`status ${b.status}`}>{STATUS[b.status]}</span>
        <p style={{ fontWeight: 800, fontSize: 18, marginTop: 8 }}>{b.when}</p>
        <p className="muted">
          {b.services} · {b.master} · {b.total}
        </p>
      </div>
      <div className="actions">
        {b.canChange && (
          <>
            <button type="button" className="mini go" onClick={() => onMove(b)} disabled={busy}>
              Перенести
            </button>
            <button type="button" className="mini no" onClick={() => onCancel(b.id)} disabled={busy}>
              Отменить
            </button>
          </>
        )}
        {!b.upcoming && (
          <a href={again} className="mini ok" style={{ display: 'inline-flex', alignItems: 'center' }}>
            Записаться снова
          </a>
        )}
      </div>
    </div>
  );
}

export default function AccountBookings({ items }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [move, setMove] = useState(null);

  const upcoming = items.filter((b) => b.upcoming);
  const history = items.filter((b) => !b.upcoming);

  async function cancel(id) {
    if (!window.confirm('Отменить запись?')) return;
    setBusy(true);
    setError('');
    try {
      await api('/api/me/bookings', { action: 'cancel', id });
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {error && <p className="error">{error}</p>}
      <h2 style={{ fontSize: 20, margin: '28px 0 12px' }}>Предстоящие</h2>
      {upcoming.length ? (
        <div className="list">
          {upcoming.map((b) => <Card key={b.id} b={b} busy={busy} onCancel={cancel} onMove={setMove} />)}
        </div>
      ) : (
        <div className="card center">
          <p style={{ fontWeight: 700 }}>Предстоящих записей нет</p>
          <p className="muted" style={{ marginTop: 4 }}>Выберите услугу и свободное время на главной</p>
        </div>
      )}

      {history.length > 0 && (
        <>
          <h2 style={{ fontSize: 20, margin: '28px 0 12px' }}>История посещений</h2>
          <div className="list">
            {history.map((b) => <Card key={b.id} b={b} busy={busy} onCancel={cancel} onMove={setMove} />)}
          </div>
        </>
      )}

      {move && (
        <MoveSheet
          booking={move}
          onClose={() => setMove(null)}
          onDone={() => {
            setMove(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
