# Cinema API — NestJS ДЗ №2

PostgreSQL + TypeORM для сервісу кінотеатру з ДЗ №1.
Стартовий код: власний HW1 Владислава, commit
`6bb618432a998d3961269c5cef8a1e317be7da1a`.
HW1 залишається в окремому репозиторії.

## Запуск

Потрібні Node.js 22+, npm, Docker Engine і Docker Compose.
Команди виконуйте з кореня цього проєкту.

```sh
npm ci
cp .env.example .env
docker compose up -d --wait
npm run migration:run
npm run seed
npm run start:dev
```

API: http://localhost:3000, Swagger: http://localhost:3000/docs,
OpenAPI JSON: http://localhost:3000/docs-json.

Приклад `.env` (локальні демонстраційні значення, не реальні секрети):

```dotenv
NODE_ENV=development
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=55432
DB_USERNAME=cinema
DB_PASSWORD=cinema_local_only
DB_DATABASE=cinema_hw2
```

`ConfigModule` перевіряє конфігурацію через клас із декораторами
`class-validator`; застосунок не стартує без усіх параметрів БД.
Порт API за замовчуванням — 3000, режим — development.
Сервіси конфігурації використовують `ConfigService`.
CLI та seed використовують ту саму перевірку й параметри TypeORM.
`.env`, `node_modules`, результати збірки не потрапляють у Git.

## Схема і міграції

PostgreSQL 17 працює в окремому Compose-сервісі, порт опубліковано лише на
127.0.0.1. Дані лежать у volume цього Compose-проєкту.

П'ять таблиць: `films`, `halls`, `showings`, `bookings`, `booking_seats`.
UUID генерує PostgreSQL, час зберігається як `timestamptz`, ціни — цілі копійки.
Схему створюють виключно міграції: `synchronize: false`,
`migrationsRun: false`. CLI DataSource: `src/database/data-source.ts`.
Налаштовано `uuidExtension: 'pgcrypto'`; автоматичне встановлення розширень
TypeORM вимкнено, `pgcrypto` встановлює окрема оборотна міграція.
Починайте зі свіжої БД, створеної цим Compose.

```sh
npm run migration:show
npm run migration:run
npm run migration:revert
```

Один `migration:revert` відкочує одну останню міграцію. Щоб повністю прибрати
схему, виконайте відкат тричі; дані таблиць буде видалено. Застосовані міграції
не редагуйте — зміни схеми додавайте новою міграцією.

`npm run seed` створює два фільми, два зали, чотири сеанси в різні майбутні
дати й одне бронювання двох місць. Повторний запуск не дублює та не змінює
вже створені записи. Seed виконується в транзакції.

## Маршрути

| Метод | Шлях | Результат |
| --- | --- | --- |
| POST / GET | /films | Створення / перелік фільмів |
| GET / PATCH / DELETE | /films/:id | Перегляд / оновлення / видалення |
| POST / GET | /halls | Створення / перелік залів |
| GET / DELETE | /halls/:id | Зал з місцями / видалення |
| POST / GET | /showings | Створення / сторінка сеансів |
| GET | /showings/:id | Сеанс з назвами фільму і залу |
| GET | /showings/:id/seats | Схема місць з isBooked |
| POST / GET | /showings/:id/bookings | Бронювання / перелік бронювань сеансу |
| GET | /bookings | Усі бронювання |
| DELETE | /bookings/:id | Скасування і звільнення місць |

У `GET /showings` параметри необов'язкові:
`filmId`, `date=YYYY-MM-DD`, `page=1`, `limit=20` (1–100),
`sort=asc|desc`. Доба означає UTC, межі — включно з її початком і до початку
наступної доби. Сортування: `startsAt` у вибраному напрямку, потім `id ASC`.
Відповідь: `{ items, total, page, limit }`. Фільтри, сортування та обмеження
виконує Query Builder у PostgreSQL.

Бронювання і всі місця записуються однією транзакцією, тільки через її
`EntityManager`. Унікальний індекс
`uq_booking_seats_showing_row_seat(showing_id, row, seat)` захищає від
одночасної купівлі одного місця. SQLSTATE 23505 цього індексу перетворюється
на HTTP 409 після відкату; клієнт не отримує текст SQL-помилки.
Порядок місць у POST і обох GET бронювань відповідає порядку запиту: колонка
`position` зберігає його незалежно від сортування місць для вставки.
Для історичних рядків, що не містили порядку запиту, нова міграція зберігає
попередній порядок GET (row, seat); відновити втрачений порядок запиту неможливо.
Видалення бронювання звільняє місця через `ON DELETE CASCADE`.
Фільм і зал із сеансами захищені `ON DELETE RESTRICT`, API повертає 409.

Глобальний фільтр повертає `{ statusCode, message, path }`; `message` —
рядок або масив повідомлень валідації. Невідомі серверні помилки дають
безпечне повідомлення 500. У Swagger описані DTO сторінки, query-параметри
і структура відповідей 400/404/409.

## Перевірка

```sh
npm run build
npm run lint
```

Інтеграційні тести працюють із реальною PostgreSQL і очищають таблиці.
Захист вимагає `NODE_ENV=test`, loopback-хост і назву БД із суфіксом `_test`.
Для перевірки використовуйте окремий Compose-проєкт і volume:

```sh
export NODE_ENV=test DB_HOST=127.0.0.1 DB_PORT=55440
export DB_USERNAME=cinema DB_PASSWORD=cinema_local_only DB_DATABASE=cinema_hw2_test
docker compose -p nestjs-hw2-test up -d --wait
npm run migration:run
npm run migration:revert
npm run migration:revert
npm run migration:revert
npm run migration:run
npm run seed
npm run seed
npm test
docker compose -p nestjs-hw2-test down -v
```

`down -v` видаляє лише тестовий volume вибраного Compose-проєкту.
Для повсякденної роботи без видалення даних: `docker compose down`.

Тести покривають маршрути HW1, валідацію, межі UTC, фільтрацію, сортування,
пагінацію, HTTP 409 без часткового запису, пряме порушення SQL-індексу,
10 конкурентних HTTP-запитів на одне місце, повторне бронювання після видалення,
збереження даних після перезапуску застосунку, Swagger і повторний seed.

`requests.http` призначено для VS Code REST Client. Виконуйте зверху вниз:
іменовані запити передають створені ідентифікатори наступним запитам.
Файл містить усі маршрути та приклади помилок. Дати обчислюються від поточного
дня, тому приклади залишаються придатними після дедлайну.

Додаткова перевірка запущеного API: `BASE_URL=http://localhost:3000 python scripts/smoke-test.py`.
Виконуйте на тестовій БД: скрипт створює демонстраційні фільми, зал і сеанси.
