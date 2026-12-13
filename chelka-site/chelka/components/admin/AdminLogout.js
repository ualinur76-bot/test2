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
          window.location.reload();
        }
      }}
    >
      Выйти
    </button>
  );
}
