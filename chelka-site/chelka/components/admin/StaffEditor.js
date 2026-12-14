'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { CATEGORIES, WEEKDAYS, photo } from '@/lib/catalog';
import Sheet from '@/components/Sheet';
import PhotoField from './PhotoField';

const ROLES = ['Барбер', 'Топ-барбер', 'Стилист', 'Колорист', 'Мастер маникюра', 'Ученик'];
const EMPTY = { name: '', gen: '', role: 'Барбер', exp: '', note: '', phone: '', photo: '', cats: ['men'], days: [1, 2, 3, 4, 5, 6], active: true, sort: 0 };
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function StaffEditor({ items, upcoming }) {
  const router = useRouter();
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  const toggle = (k, v) => setEdit((e) => ({ ...e, [k]: e[k].includes(v) ? e[k].filter((x) => x !== v) : [...e[k], v] }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/barbers', { action: 'save', item: edit });
      setEdit(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const n = upcoming[edit.id] || 0;
    const text = n
      ? `У сотрудника ${n} активных записей. Он будет скрыт с сайта, записи останутся. Продолжить?`
      : 'Удалить сотрудника? Если у него были записи, он будет только скрыт';
    if (!window.confirm(text)) return;
    setBusy(true);
    try {
      await api('/api/admin/barbers', { action: 'delete', id: edit.id });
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
          <h2 style={{ margin: 0 }}>Сотрудники: {items.length}</h2>
          <p className="muted">Кто показан на сайте, какие услуги делает и в какие дни работает</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => { setError(''); setEdit({ ...EMPTY }); }}>
          + Добавить сотрудника
        </button>
      </div>

      <div className="edit-grid">
        {items.map((m) => (
          <button key={m.id} type="button" className={`edit-card${m.active ? '' : ' off'}`} onClick={() => { setError(''); setEdit({ ...m }); }}>
            {photo(m.photo, 160) ? <img src={photo(m.photo, 160)} alt="" /> : <div className="noimg">✂</div>}
            <span style={{ minWidth: 0 }}>
              <b style={{ display: 'block' }}>{m.name}</b>
              <span className="muted">{m.role}{m.active ? '' : ' · скрыт'}</span>
              <span className="muted" style={{ display: 'block', fontSize: 13 }}>
                {DAY_ORDER.filter((d) => m.days.includes(d)).map((d) => WEEKDAYS[d]).join(', ') || 'нет рабочих дней'}
                {upcoming[m.id] ? ` · записей: ${upcoming[m.id]}` : ''}
              </span>
            </span>
          </button>
        ))}
      </div>

      {edit && (
        <Sheet onClose={() => setEdit(null)} label="Сотрудник">
          <form className="sheet-body stack" onSubmit={save}>
            <h3>{edit.id ? 'Изменить сотрудника' : 'Новый сотрудник'}</h3>
            <PhotoField value={edit.photo} onChange={(v) => set('photo', v)} />
            <div className="fields">
              <div className="field">
                <label htmlFor="st-name">Имя</label>
                <input id="st-name" className="input" value={edit.name} onChange={(e) => set('name', e.target.value)} maxLength={60} required />
              </div>
              <div className="field">
                <label htmlFor="st-gen">Для кнопки «Время у …»</label>
                <input id="st-gen" className="input" value={edit.gen} onChange={(e) => set('gen', e.target.value)} maxLength={60} placeholder="Армана" />
              </div>
              <div className="field">
                <label htmlFor="st-role">Должность</label>
                <input id="st-role" className="input" list="roles" value={edit.role} onChange={(e) => set('role', e.target.value)} maxLength={40} />
                <datalist id="roles">{ROLES.map((r) => <option key={r} value={r} />)}</datalist>
              </div>
              <div className="field">
                <label htmlFor="st-exp">Опыт</label>
                <input id="st-exp" className="input" value={edit.exp} onChange={(e) => set('exp', e.target.value)} maxLength={60} placeholder="5 лет стрижёт" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="st-note">Коротко о мастере (видно на сайте)</label>
              <textarea id="st-note" className="input textarea" value={edit.note} onChange={(e) => set('note', e.target.value)} maxLength={200} />
            </div>
            <div className="field">
              <label htmlFor="st-phone">Телефон (видно только в админке)</label>
              <input id="st-phone" className="input" value={edit.phone || ''} onChange={(e) => set('phone', e.target.value)} inputMode="tel" placeholder="+7 (___) ___-__-__" />
            </div>
            <div className="field">
              <label>Какие услуги делает</label>
              <div className="checks">
                {CATEGORIES.map((c) => (
                  <label key={c.id}>
                    <input type="checkbox" checked={edit.cats.includes(c.id)} onChange={() => toggle('cats', c.id)} />
                    {c.title}
                  </label>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Рабочие дни</label>
              <div className="checks">
                {DAY_ORDER.map((d) => (
                  <label key={d}>
                    <input type="checkbox" checked={edit.days.includes(d)} onChange={() => toggle('days', d)} />
                    {WEEKDAYS[d]}
                  </label>
                ))}
              </div>
            </div>
            <div className="fields">
              <label className="consent" style={{ margin: 0 }}>
                <input type="checkbox" checked={edit.active} onChange={(e) => set('active', e.target.checked)} />
                <span>Показывать на сайте и принимать записи</span>
              </label>
              <div className="field">
                <label htmlFor="st-sort">Порядок на сайте</label>
                <input id="st-sort" className="input" type="number" min="0" max="999" value={edit.sort} onChange={(e) => set('sort', e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn btn-block" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
            {edit.id && (
              <button type="button" className="mini no" onClick={remove} disabled={busy}>
                Удалить сотрудника
              </button>
            )}
            {error && <p className="error">{error}</p>}
          </form>
        </Sheet>
      )}
    </>
  );
}
