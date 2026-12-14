// Начальный каталог: при первом запуске он копируется в базу, дальше услуги и мастеров меняют в админке

// Фото: либо id из Unsplash, либо файл, загруженный в админке (/api/img/...)
export const photo = (id, w = 800) => {
  if (!id) return '';
  if (id.startsWith('/api/img/')) return id;
  if (/^photo-[\w-]+$/.test(id)) return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
  return '';
};

export const SALON = {
  name: 'Чёлка',
  city: 'Кызылорда',
  address: 'ул. Ауэзова, 45',
  phone: '+7 (700) 000-00-00',
  phoneHref: 'tel:+77000000000',
  whatsapp: 'https://wa.me/77000000000',
  telegram: 'https://t.me/chelka_salon',
  hours: 'Ежедневно 10:00-21:00',
  mapUrl: 'https://yandex.kz/maps/?text=%D0%9A%D1%8B%D0%B7%D1%8B%D0%BB%D0%BE%D1%80%D0%B4%D0%B0%2C%20%D1%83%D0%BB.%20%D0%90%D1%83%D1%8D%D0%B7%D0%BE%D0%B2%D0%B0%2C%2045',
  mapEmbed: 'https://yandex.kz/map-widget/v1/?text=%D0%9A%D1%8B%D0%B7%D1%8B%D0%BB%D0%BE%D1%80%D0%B4%D0%B0%2C%20%D1%83%D0%BB.%20%D0%90%D1%83%D1%8D%D0%B7%D0%BE%D0%B2%D0%B0%2C%2045&z=16',
  rating: '4,9',
  reviews: 312,
};

export const HOURS = { open: 10, close: 21 };
export const TZ = 'Asia/Qyzylorda';
export const DAYS_AHEAD = 14;
// За сколько минут до начала время ещё можно занять. 180 = за 3 часа
export const LEAD_MINUTES = 180;

export const CATEGORIES = [
  { id: 'men', title: 'Мужские' },
  { id: 'women', title: 'Женские' },
  { id: 'kids', title: 'Детские' },
  { id: 'beard', title: 'Борода' },
  { id: 'color', title: 'Окрашивание' },
];

export const SERVICES = [
  { id: 'men-cut', cat: 'men', name: 'Мужская стрижка', desc: 'Ножницы и машинка, мытьё головы и укладка', price: 4000, dur: 60, photo: 'photo-1647140655214-e4a2d914971f' },
  { id: 'men-clipper', cat: 'men', name: 'Стрижка машинкой', desc: 'Одна или две насадки и окантовка', price: 2500, dur: 30, photo: 'photo-1599351431202-1e0f0137899a' },
  { id: 'men-combo', cat: 'men', name: 'Стрижка и борода', desc: 'Стрижка, форма бороды и горячее полотенце', price: 6000, dur: 90, photo: 'photo-1503951914875-452162b0f3f1', hit: true },
  { id: 'women-cut', cat: 'women', name: 'Женская стрижка', desc: 'Подбор формы, мытьё, стрижка и укладка феном', price: 6000, dur: 60, photo: 'photo-1634449571010-02389ed0f9b0', hit: true },
  { id: 'women-fringe', cat: 'women', name: 'Стрижка чёлки', desc: 'Подравняем или сделаем новую форму', price: 1500, dur: 30, photo: 'photo-1647462741268-e5724e5886c0' },
  { id: 'women-style', cat: 'women', name: 'Укладка феном', desc: 'Объём, локоны или гладкие волосы', price: 4000, dur: 60, photo: 'photo-1580618672591-eb180b1a973f' },
  { id: 'kids-cut', cat: 'kids', name: 'Детская стрижка', desc: 'До 12 лет. Мультики на планшете, пока стрижём', price: 2500, dur: 30, photo: 'photo-1704072650662-76df3af134a7' },
  { id: 'beard', cat: 'beard', name: 'Оформление бороды', desc: 'Форма, контур бритвой и масло для бороды', price: 3000, dur: 30, photo: 'photo-1621605815971-fbc98d665033' },
  { id: 'shave', cat: 'beard', name: 'Бритьё опасной бритвой', desc: 'Горячее полотенце и уход после бритья', price: 4500, dur: 60, photo: 'photo-1517832606299-7ae9b720a186' },
  { id: 'color-one', cat: 'color', name: 'Окрашивание в один тон', desc: 'Цена за короткие волосы, длину уточним при записи', price: 12000, dur: 120, photo: 'photo-1560869713-7d0a29430803', from: true },
  { id: 'color-grey', cat: 'color', name: 'Тонирование седины', desc: 'Естественный оттенок за 20 минут', price: 5000, dur: 60, photo: 'photo-1605497788044-5a32c7078486' },
];

export const MASTERS = [
  { id: 'arman', name: 'Арман', gen: 'Армана', role: 'Барбер', exp: '9 лет стрижёт', note: 'Фейды и классика. Сначала обсуждает форму, потом берёт машинку', cats: ['men', 'beard', 'kids', 'color'], days: [0, 1, 2, 3, 4, 5, 6], photo: 'photo-1553521041-d168abd31de3' },
  { id: 'dana', name: 'Дана', gen: 'Даны', role: 'Стилист', exp: '7 лет в профессии', note: 'Женские стрижки и окрашивание. Подскажет форму под ваши волосы', cats: ['women', 'kids', 'color'], days: [0, 1, 2, 3, 4, 5, 6], photo: 'photo-1629397683830-9805395892e8' },
  { id: 'timur', name: 'Тимур', gen: 'Тимура', role: 'Барбер', exp: '5 лет стрижёт', note: 'Бороды и бритьё. Спокойно стрижёт детей', cats: ['men', 'beard', 'kids'], days: [0, 1, 2, 3, 4, 5, 6], photo: 'photo-1771594836586-837aa05be563' },
];

export const GALLERY = [
  { id: 'photo-1585747860715-2ba37e788b70', cap: 'Зал на 4 кресла' },
  { id: 'photo-1647140655214-e4a2d914971f', cap: 'Мужская стрижка ножницами' },
  { id: 'photo-1634449571010-02389ed0f9b0', cap: 'Женская стрижка' },
  { id: 'photo-1599351431202-1e0f0137899a', cap: 'Контур опасной бритвой' },
  { id: 'photo-1580618672591-eb180b1a973f', cap: 'Укладка после стрижки' },
  { id: 'photo-1621605815971-fbc98d665033', cap: 'Инструмент после стерилизации' },
];

// Помощники работают со списками из базы. Без списка берут начальный каталог
export const serviceById = (id, list = SERVICES) => list.find((s) => s.id === id);
export const masterById = (id, list = MASTERS) => list.find((m) => m.id === id);

export function masterCan(master, serviceIds, services = SERVICES) {
  return serviceIds.every((id) => {
    const s = serviceById(id, services);
    return s && master.cats.includes(s.cat);
  });
}

export function totals(serviceIds, services = SERVICES) {
  let price = 0;
  let dur = 0;
  for (const id of serviceIds) {
    const s = serviceById(id, services);
    if (s) {
      price += s.price;
      dur += s.dur;
    }
  }
  return { price, dur };
}

export const fmtPrice = (n) => `${n.toLocaleString('ru-RU').replace(/ |\s/g, ' ')} ₸`;
export const fmtDur = (m) => (m < 60 ? `${m} мин` : m % 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m / 60} ч`);

export const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
