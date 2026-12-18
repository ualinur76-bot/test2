'use client';

import { api } from '@/lib/api';

export default function LogoutButton({ className = 'btn btn-ghost btn-sm' }) {
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await api('/api/auth/logout', {});
        } finally {
          window.location.assign('/');
        }
      }}
    >
      Выйти
    </button>
  );
}
