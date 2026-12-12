'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { masterById, masterCan } from '@/lib/catalog';

const Ctx = createContext(null);

export function BookingProvider({ children }) {
  const [picked, setPicked] = useState([]);
  const [master, setMasterState] = useState('any');

  const toggle = useCallback((id) => {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));
  }, []);

  const add = useCallback((id) => setPicked((p) => (p.includes(id) || p.length >= 4 ? p : [...p, id])), []);

  // Если выбранный мастер не делает новую услугу, переключаем на «любого»
  const effectiveMaster = useMemo(() => {
    const m = masterById(master);
    return m && !masterCan(m, picked) ? 'any' : master;
  }, [master, picked]);

  const goBook = useCallback(() => {
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const value = useMemo(
    () => ({ picked, setPicked, toggle, add, master: effectiveMaster, setMaster: setMasterState, goBook }),
    [picked, toggle, add, effectiveMaster, goBook],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useBooking = () => useContext(Ctx);
