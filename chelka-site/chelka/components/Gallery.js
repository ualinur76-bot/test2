'use client';

import { useRef } from 'react';
import { GALLERY, photo } from '@/lib/catalog';

export default function Gallery({ title }) {
  const track = useRef(null);
  const move = (dir) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };
  return (
    <>
      <div className="row-head">
        <h2 className="h2">{title}</h2>
        <div className="slider-arrows">
          <button type="button" className="round" onClick={() => move(-1)} aria-label="Назад">
            ←
          </button>
          <button type="button" className="round" onClick={() => move(1)} aria-label="Вперёд">
            →
          </button>
        </div>
      </div>
      <div className="slider">
        <div className="slider-track" ref={track}>
          {GALLERY.map((g, i) => (
            <figure key={g.id} className="slide">
              <img src={photo(g.id, 700)} alt={g.cap} loading={i < 2 ? 'eager' : 'lazy'} width="700" height="525" />
              <figcaption>{g.cap}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </>
  );
}
