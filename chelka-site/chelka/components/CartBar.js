'use client';

import { useEffect, useState } from 'react';
import { totals, fmtPrice, serviceById } from '@/lib/catalog';
import { useBooking } from './BookingContext';

// Плавающая панель, как корзина в Wolt: видно, что выбрано и сколько стоит
export default function CartBar() {
  const { picked, goBook, services } = useBooking();
  const [bookVisible, setBookVisible] = useState(false);

  useEffect(() => {
    const el = document.getElementById('booking');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setBookVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!picked.length || bookVisible) return null;
  const { price } = totals(picked, services);
  return (
    <button type="button" className="cartbar" onClick={goBook}>
      <span className="cart-name">
        {fmtPrice(price)} · {serviceById(picked[0], services)?.name}
      </span>
      <span className="go">Выбрать время</span>
    </button>
  );
}
