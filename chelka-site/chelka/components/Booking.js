'use client';

import { useEffect, useMemo, useState } from 'react';
import { masterCan, serviceById, totals, fmtPrice, fmtDur, photo, masterById } from '@/lib/catalog';
import { nextDays, dayLabel } from '@/lib/slots';
import { maskPhone, normPhone, cleanName } from '@/lib/validate';
import { api } from '@/lib/api';
import { useBooking } from './BookingContext';


export default function Booking({ user }) {
  const { picked, setPicked, toggle, master, setMaster, services: SERVICES, barbers: MASTERS } = useBooking();
  // Быстрый выбор: сначала популярные услуги
  const quick = useMemo(() => [...SERVICES].sort((a, b) => Number(b.hit) - Number(a.hit)).slice(0, 4), [SERVICES]);
  const [days, setDays] = useState([]);
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('');
  const [slots, setSlots] = useState(null);
  const [slotsErr, setSlotsErr] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone ? maskPhone(user.phone) : '');
  const [consent, setConsent] = useState(true);
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  // Даты считаем только в браузере, чтобы не было расхождений с сервером
  useEffect(() => {
    const d = nextDays();
    setDays(d);
    setDay(d[0]);
    // «Записаться снова» из личного кабинета: услуги и мастер приходят в адресе страницы
    const q = new URLSearchParams(window.location.search);
    const ids = (q.get('s') || '').split(',').filter((id) => serviceById(id, SERVICES)).slice(0, 1);
    if (ids.length) setPicked(ids);
    const m = q.get('m');
    if (m && masterById(m, MASTERS)) setMaster(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { price, dur } = useMemo(() => totals(picked, SERVICES), [picked, SERVICES]);
  const masters = useMemo(() => MASTERS.filter((m) => masterCan(m, picked, SERVICES)), [picked, MASTERS, SERVICES]);
  // Услуга выбрана, но сейчас её не делает ни один мастер
  const mixed = picked.length > 0 && masters.length === 0;

  useEffect(() => {
    setSlot('');
    if (!day || !picked.length || mixed) {
      setSlots(null);
      return;
    }
    let stop = false;
    setSlots(null);
    setSlotsErr('');
    const q = new URLSearchParams({ day, master, services: picked.join(',') });
    fetch(`/api/slots?${q}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (stop) return;
        if (d.ok) setSlots(d.slots);
        else setSlotsErr(d.error || 'Не удалось загрузить время');
      })
      .catch(() => !stop && setSlotsErr('Не удалось загрузить время. Позвоните нам'));
    return () => {
      stop = true;
    };
  }, [day, master, picked, mixed]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!picked.length) return setError('Выберите услугу');
    if (!slot) return setError('Выберите время');
    if (cleanName(name).length < 2) return setError('Как к вам обращаться?');
    if (!normPhone(phone)) return setError('Проверьте номер телефона');
    if (!consent) return setError('Нужно согласие на обработку данных');
    setBusy(true);
    try {
      const res = await api('/api/bookings', { services: picked, master, day, slot, name, phone, consent, website });
      setDone(res);
      setPicked([]);
    } catch (err) {
      setError(err.message);
      if (/заняли/.test(err.message)) setSlots((s) => s?.filter((x) => x !== slot) ?? s);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="book success" aria-live="polite">
        <div className="ok">✓</div>
        <h3 className="h2" style={{ fontSize: 26 }}>Вы записаны на {done.dayText}, {done.slot}</h3>
        <p className="lead">Мастер {done.master} подтвердит запись в течение 10 минут</p>
        {done.loggedIn ? (
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 20 }}>
            <a href="/account" className="btn">Мои записи</a>
            <button type="button" className="btn btn-ghost" onClick={() => setDone(null)}>Записать ещё</button>
          </div>
        ) : (
          <div className="offer">
            <b>Создайте аккаунт, чтобы перенести или отменить запись в один клик</b>
            <p className="muted">Эта запись сама появится в аккаунте. Имя и телефон вводить заново не нужно</p>
            <a href="/api/auth/google?mode=register" className="google" style={{ marginTop: 14 }}>
              Продолжить с Google
            </a>
            <a href="/register" className="btn btn-soft btn-block" style={{ marginTop: 10 }}>
              Зарегистрироваться по почте
            </a>
            <button type="button" className="link" style={{ marginTop: 14 }} onClick={() => setDone(null)}>
              Не сейчас
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <form className="book" onSubmit={submit} noValidate>
      <div className="step">
        <div className="step-title">
          <span className={`num${picked.length ? ' done' : ''}`}>1</span>Услуга
        </div>
        <div className="chips">
          {picked.map((id) => (
            <button key={id} type="button" className="chip on" onClick={() => toggle(id)} aria-label={`Убрать «${serviceById(id, SERVICES)?.name}»`}>
              {serviceById(id, SERVICES)?.name} <small>{fmtPrice(serviceById(id, SERVICES)?.price || 0)}</small>
              <span className="x" aria-hidden="true">×</span>
            </button>
          ))}
          {(picked.length ? quick.filter((s) => !picked.includes(s.id)).slice(0, 3) : quick).map((s) => (
            <button key={s.id} type="button" className="chip" onClick={() => toggle(s.id)}>
              {picked.length ? `Заменить на «${s.name}»` : s.name}
            </button>
          ))}
          <a href="#services" className="chip" style={{ color: 'var(--accent-ink)' }}>{picked.length ? 'Другая услуга' : 'Все услуги'}</a>
        </div>
      </div>

      <div className="step">
        <div className="step-title">
          <span className="num done">2</span>Мастер
        </div>
        <div className="chips">
          <button type="button" className={`chip${master === 'any' ? ' on' : ''}`} onClick={() => setMaster('any')}>
            Любой свободный
          </button>
          {mixed && (
            <p className="error" style={{ width: '100%', marginTop: 0 }}>
              Эту услугу сейчас не делает ни один мастер. Выберите другую или позвоните нам
            </p>
          )}
          {(picked.length ? masters : MASTERS).map((m) => (
            <button key={m.id} type="button" className={`chip${master === m.id ? ' on' : ''}`} onClick={() => setMaster(m.id)}>
              {photo(m.photo, 80) && <img src={photo(m.photo, 80)} alt="" width="30" height="30" />}
              {m.name} <small>{m.role.toLowerCase()}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="step">
        <div className="step-title">
          <span className={`num${slot ? ' done' : ''}`}>3</span>День и время
        </div>
        <div className="days" role="listbox" aria-label="День">
          {days.map((d) => {
            const l = dayLabel(d);
            return (
              <button key={d} type="button" role="option" aria-selected={d === day} className={`day${d === day ? ' on' : ''}`} onClick={() => setDay(d)}>
                <small>{l.wd}</small>
                <b>{l.d}</b>
                <small>{l.m}</small>
              </button>
            );
          })}
        </div>
        {!picked.length ? (
          <p className="muted" style={{ marginTop: 12 }}>Сначала выберите услугу, и мы покажем свободное время</p>
        ) : mixed ? (
          <p className="muted" style={{ marginTop: 12 }}>Выберите другую услугу, и мы покажем свободное время</p>
        ) : slotsErr ? (
          <p className="error">{slotsErr}</p>
        ) : slots === null ? (
          <p className="muted" style={{ marginTop: 12 }}>Ищем свободное время…</p>
        ) : slots.length === 0 ? (
          <p className="muted" style={{ marginTop: 12 }}>В этот день свободного времени нет. Выберите другой день</p>
        ) : (
          <div className="times">
            {slots.map((t) => (
              <button key={t} type="button" className={`time${t === slot ? ' on' : ''}`} onClick={() => setSlot(t)} aria-pressed={t === slot}>
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="step">
        <div className="step-title">
          <span className="num">4</span>Контакты
        </div>
        <div className="fields">
          <div className="field">
            <label htmlFor="b-name">Имя</label>
            <input id="b-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} placeholder="Как к вам обращаться" />
          </div>
          <div className="field">
            <label htmlFor="b-phone">Телефон</label>
            <input id="b-phone" className="input" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" />
          </div>
        </div>
        <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Согласен на <a href="/privacy#consent">обработку персональных данных</a>
          </span>
        </label>
        {picked.length > 0 && (
          <div className="total">
            <span>
              {master !== 'any' && masterById(master, MASTERS) ? `${masterById(master, MASTERS).name} · ` : ''}
              {fmtDur(dur)}
            </span>
            <b>{fmtPrice(price)}</b>
          </div>
        )}
        <button type="submit" className="btn btn-block" disabled={busy} style={{ marginTop: 12 }}>
          {busy ? 'Записываем…' : slot ? `Записаться на ${slot}` : 'Записаться'}
          <span className="badge">без предоплаты</span>
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
