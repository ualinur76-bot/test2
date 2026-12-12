// Запросы из браузера к нашему API
export async function api(url, body, method = 'POST') {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new Error('Нет связи с сервером. Проверьте интернет');
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* пустой ответ */
  }
  if (!res.ok || data.ok === false) throw new Error(data.error || 'Что-то пошло не так');
  return data;
}
