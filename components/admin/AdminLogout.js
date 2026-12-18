'use client';

import { api } from '@/lib/api';

export default function AdminLogout() {
  return (
    <button
      type="button"
      className="mini"
      onClick={async () => {
        try {
          await api('/api/admin/auth', { step: 'logout' });
        } finally {
          // После выхода из панели возвращаемся в личный кабинет (или на вход, если в него не вошли)
          window.location.assign('/account');
        }
      }}
    >
      Выйти
    </button>
  );
}
