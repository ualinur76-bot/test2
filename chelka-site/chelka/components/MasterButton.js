'use client';

import { useBooking } from './BookingContext';

export default function MasterButton({ id, name }) {
  const { setMaster, goBook } = useBooking();
  return (
    <button
      type="button"
      className="btn btn-soft"
      onClick={() => {
        setMaster(id);
        goBook();
      }}
    >
      Выбрать время у {name}
    </button>
  );
}
