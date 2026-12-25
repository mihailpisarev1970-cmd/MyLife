# Personal Dashboard Enhanced — улучшенная self-hosted панель управления жизнью

**Personal Dashboard Enhanced** — это улучшенная версия открытого проекта
[Personal Dashboard](https://github.com/romanrostislavovich/personal-dashboard):
самохостинговая панель управления личными данными, финансами, привычками, целями,
здоровьем, задачами и телеметрией. Приложение разворачивается на собственном
сервере или локально в Docker, хранит данные в PostgreSQL и не передаёт их
сторонним облачным сервисам без вашего явного согласия.

> **Проект построен на базе открытого движка**
> [Personal Dashboard](https://github.com/romanrostislavovich/personal-dashboard)
> (MIT License, автор — Roman Rostislavovich). В этом репозитории собраны
> дополнительные модули, интеграции, исправления и улучшения стабильности.
>
> **Без секретов:** в репозитории нет `.env`, токенов, ключей, паролей и
> приватных файлов. Все секреты задаются локально при развёртывании.

---

## Что улучшено по сравнению с оригиналом

| Улучшение | Что именно добавлено / изменено |
| --- | --- |
| 🆕 **Модуль «Мои цели»** | Новый полноценный модуль `libs/modules/goals` (API + Web): планы на месяц, год, 3 и 5 лет, прогресс в %, дата цели, до 3 фотографий к цели, сортировка карточек перетаскиванием, собственные AI-инструменты. Миграции БД `0140_goals.sql`, `0144_goal_photos.sql`, `0145_goal_sort_order.sql`. |
| 🆕 **Модуль «Календарь»** | Новый модуль `libs/modules/calendar` (API + Web): календарь событий с собственным UI, контрактами, AI-инструментами и миграцией `0146_calendar_events.sql`. |
| 🏋️ **Программы тренировок в «Здоровье»** | Вкладка «Мои тренировки»: программы по месяцам и годам, прогресс, заметки, загрузка файлов (PDF, Word до 20 МБ), поиск, календарь года в тренировках, статистика и AI-инструменты. Миграции `0141`–`0143`. |
| 💱 **Официальные курсы ЦБ РФ** | Сервис курсов валют дополнен загрузкой официальных курсов Банка России (`XML_dynamic.asp`, без API-ключа): поддержка RUB и пересчёт через EUR, история по диапазону дат. |
| 🤖 **ИИ-провайдер Polza** | Добавлен провайдер `polza` (`https://polza.ai/api/v1`, модель `openai/gpt-6-luna`) рядом с DeepSeek, OpenAI, Ollama и OpenAI-совместимым API. Расширено логирование ошибок распознавания речи в Telegram-ассистенте. |
| 🎙️ **Голосовые сообщения Telegram в Docker** | В `Dockerfile` добавлен `ffmpeg` для конвертации OGG-голосовых в WAV перед распознаванием речи — голосовой ввод работает в контейнере из коробки. |
| 🔒 **Безопасность и чистая конфигурация** | Исключены персональные прокси-конфигурации и локальные `.env` из публичного репозитория; `.gitignore` защищает `.env`, бэкапы, экспорты, ключи Android и `google-services.json`. Сохранены шифрование токенов, JWT, Rate Limits и демо-режим оригинала. |
| 🛠️ **Актуализированные зависимости** | Обновлён `package-lock.json` и конфигурация TypeScript-путей, подключены новые модули на API и Web. |


### Архитектура (наследуется от открытого движка)

- **Monorepo:** Nx 23, Angular 22 (standalone, signals, OnPush, Material 3),
  NestJS 12, TypeScript 6, Transloco (RU/EN).
- **База данных:** PostgreSQL 17 + Drizzle ORM, миграции в
  `apps/api/migrations` (146 миграций, включая новые `0140`–`0146`).
- **Фоновые задачи:** pg-boss, очереди и напоминания.
- **Клиенты:** веб-приложение и PWA, Electron-десктоп, Android (Capacitor),
  расширение Chrome, Telegram-бот (grammY), MCP-сервер для ИИ-ассистентов.
- **Модульность:** каждый раздел — отдельный модуль в `libs/modules/*`;
  генератор `npx nx g @pd/tools:module` создаёт новый рабочий модуль одной командой.

### Доступные разделы

💰 Финансы · 📔 Дневник · 🧠 Психология · 🌱 Привычки · 🎯 **Мои цели (новый)** ·
📅 **Календарь (новый)** · 🔑 Пароли · 🩺 Здоровье (с **тренировками**) ·
🎬 Фильмы · ✅ Задачи · 👨‍💻 Разработка · 🎧 Музыка · 🎮 Игры · ⏱️ Активность ·
📡 Мониторинг · 🌤️ Погода · 🎂 Дни рождения · 🚀 Проекты · 📖 Жизнь ·
🤖 ИИ (DeepSeek / OpenAI / Ollama / **Polza** / custom) · ✍️ Тексты ·
🛡️ Безопасность · 🔐 VPN · 🖼️ Скриншоты · 🏆 Достижения.

---

## Развёртывание

### Требования

- Docker Engine + Docker Compose (для сервера или локального запуска);
- либо Node.js **>= 24** и PostgreSQL 17 для разработки;
- 2 vCPU / 4 ГБ ОЗУ достаточно для сервера (Ubuntu 24.04);
- домен с A/AAAA-записью на сервер и HTTPS-прокси (Caddy, Traefik или nginx)
  для публичного доступа.

### Вариант 1. Быстрый запуск в Docker (локально или на VPS)

```bash
git clone https://github.com/mihailpisarev1970-cmd/personal-dashboard-enhanced.git
cd personal-dashboard-enhanced

cp .env.example .env
```

Отредактируйте `.env` — **обязательно замените все плейсхолдеры**:

```bash
# Сгенерировать два независимых случайных ключа (минимум 32 символа):
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

| Переменная | Назначение |
| --- | --- |
| `JWT_SECRET` | Подпись сессий, >= 32 символов, случайная строка |
| `ENCRYPTION_KEY` | Шифрование токенов интеграций в БД, >= 32 символов; **потеря ключа = потеря доступа к сохранённым токенам** |
| `ADMIN_EMAIL` | E-mail первого администратора (создаётся при первом запуске) |
| `ADMIN_PASSWORD` | Пароль первого администратора (не оставляйте `change-me-please`) |
| `APP_TIMEZONE` | Часовой пояс ежедневных задач, например `Europe/Moscow` |
| `PUBLIC_URL` | Публичный адрес приложения, например `https://dash.example.com` |
| `DEFAULT_LOCALE` | Язык первого пользователя: `en` или `ru` |
| `ALLOW_REGISTRATION` | `false` для личного экземпляра (по умолчанию) |
| `DATABASE_URL` | Строка подключения к PostgreSQL (в Docker задаётся автоматически) |
| `SYNC_MODE` / `SYNC_TOKEN` / `SYNC_SERVER_URL` | Синхронизация «компьютер ↔ сервер» (`off` / `server` / `client`) |

Затем запустите стек:

```bash
docker compose up -d --build
```

Приложение будет доступно на `http://localhost:3300`. При первом старте
миграции БД применяются автоматически, пользователь `ADMIN_EMAIL` создаётся
сам. Войдите под заданными учётными данными.

> **Только посмотреть?** Добавьте `DEMO_MODE=true` в `.env` **до первого
> запуска**: появится кнопка «Try the demo» с вымышленными данными во всех
> разделах. Не используйте демо-режим вместе с реальными данными.


[![Security](https://github.com/romanrostislavovich/personal-dashboard/actions/workflows/security.yml/badge.svg)](https://github.com/romanrostislavovich/personal-dashboard/actions/workflows/security.yml)
[![Release](https://img.shields.io/github/v/release/romanrostislavovich/personal-dashboard)](https://github.com/romanrostislavovich/personal-dashboard/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**A self-hosted, data-dense personal command center and telemetry ecosystem.**

_Track your digital footprint, monitor infrastructure, analyze habits, and maintain absolute data sovereignty._

### Вариант 2. Сервер с HTTPS и резервными копиями

Для продакшена в репозитории есть готовый набор в `deploy/`:
`deploy/compose.yml`, `deploy/Caddyfile`, `deploy/backup.sh`,
`deploy/deploy.sh` и `deploy/.env.example`.

```bash
cp deploy/.env.example deploy/.env
# заполните домен, e-mail для Let's Encrypt и секреты
docker compose -f deploy/compose.yml up -d --build
```

Сервисы: `caddy` (автоматический HTTPS через Let's Encrypt), `app`, `db`
(PostgreSQL без внешнего доступа), `backup` (ежедневный дамп БД с хранением
14 дней и еженедельной проверкой восстановления). LanguageTool можно
включить для раздела «Тексты»; на сервере с 2 ГБ ОЗУ сервис исключают.

Подробная пошаговая инструкция для VPS (Hetzner, Ubuntu 24.04, Firewall,
DNS, синхронизация, обновления) — в [docs/deploy.md](docs/deploy.md).

### Вариант 3. Локальная разработка

```bash
npm install
cp .env.example .env
npm run db:up      # PostgreSQL в Docker
npm run dev        # API :3300 + Web http://localhost:4200
```

Полезные команды:

```bash
npm run build       # сборка api и web через Nx
npm run lint        # линтинг всех проектов
npm run typecheck   # проверка типов
npm run db:generate # генерация миграции после изменения *.schema.ts
npm run desktop:package  # сборка десктопного приложения Electron
```

Интеграции (Telegram-бот, Spotify, LanguageTool, ИИ-провайдеры, GitHub,
банки и др.) настраиваются в интерфейсе: **Settings → Integrations**, см.
[docs/integrations.md](docs/integrations.md). Архитектура —
[docs/architecture.md](docs/architecture.md), синхронизация —
[docs/sync.md](docs/sync.md), MCP — [docs/mcp.md](docs/mcp.md),
история изменений — [CHANGELOG.md](CHANGELOG.md).

---

## Безопасность

- Никаких секретов в репозитории: `.env`, `.env.before-sync`,
  `deploy/deploy.local.env`, `*.keystore`, `google-services.json` и бэкапы
  исключены через `.gitignore` и не попали в коммиты.
- Все секреты, ключи и токены создаются **вами** на вашем экземпляре после
  клонирования. Никогда не коммитьте заполненный `.env`.
- Сервер отклоняет запуск с публичными плейсхолдерами `JWT_SECRET` и
  `ADMIN_PASSWORD`. Рекомендуется держать приложение за HTTPS; смену
  `ENCRYPTION_KEY` производите только с сохранением старого ключа.
- Сообщения о проблемах безопасности — [SECURITY.md](SECURITY.md).

## Благодарность и лицензия

Проект построен на базе открытого движка
[Personal Dashboard](https://github.com/romanrostislavovich/personal-dashboard),
распространяемого по лицензии [MIT](LICENSE). Все товарные знаки и API
подключённых внешних сервисов принадлежат их владельцам; вы подключаете
собственные аккаунты и ключи на своих условиях.

---

**SEO-ключевые слова:** self-hosted personal dashboard, личная панель управления,
дашборд телеметрии, управление финансами и привычками, планирование целей,
календарь событий, тренировки и здоровье, открытый исходный код, Docker,
Angular, NestJS, PostgreSQL, Nx, Telegram-бот, ИИ-ассистент, Polza AI,
курсы ЦБ РФ, data sovereignty, локальный дашборд, personal command center.

---


---

## Оригинальный проект

Полная документация по всем разделам, интеграциям, синхронизации, MCP и десктопным приложениям доступна в репозитории оригинального движка: [romanrostislavovich/personal-dashboard](https://github.com/romanrostislavovich/personal-dashboard), а также в папке `docs/` этого репозитория.

Лицензия: [MIT](LICENSE).
