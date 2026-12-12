import { SALON } from '@/lib/catalog';

export default function Logo() {
  return (
    <a href="/" className="logo" aria-label={`${SALON.name}, на главную`}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="10" fill="currentColor" />
        <circle cx="11" cy="22" r="3.4" fill="none" stroke="#fff" strokeWidth="2.2" />
        <circle cx="21" cy="22" r="3.4" fill="none" stroke="#fff" strokeWidth="2.2" />
        <path d="M13.3 19.6 22 7M18.7 19.6 10 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      {SALON.name}
    </a>
  );
}
