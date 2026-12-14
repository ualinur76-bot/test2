import 'server-only';

// Уведомления владельцу в Telegram. Адрес фиксированный: сервер не ходит по ссылкам от пользователей
export async function notifyTelegram(text) {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chat = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!/^\d{5,}:[\w-]{30,}$/.test(token) || !/^-?\d{3,20}$/.test(chat)) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: String(text).slice(0, 3500), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    return res.ok;
  } catch (e) {
    console.error('telegram', e.message);
    return false;
  }
}
