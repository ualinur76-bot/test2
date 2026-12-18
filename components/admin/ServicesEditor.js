'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { CATEGORIES, photo, fmtPrice, fmtDur } from '@/lib/catalog';
import Sheet from '@/components/Sheet';
import PhotoField from './PhotoField';

const EMPTY = { cat: 'men', name: '', desc: '', price: 3000, dur: 60, photo: '', hit: false, from: false, active: true, sort: 0 };
const DURS = [30, 60, 90, 120, 150, 180, 240, 300];

export default function ServicesEditor({ items }) {
  const router = useRouter();
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/services', { action: 'save', item: { ...edit, price: Number(edit.price), dur: Number(edit.dur) } });
      setEdit(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Удалить услугу? Если на неё уже записывались, она будет только скрыта')) return;
    setBusy(true);
    try {
      await api('/api/admin/services', { action: 'delete', id: edit.id });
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
          <h2 style={{ margin: 0 }}>Услуги и цены: {items.length}</h2>
          <p className="muted">Цены и длительность сразу меняются на сайте и в записи</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => { setError(''); setEdit({ ...EMPTY }); }}>
          + Добавить услугу
        </button>
      </div>

      {CATEGORIES.map((c) => {
        const list = items.filter((s) => s.cat === c.id);
        if (!list.length) return null;
        return (
          <div key={c.id} style={{ marginTop: 20 }}>
            <h3 style={{ fontSize: 17 }}>{c.title}</h3>
            <div className="edit-grid" style={{ marginTop: 10 }}>
              {list.map((s) => (
                <button key={s.id} type="button" className={`edit-card${s.active ? '' : ' off'}`} onClick={() => { setError(''); setEdit({ ...s }); }}>
                  {photo(s.photo, 160) ? <img src={photo(s.photo, 160)} alt="" /> : <div className="noimg">✂</div>}
                  <span style={{ minWidth: 0 }}>
                    <b style={{ display: 'block' }}>{s.name}</b>
                    <span className="muted">
                      {s.from ? 'от ' : ''}
                      {fmtPrice(s.price)} · {fmtDur(s.dur)}
                      {s.active ? '' : ' · скрыта'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {edit && (
        <Sheet onClose={() => setEdit(null)} label="Услуга">
          <form className="sheet-body stack" onSubmit={save}>
            <h3>{edit.id ? 'Изменить услугу' : 'Новая услуга'}</h3>
            <PhotoField value={edit.photo} onChange={(v) => set('photo', v)} />
            <div className="field">
              <label htmlFor="sv-name">Название</label>
              <input id="sv-name" className="input" value={edit.name} onChange={(e) => set('name', e.target.value)} maxLength={60} required />
            </div>
            <div className="field">
              <label htmlFor="sv-desc">Что входит</label>
              <input id="sv-desc" className="input" value={edit.desc} onChange={(e) => set('desc', e.target.value)} maxLength={160} />
            </div>
            <div className="fields">
              <div className="field">
                <label htmlFor="sv-cat">Категория</label>
                <select id="sv-cat" className="input" value={edit.cat} onChange={(e) => set('cat', e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="sv-dur">Длительность</label>
                <select id="sv-dur" className="input" value={edit.dur} onChange={(e) => set('dur', Number(e.target.value))}>
                  {DURS.map((d) => <option key={d} value={d}>{fmtDur(d).replace(/ /g, ' ')}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="sv-price">Цена, ₸</label>
                <input id="sv-price" className="input" type="number" min="100" max="1000000" step="100" value={edit.price} onChange={(e) => set('price', e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="sv-sort">Порядок</label>
                <input id="sv-sort" className="input" type="number" min="0" max="999" value={edit.sort} onChange={(e) => set('sort', e.target.value)} />
              </div>
            </div>
            <div className="checks">
              <label><input type="checkbox" checked={edit.from} onChange={(e) => set('from', e.target.checked)} />Цена «от»</label>
              <label><input type="checkbox" checked={edit.hit} onChange={(e) => set('hit', e.target.checked)} />Хит</label>
              <label><input type="checkbox" checked={edit.active} onChange={(e) => set('active', e.target.checked)} />Показывать на сайте</label>
            </div>
            <button type="submit" className="btn btn-block" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
            {edit.id && (
              <button type="button" className="mini no" onClick={remove} disabled={busy}>
                Удалить услугу
              </button>
            )}
            {error && <p className="error">{error}</p>}
          </form>
        </Sheet>
      )}
    </>
  );
}
