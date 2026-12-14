import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Gallery from '@/components/Gallery';
import Services from '@/components/Services';
import Booking from '@/components/Booking';
import CartBar from '@/components/CartBar';
import Fab from '@/components/Fab';
import MasterButton from '@/components/MasterButton';
import { BookingProvider } from '@/components/BookingContext';
import { SALON, photo, fmtPrice } from '@/lib/catalog';
import { getServices, getBarbers, publicBarber } from '@/lib/data';
import { getPublicUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

const FAQ = [
  ['Нужна ли предоплата?', 'Нет. Оплата после стрижки наличными, картой или Kaspi'],
  ['Что если я опоздаю?', 'Подождём 15 минут. Если опаздываете сильнее, напишите в WhatsApp, и мы подвинем время'],
  ['Как отменить запись?', 'В личном кабинете одной кнопкой или по телефону. Отмена бесплатная'],
  ['Стрижёте детей?', 'Да, с 3 лет. Пока стрижём, ребёнок смотрит мультики на планшете'],
  ['Можно прийти без записи?', 'Можно, но свободное кресло не гарантируем. Онлайн-запись занимает минуту'],
  ['Зачем регистрироваться?', 'Это не обязательно. В кабинете видно ваши записи, и их можно отменить в один клик'],
];

export default async function Home() {
  const [user, services, allBarbers] = await Promise.all([getPublicUser(), getServices(), getBarbers()]);
  const barbers = allBarbers.map(publicBarber);
  const minPrice = services.length ? Math.min(...services.map((x) => x.price)) : 0;
  return (
    <BookingProvider services={services} barbers={barbers}>
      <Header user={user} landing />
      <main>
        {/* 1. Главный экран */}
        <section aria-labelledby="h1">
          <div className="hero-cover">
            <img src={photo('photo-1536520002442-39764a41e987', 1600)} alt="Зал парикмахерской" fetchPriority="high" width="1600" height="900" />
            <div className="hero-title">
              <div className="wrap">
                <h1 id="h1">Стрижка в&nbsp;Кызылорде без очереди: запись онлайн за&nbsp;1&nbsp;минуту</h1>
              </div>
            </div>
          </div>
          <div className="hero-info">
            <div className="wrap">
              <div>
                <p className="hero-lead">Выберите услугу, мастера и&nbsp;свободное время. Цены видно сразу, предоплата не&nbsp;нужна</p>
                <div className="facts">
                  <span>
                    ★ <b>{SALON.rating}</b> · {SALON.reviews}&nbsp;отзывов
                  </span>
                  <span className="open">Открыто 10:00-21:00</span>
                  <span>
                    от <b>{fmtPrice(minPrice)}</b>
                  </span>
                  <span>{SALON.address}</span>
                </div>
              </div>
              <a href="#booking" className="btn">
                Выбрать время
                <span className="badge">без звонков</span>
              </a>
            </div>
          </div>
        </section>

        {/* 2. Фото */}
        <section className="section" aria-label="Фото салона">
          <div className="wrap">
            <Gallery title="Стерильный инструмент и мастера, которые не торопятся" />
          </div>
        </section>

        {/* 3. Услуги и цены */}
        <section id="services" className="section section-soft">
          <div className="wrap">
            <h2 className="h2">Цены видно сразу: услуги от&nbsp;{fmtPrice(minPrice)}</h2>
            <p className="lead">Нажмите «+», чтобы добавить услугу к&nbsp;записи. Итог посчитаем внизу</p>
            <Services />
          </div>
        </section>

        {/* 4. Запись */}
        <section id="booking" className="section center">
          <div className="wrap">
            <h2 className="h2">Свободное время на&nbsp;14&nbsp;дней вперёд</h2>
            <p className="lead">4 шага без звонков и&nbsp;предоплаты</p>
            <Booking user={user} />
          </div>
        </section>

        {/* 5. Что дальше */}
        <section className="section section-soft">
          <div className="wrap">
            <h2 className="h2">Через 10&nbsp;минут после записи мастер её подтвердит</h2>
            <ol className="steps" style={{ padding: 0 }}>
              <li>
                <h3>Запись</h3>
                <p>Имя и телефон, больше ничего</p>
              </li>
              <li>
                <h3>Аккаунт, если хотите</h3>
                <p>Перенос и отмена в&nbsp;один клик. Запись появится в&nbsp;нём сама</p>
                {!user && (
                  <a href="/register" className="link" style={{ display: 'inline-block', marginTop: 10 }}>
                    Создать аккаунт
                  </a>
                )}
              </li>
              <li>
                <h3>Подтверждение</h3>
                <p>Мастер напишет в WhatsApp за 10&nbsp;минут</p>
              </li>
              <li>
                <h3>Напоминание</h3>
                <p>За 2&nbsp;часа до визита, чтобы вы не забыли</p>
              </li>
              <li>
                <h3>Кресло уже свободно</h3>
                <p>Приходите ко времени и&nbsp;садитесь без ожидания</p>
              </li>
            </ol>
          </div>
        </section>

        {/* 6. Мастера */}
        <section id="masters" className="section">
          <div className="wrap">
            <h2 className="h2">Мастера, которые сначала спрашивают, а&nbsp;потом стригут</h2>
            <div className="masters">
              {barbers.map((m) => (
                <article key={m.id} className="master">
                  {photo(m.photo, 600) ? <img src={photo(m.photo, 600)} alt={`${m.name}, ${m.role.toLowerCase()}`} loading="lazy" width="600" height="600" /> : <div className="noimg" style={{ aspectRatio: '1 / 1', borderRadius: 0 }} aria-hidden="true">✂</div>}
                  <div className="master-body">
                    <h3>{m.name}</h3>
                    <span className="tag">
                      {m.role}{m.exp ? ` · ${m.exp}` : ''}
                    </span>
                    <p>{m.note}</p>
                    <MasterButton id={m.id} name={m.gen} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Отзыв */}
        <section className="section section-soft" aria-label="Отзывы">
          <div className="wrap review">
            <div>
              <p className="quote">«Объяснила, почему прошлая стрижка не&nbsp;держала форму, и&nbsp;за&nbsp;40&nbsp;минут всё исправила»</p>
              <p className="quote-by">Айгерим, стриглась у&nbsp;Даны</p>
            </div>
            <div className="rating">
              <b>{SALON.rating}</b>
              <div className="stars" aria-hidden="true">★★★★★</div>
              <p className="muted">{SALON.reviews}&nbsp;отзывов в&nbsp;2ГИС</p>
            </div>
          </div>
        </section>

        {/* 8. Вопросы */}
        <section className="section center">
          <div className="wrap">
            <h2 className="h2">Вопросы и&nbsp;ответы</h2>
            <div className="faq">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Контакты */}
        <section id="contacts" className="section section-soft">
          <div className="wrap contacts">
            <div>
              <h2 className="h2">{SALON.address}: 2&nbsp;минуты от&nbsp;остановки «Центр»</h2>
              <ul className="contact-list">
                <li>
                  <span aria-hidden="true">🕙</span>
                  {SALON.hours}
                </li>
                <li>
                  <span aria-hidden="true">📞</span>
                  <a href={SALON.phoneHref}>{SALON.phone}</a>
                </li>
                <li>
                  <span aria-hidden="true">📍</span>
                  <a href={SALON.mapUrl} target="_blank" rel="noopener noreferrer">
                    Открыть в&nbsp;картах
                  </a>
                </li>
              </ul>
              <a href="#booking" className="btn">
                Выбрать время
                <span className="badge">без звонков</span>
              </a>
            </div>
            <div className="map">
              <iframe src={SALON.mapEmbed} title={`Карта: ${SALON.address}`} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups" />
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <CartBar />
      <Fab />
    </BookingProvider>
  );
}
