'use client';

import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, photo, fmtPrice, fmtDur } from '@/lib/catalog';
import { useBooking } from './BookingContext';
import Sheet from './Sheet';

export default function Services() {
  const { picked, toggle, add, goBook, services: SERVICES } = useBooking();
  const cats = CATEGORIES.filter((c) => SERVICES.some((s) => s.cat === c.id));
  const [active, setActive] = useState(cats[0]?.id);
  const [open, setOpen] = useState(null);
  const tabsRef = useRef(null);

  // Подсвечиваем вкладку категории, которую человек сейчас листает
  useEffect(() => {
    const els = cats.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id.slice(4));
      },
      { rootMargin: '-140px 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    // Прокручиваем только ленту вкладок по горизонтали, страницу не трогаем
    const bar = tabsRef.current;
    const btn = bar?.querySelector(`[data-cat="${active}"]`);
    if (bar && btn) bar.scrollTo({ left: btn.offsetLeft - bar.clientWidth / 2 + btn.offsetWidth / 2, behavior: 'smooth' });
  }, [active]);

  const jump = (id) => {
    setActive(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const current = SERVICES.find((s) => s.id === open);

  return (
    <>
      <div className="tabs" ref={tabsRef} role="tablist" aria-label="Категории услуг">
        {cats.map((c) => (
          <button key={c.id} type="button" data-cat={c.id} role="tab" aria-selected={active === c.id} className={`pill${active === c.id ? ' on' : ''}`} onClick={() => jump(c.id)}>
            {c.title}
          </button>
        ))}
      </div>

      {cats.map((c) => (
        <div key={c.id} id={`cat-${c.id}`} className="cat">
          <h3>{c.title}</h3>
          <div className="grid2">
            {SERVICES.filter((s) => s.cat === c.id).map((s) => {
              const on = picked.includes(s.id);
              return (
                <div key={s.id} className={`item${on ? ' picked' : ''}`}>
                  <button type="button" className="item-text" onClick={() => setOpen(s.id)}>
                    <span className="item-name">{s.name}</span>
                    <span className="item-desc">{s.desc}</span>
                    <span className="item-price">
                      {s.from ? 'от ' : ''}
                      {fmtPrice(s.price)} <span>· {fmtDur(s.dur)}</span>
                    </span>
                  </button>
                  <div className="item-pic">
                    {photo(s.photo, 300) ? <img src={photo(s.photo, 300)} alt={s.name} loading="lazy" width="120" height="120" /> : <div className="noimg" aria-hidden="true">✂</div>}
                    {s.hit && <span className="hit">Хит</span>}
                    <button type="button" className={`plus${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? `Убрать «${s.name}»` : `Добавить «${s.name}» к записи`} onClick={() => toggle(s.id)}>
                      {on ? '✓' : '+'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {current && (
        <Sheet onClose={() => setOpen(null)} label={current.name}>
          {photo(current.photo, 900) && <img src={photo(current.photo, 900)} alt={current.name} />}
          <div className="sheet-body">
            <h3>{current.name}</h3>
            <p className="lead" style={{ marginTop: 8 }}>{current.desc}</p>
            <p className="item-price" style={{ fontSize: 18 }}>
              {current.from ? 'от ' : ''}
              {fmtPrice(current.price)} <span>· {fmtDur(current.dur)}</span>
            </p>
            <button
              type="button"
              className="btn btn-block"
              style={{ marginTop: 18 }}
              onClick={() => {
                add(current.id);
                setOpen(null);
                goBook();
              }}
            >
              Выбрать время на эту услугу
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
