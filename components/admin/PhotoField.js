'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { photo } from '@/lib/catalog';

// Перед отправкой уменьшаем фото до 900 px и пересохраняем в JPEG: так оно лёгкое,
// а всё лишнее из файла (скрипты, метаданные, геометка) не попадает на сервер
function shrink(file) {
  return new Promise((ok, fail) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return fail(new Error('Нужно фото JPG, PNG или WebP'));
    if (file.size > 15 * 1024 * 1024) return fail(new Error('Файл больше 15 МБ'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      fail(new Error('Не удалось открыть фото'));
    };
    img.src = url;
  });
}

export default function PhotoField({ value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const src = photo(value, 200);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const data = await shrink(file);
      const res = await api('/api/admin/upload', { data });
      onChange(res.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field">
      <label>Фото</label>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {src ? <img src={src} alt="" style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover' }} /> : <div className="noimg" style={{ width: 72, height: 72 }}>✂</div>}
        <label className="mini go" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
          {busy ? 'Загружаем…' : src ? 'Заменить фото' : 'Загрузить фото'}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} hidden disabled={busy} />
        </label>
        {src && (
          <button type="button" className="mini no" onClick={() => onChange('')}>
            Убрать
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
