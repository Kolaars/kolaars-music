# Kolaars Music

**Открытый музыкальный проигрыватель для Windows: только свободная музыка и открытые тексты.**

[![Лицензия: MIT](https://img.shields.io/badge/%D0%BB%D0%B8%D1%86%D0%B5%D0%BD%D0%B7%D0%B8%D1%8F-MIT-blue.svg)](LICENSE)
[![Платформа: Windows](https://img.shields.io/badge/%D0%BF%D0%BB%D0%B0%D1%82%D1%84%D0%BE%D1%80%D0%BC%D0%B0-Windows%2010%2F11%20x64-0078D6.svg)](#требования)
[![Electron 44](https://img.shields.io/badge/Electron-44-47848F.svg)](https://www.electronjs.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Telegram](https://img.shields.io/badge/Telegram-%40kolaars__music-26A5E4.svg?logo=telegram&logoColor=white)](https://t.me/kolaars_music)
[![CI](https://github.com/Kolaars/kolaars-music/actions/workflows/build.yml/badge.svg)](https://github.com/Kolaars/kolaars-music/actions/workflows/build.yml)

Kolaars Music — настольное приложение-музыкальный сервис без регистрации, аккаунтов и
телеметрии. Вся музыка — общественное достояние или Creative Commons из Internet Archive,
все тексты — открытые (встроенный сборник общественного достояния + LRCLIB + Wikisource).

> Интерфейс приложения — на русском и английском; язык выбирается в настройках или
> следует за системой. Каждый трек сопровождается ссылкой на первоисточник и сведениями
> о лицензии.

Новости, анонсы выпусков и обсуждение — в [Telegram-канале](https://t.me/kolaars_music).

> **Android.** Приложение работает и на телефоне: каталог Internet Archive и локальные
> файлы, фон и медиа-уведомление. APK — в [выпуске android-1.3.2](https://github.com/Kolaars/kolaars-music/releases/tag/android-1.3.2),
> подробности порта — в [docs/android.md](docs/android.md).

---

## Содержание

- [Скриншоты](#скриншоты)
- [Документация](#документация)
- [Возможности](#возможности)
- [Планы развития](ROADMAP.md)
- [Требования](#требования)
- [Разработка](#разработка)
- [Скрипты](#скрипты)
- [Сборка дистрибутивов](#сборка-дистрибутивов)
- [Тестирование](#тестирование)
- [Хранение данных](#хранение-данных)
- [Архитектура](#архитектура)
- [Данные и лицензии](#данные-и-лицензии)
- [Участие в проекте](#участие-в-проекте)
- [English](#english)

---

## Скриншоты

| Обзор | Сейчас играет |
| --- | --- |
| ![Обзор](docs/screenshots/01-discover.png) | ![Сейчас играет](docs/screenshots/11-now-playing.png) |

| Мастерская текстов | Поиск в архиве |
| --- | --- |
| ![Мастерская текстов](docs/screenshots/15-lyrics-workshop.png) | ![Поиск](docs/screenshots/03-search.png) |

Полный набор экранов — в `docs/screenshots/`. Их создаёт сам тест:
`node scripts/smoke.mjs --screenshot=docs/screenshots`.

## Документация

- [Первый запуск](docs/getting-started.md) — установка, первые шаги, где лежат данные.
- [Частые вопросы](docs/faq.md) — SmartScreen, ключи, обновления, ошибки и журнал.
- [Источники](docs/sources.md) — YouTube Music и SoundCloud, ключи и импорт плейлиста.
- [Тексты](docs/lyrics.md) — сборник, LRCLIB, Wikisource и мастерская.
- [Данные и лицензии](docs/data.md) — что лежит в репозитории и чего приложение не делает.
- [Приватность](docs/privacy.md) — что хранится локально и какие сервисы получают запросы.
- [Архитектура](docs/architecture.md), [Discord RPC](docs/discord-rpc.md),
  [Android](docs/android.md).

## Возможности

### Музыка

- **Обзор** — 10 подборок из открытых коллекций: джаз, блюз, раннее кантри, рэгтайм,
  танцевальные оркестры, вальсы, рождественская классика, классика и опера, Musopen и
  независимые лейблы (CC). Подборки появляются мгновенно из встроенного каталога, а затем
  дополняются свежими результатами из Internet Archive.
- **Поиск** по Internet Archive с разбивкой по страницам, ограничением по коллекциям и
  сортировкой по популярности (в выборку попадает только `mediatype:audio`).
- **Библиотека** — импорт файлов и папок с диска (MP3, FLAC, OGG, M4A, WAV и другие),
  чтение тегов и обложек через `music-metadata`.
- **Файлы без тегов** — выгрузка из музыкальных сервисов обычно приходит без единого тега,
  с названием только в имени файла и обложкой отдельной картинкой рядом. Такие папки
  разбираются как есть: исполнитель и название берутся из имени `Исполнитель - Название`,
  обложка — из соседнего файла (`Трек.flac.cover.jpg`, `Трек.jpg`, `cover.jpg`), а
  длительность подставляется при первом воспроизведении. Подчёркивания, которыми сервисы
  заменяют символы, запрещённые в именах файлов Windows, восстанавливаются: `Что ты знаешь_`
  становится `Что ты знаешь?`, `AC_DC` — `AC/DC`, `Часть 1_ Начало` — `Часть 1: Начало`.
- **Приоритет форматов** — одна и та же песня часто скачана и как `.flac`, и как `.m4a`.
  При импорте папки на каждую песню остаётся только один файл — лучший по порядку форматов
  из настроек (по умолчанию без потерь впереди). Остальные не попадают в библиотеку, но и не
  удаляются с диска, а их количество показывается в отчёте. Уже добавленные треки не
  подменяются — иначе разъехались бы плейлисты и избранное.
- **Импорт списка треков** — вставьте список «Исполнитель — Название» или откройте
  `.txt`/`.csv`/`.m3u` из другого сервиса. Каждая строка сопоставляется с вашей библиотекой,
  затем (по желанию) с открытым архивом и LRCLIB, и сохраняется плейлистом.
- **Экспорт плейлиста** в M3U8, CSV или JSON — чтобы перенести список в другой сервис или
  открыть в таблице.
- **Избранное, плейлисты и очередь воспроизведения** с перемешиванием и режимами повтора.
- **Загрузки** — сохранение треков на диск для прослушивания офлайн.
- **Источники** (по желанию) — поиск в YouTube Music и SoundCloud через их официальные API.
  Звук играет официальный встроенный плеер сервиса: приложение не извлекает поток, не обходит
  DRM и не скачивает защищённую музыку. Понравившийся трек можно отдельно добавить в
  библиотеку, а публичный плейлист YouTube — импортировать по ссылке вместе с треками.
  Ключи API хранятся зашифрованными и только локально; без ключа источник не делает ни одного
  запроса. Подробнее — [`docs/sources.md`](docs/sources.md).

### Профили

- **Несколько независимых библиотек на одном компьютере.** У каждого профиля свои треки,
  плейлисты, избранное, тексты, обложки и офлайн-загрузки — целиком в отдельной папке.
- Переключение, создание, переименование и удаление на экране «Настройки»; единственный
  профиль удалить нельзя.
- Это **не аккаунты**: вход, пароль и сеть не нужны, данные не покидают компьютер.

### Тексты песен

- **Встроенный сборник** из 65 песен общественного достояния, работает без интернета.
- **Синхронизированный LRC** с подсветкой текущей строки.
- **Онлайн-поиск** только по вашему действию: LRCLIB (тексты и тайминги от сообщества) и
  Wikisource (проверенные тексты в общественном достоянии).
- **Мастерская текстов** — поиск, сравнение кандидатов, ручная правка, синхронизация по
  клику, импорт и экспорт `.lrc`.

### Интерфейс

- **Русский и английский языки.** Язык переключается в настройках («Внешний вид») или
  следует за системой; изменение применяется сразу, без перезапуска. Русский остаётся
  языком по умолчанию. Переведены экраны, диалоги, уведомления, сообщения об ошибках,
  меню приложения и форматы дат, времени и размеров.
- Тёмная и светлая темы, настраиваемый акцентный цвет, четыре варианта вида списков.
- Собственная рамка окна, полноэкранный режим «Сейчас играет», панели текста и очереди.
- **Discord Rich Presence** — необязательный показ текущего трека в профиле Discord
  с кнопкой «Скачать» для открытых записей Internet Archive. Application ID уже встроен:
  достаточно включить функцию в настройках. Ограничения — в
  [`docs/discord-rpc.md`](docs/discord-rpc.md).
- Полный справочник клавиатурных сокращений в приложении, поддержка медиа-клавиш Windows.

### Обновления

- **Установленная версия обновляется сама.** Через 20 секунд после запуска и затем каждые
  6 часов приложение проверяет публичные GitHub Releases. Новая версия скачивается внутри
  приложения (с проверкой SHA-512), устанавливается по кнопке «Перезапустить и обновить» и
  открывает уже новую сборку. Библиотека, плейлисты и настройки сохраняются.
- **Плашка и настройки.** Найденное обновление показывается постоянной плашкой внизу окна;
  прогресс, состояние и ручная проверка — в «Настройках» → «Обновления» и в меню
  «Справка» → «Проверить обновления…».
- **Портативная версия** не заменяет свой `.exe`: она проверяет версию и открывает страницу
  релиза, откуда можно скачать новый файл.
- **Автопроверка отключается** переключателем в настройках; переменная
  `KOLAARS_DISABLE_UPDATE_CHECK=1` отключает её полностью.

### Приватность и безопасность

- **Нет аккаунтов, нет собственных серверов, нет аналитики.** Сеть используется только для
  запросов к открытым API Internet Archive, LRCLIB и Wikisource, проверки обновлений на
  GitHub Releases, а также — если вы сами подключили «Источники» — к официальным API
  YouTube и SoundCloud. Ключи этих API хранятся в зашифрованном виде в локальном хранилище
  ОС и никогда не попадают в интерфейс обратно.
- **Фоновая проверка обновлений ничего не передаёт.** Запрос к GitHub Releases не содержит
  идентификаторов, содержимого библиотеки или истории прослушивания; это обычное чтение
  публичного списка релизов. Проверка отключается в настройках.
- **Профили полностью локальны.** Несколько независимых библиотек на одном компьютере; ни
  регистрации, ни пароля, ни обмена данными между устройствами.
- **Журнал ошибок не отправляется.** Необработанные исключения и падения процессов пишутся
  в `logs/kolaars.log` внутри активного профиля. Файл ротируется, открывается и очищается в
  «Настройках» → «Диагностика»; прикладывать ли его к issue, решает пользователь.
- **Discord Rich Presence выключен по умолчанию.** Если его включить, в локальный клиент
  Discord уходят только название и исполнитель текущего трека, состояние и публичные
  ссылки. Приложение не использует собственный сервер и не отправляет историю прослушивания.
- Изолированный рендерер: `contextIsolation`, `sandbox`, без `nodeIntegration`.
- Локальный звук и обложки отдаются через привилегированную схему `kmedia://` со строгим
  списком разрешённых путей — прямого доступа к `file://` у интерфейса нет.
- Интерфейс собранного приложения отдаётся встроенным HTTP-сервером **только на
  `127.0.0.1`** (порты 41723–41727). Это нужно официальным встроенным плеерам YouTube:
  у страницы должен быть обычный HTTP-origin и referrer. Сервер не выходит за пределы
  компьютера и отдаёт только файлы самого интерфейса.
- Строгий CSP применяется и к собранному приложению (заголовок приходит с ответом
  локального сервера).

---

## Требования

| Компонент | Версия |
| --- | --- |
| Windows | 10 или 11, x64 |
| Node.js | ≥ 20.19.0 (проверено на 24.x) |
| npm | 10 или новее |

Интернет нужен только для онлайн-поиска музыки и текстов и для проверки обновлений;
встроенный каталог и сборник текстов работают офлайн.

---

## Разработка

```powershell
git clone https://github.com/Kolaars/kolaars-music.git
cd kolaars-music
npm install
npm run dev
```

Если в PowerShell запрещены скрипты `.ps1`, вызывайте npm напрямую:

```powershell
& "C:\Program Files\nodejs\npm.cmd" run dev
```

`npm run dev` поднимает Vite с горячей заменой модулей и запускает Electron. Главный процесс
собирается в `out/main`, прелоад — в `out/preload`, интерфейс — в `out/renderer`.

Перед коммитом стоит прогнать полный набор проверок:

```powershell
npm run typecheck   # tsc для main/preload и для renderer
npm run build       # production-сборка всех трёх процессов
npm run smoke       # сборка + автоматический тест интерфейса
```

---

## Скрипты

| Команда | Что делает |
| --- | --- |
| `npm run dev` | Запуск приложения в режиме разработки (HMR). |
| `npm run start` | Просмотр production-сборки через `electron-vite preview`. |
| `npm run build` | Сборка main, preload и renderer в каталог `out/`. |
| `npm run typecheck` | Проверка типов (`typecheck:node` + `typecheck:web`). |
| `npm test` | Все юнит-проверки без Electron (`test:tracklist`, `test:covers`, `test:names`, `test:range`, `test:fixtures`, `test:logs`, `test:sources`, `test:discord`, `test:tags`, `test:i18n`, `test:updates`). |
| `npm run test:tracklist` | Юнит-проверки разбора списков треков и экспорта плейлистов. |
| `npm run test:covers` | Юнит-проверки поиска обложек рядом с аудиофайлом. |
| `npm run test:names` | Юнит-проверки восстановления символов, запрещённых в именах файлов. |
| `npm run test:range` | Юнит-проверки разбора `Range`-заголовков для `kmedia://` (перемотка локальных файлов). |
| `npm run test:fixtures` | Проверка локального fixture-сервера: формы ответов архива, `Range`, обложки и режимы ошибок. |
| `npm run test:logs` | Проверка локального журнала ошибок: запись, ротация, очистка и пределы размера. |
| `npm run test:sources` | Разбор ссылок и импорт плейлиста YouTube с подменённым `fetch`. |
| `npm run test:discord` | Юнит-проверки кнопок Discord Rich Presence и правил доступа к ним. |
| `npm run test:tags` | Юнит-проверки чтения тегов и обложек из аудиофайлов. |
| `npm run test:i18n` | Проверка полноты английского словаря, placeholder'ов и отсутствия кириллицы. |
| `npm run smoke` | Сборка + smoke-тест интерфейса на локальном fixture-сервере, без зависимости от Internet Archive. |
| `npm run smoke:packaged` | Smoke-тест **упакованного** приложения из `release/win-unpacked`; тоже на fixture-сервере. |
| `npm run smoke:live` | Сборка + smoke-тест против настоящего Internet Archive (отдельный opt-in прогон). |
| `npm run smoke:live:packaged` | Smoke-тест упакованного приложения против настоящего Internet Archive. |
| `npm run tools:seed` | Готовит офлайн-кэш инструментов упаковки (запускается автоматически перед `pack`/`dist`). |
| `npm run pack` | Сборка и упаковка распакованного приложения в `release/win-unpacked`. |
| `npm run dist` | Дистрибутив по умолчанию (NSIS + portable). |
| `npm run dist:win` | Дистрибутив для Windows. |
| `npm run dist:portable` | Только портативный `.exe`. |
| `npm run dist:nsis` | Только установщик NSIS. |

GitHub Actions (`.github/workflows/build.yml`) повторяет проверку типов и `npm test`
на Windows и Ubuntu, запускает smoke-тест с сохранением экранов и — по тегу или при
ручном запуске — собирает установщики и проверяет упакованное приложение.

Вспомогательные скрипты в `scripts/` запускаются напрямую через `node`:

| Скрипт | Назначение |
| --- | --- |
| `node scripts/generate-icons.mjs` | Перерисовывает иконки приложения в `resources/`. |
| `node scripts/build-seed-catalog.mjs [--per-shelf 24]` | Пересобирает `data/seed-catalog.json` из живых запросов Internet Archive. |
| `node scripts/fetch-builder-tools.mjs [--all] [--list]` | Готовит офлайн-кэш `electron-builder`. |
| `node scripts/fixtures/server.mjs [--port=PORT]` | Поднимает детерминированный локальный заменитель Internet Archive для тестов. |
| `node scripts/smoke.mjs [--live] [--screenshot=DIR] [--keep-open]` | Smoke-тест по CDP; по умолчанию на fixture-сервере, с `--live` — на настоящем архиве. |
| `node scripts/smoke-packaged.mjs [--live] [--exe=PATH] [--screenshot=DIR]` | Smoke-тест собранного приложения (asar, `kmedia://`, локальный импорт, перезапуск на том же профиле). |

---

## Сборка дистрибутивов

```powershell
npm run dist:portable   # release/kolaars-music-1.3.4-portable.exe
npm run dist:nsis       # release/kolaars-music-1.3.4-setup.exe
```

Конфигурация упаковки — `electron-builder.yml`: установщик NSIS и портативная версия для
Windows x64, иконки из `resources/`, `data/seed-catalog.json` попадает в `resources/data/`.
`music-metadata` исключён из архива asar (`asarUnpack`), потому что главный процесс
загружает его динамическим `import()`.

### Сборка без доступа к GitHub release-assets

`electron-builder` по умолчанию скачивает дополнительные инструменты (rcedit, 7-Zip, NSIS) и
альтернативный открытый `ffmpeg` с GitHub. В сетях, где клиент Node не может дойти до
`release-assets.githubusercontent.com`, а `curl.exe` работает, упаковка падает с
`RequestError`. Поэтому проект уже настроен на офлайн-путь:

* `electronDist: node_modules/electron/dist` — упаковка использует Electron, распакованный
  при `npm install`, вместо повторной загрузки zip-архива из релиза;
* `downloadAlternateFFmpeg: false` — берётся `ffmpeg.dll` из дистрибутива Electron.

Остаются инструменты правки ресурсов и сборки установщика. Их кэш проверяется и при
необходимости скачивается по `curl.exe` с проверкой SHA-256 **автоматически** перед каждой
командой упаковки (`tools:seed`); заранее прогреть кэш можно и вручную:

```powershell
npm run tools:seed   # rcedit, 7-Zip и NSIS → кэш electron-builder
npm run pack         # после этого упаковка идёт без обращений к сети
```

Каталог кэша — `%LOCALAPPDATA%\electron-builder\Cache`; путь можно переопределить переменной
окружения `ELECTRON_BUILDER_CACHE`. Если сеть до GitHub всё-таки доступна и вы хотите
отгружать сборку без проприетарных кодеков, верните `downloadAlternateFFmpeg: true`.

---

## Тестирование

`npm run test:tracklist` проверяет чистую логику импорта — разбор строк, CSV с заголовком,
M3U, нормализацию для сопоставления и круговорот «экспорт → импорт». Тесты запускают
настоящий модуль `src/shared/tracklist.ts` (он компилируется во временный каталог), а не его
копию, и не требуют Electron.

`npm run test:covers` так же проверяет поиск обложки рядом с аудиофайлом
(`src/main/sidecarCover.ts`) на настоящих файлах во временном каталоге: оба соглашения
именования, порядок приоритета, регистр букв, каталоги и пустые файлы вместо картинок.

`npm run test:names` проверяет восстановление символов, запрещённых в именах файлов Windows
(`src/shared/fileNames.ts`): вопросительный знак в конце имени, двоеточие перед подзаголовком,
слэш между словами — и случаи, в которых подчёркивание означает именно подчёркивание.

`npm run test:range` проверяет разбор `Range`-заголовков и типы содержимого для `kmedia://`
(`src/main/byteRange.ts`): открытые с обоих концов диапазоны, суффикс `-500`, запрос за концом
файла и мусорные заголовки, которым положено отдавать файл целиком. Без диапазонов браузер
считает поток не подлежащим перемотке — полоса перемотки перестаёт работать, а переход
к строке текста или к сохранённой позиции начинает песню заново.

`npm run test:i18n` проверяет английский словарь `src/shared/i18n.en.ts`: каждый
литерал `t('…')` в интерфейсе и главном процессе должен иметь перевод, placeholder'ы
`{0}`/`{name}` должны совпадать, а в английских строках не должно оставаться кириллицы.
Динамические подписи (маршруты, сокращения, форматы, провайдеры) проверяются smoke-тестом.

`npm run test:updates` проверяет сравнение версий из `src/shared/update.ts` (`v1.3.4`,
числовые сегменты, pre-release, метаданные сборки). Ошибка здесь означала бы либо
пропущенное обновление, либо бесконечный цикл установки одной и той же версии.

`npm run test:logs` проверяет локальный журнал ошибок из `src/main/logStore.ts`: запись
в файл, обрезку длинных сообщений, ротацию с ограничением числа файлов и очистку, которая
не трогает посторонние файлы в папке.

`npm run test:sources` проверяет импорт плейлиста YouTube: разбор ссылок
(`src/shared/external.ts`) — ссылки без схемы, `music.youtube.com`, лишние параметры и
отказ для watch-линка, чужого домена или короткого id — и сам импорт
(`src/main/providers/youtube.ts`) с подменённым `fetch`: порядок треков, разбор
метаданных, лимит в 250 треков и понятные ошибки для 404/403 и пустого плейлиста.

Все группы запускаются одной командой `npm test`.

`npm run smoke` собирает приложение, запускает настоящий Electron с включённой отладкой по
протоколу Chrome DevTools и проверяет, что интерфейс действительно поднялся: оболочка, меню,
подборки, воспроизведение по клику на карточку, транспорт, панель текста, панель очереди,
экран «Сейчас играет», переходы по маршрутам, создание плейлиста, поиск по встроенному
сборнику текстов, поиск по открытому архиву и импорт папки без тегов с обложками
отдельными файлами, восстановлением «?» в имени и пропуском второго формата той же песни.
Отдельный раздел проверяет текст и большой экран, нажимая по интерфейсу настоящей мышью через
CDP: программный `click()` не порождает `pointerdown` и не поймал бы часть этих ошибок.
Локальный файл при этом обязан быть перематываемым на всю длину, а нажатие строки текста —
сдвигать воспроизведение в её время; редактор текста обязан дождаться сохранённого текста и
показать его, а не открыться пустым.
Любое необработанное исключение или вызов `console.error` в рендерере валит тест.

```powershell
node scripts/smoke.mjs --screenshot=docs/screenshots   # сохранить экраны интерфейса
node scripts/smoke.mjs --keep-open                       # не закрывать окно после теста
```

По умолчанию smoke-скрипты поднимают `scripts/fixtures/server.mjs` на свободном порту
loopback и передают его адрес приложению через `KOLAARS_ARCHIVE_BASE_URL`. Сервер отвечает
теми же формами, что archive.org: поиск, метаданные, WAV с поддержкой `Range` и PNG-обложки.
Поэтому `npm test`, `npm run smoke` и `npm run smoke:packaged` не зависят от доступности
Internet Archive. Реальные запросы остаются отдельным opt-in прогоном:

```powershell
npm run smoke:live              # исходники против настоящего archive.org
npm run smoke:live:packaged     # упакованное приложение против archive.org
```

Сервер можно запустить и вручную: `node scripts/fixtures/server.mjs --port=8080`.
Для проверки повторов и таймаутов у него есть режимы ошибок: `?__fail=429`,
`?__fail=500`, `?__fail=bad-json`, `?__fail=timeout` и задержка `?__delay=250`.

Отдельно проверяется то, что не может проверить запуск из исходников, — сам
**упакованный** артефакт. `npm run smoke:packaged` открывает `release/win-unpacked`, убеждается,
что интерфейс загрузился из `app.asar`, что `music-metadata` разрешается из распакованного
архива (теги и длительность локального файла), что боковой `.lrc` импортировался, что
привилегированная схема `kmedia://` действительно проигрывает локальный файл и позволяет
перематывать его в любую точку, а затем закрывает приложение и открывает его снова на том же
профиле: обложка рядом с файлом обязана отрисоваться, а звук — играть и перематываться.
В fixture-режиме дополнительно обязательны воспроизведение seed-трека и загрузка обложек с
локального сервера — это проверяет и CSP, и переписывание ссылок встроенного каталога.

```powershell
npm run pack                    # собрать release/win-unpacked
npm run smoke:packaged          # или: node scripts/smoke-packaged.mjs --exe=PATH
```

---

## Хранение данных

Всё состояние приложения — один документ `kolaars.json` внутри каталога **профиля** в
`%APPDATA%\Kolaars Music\profiles\<id>\`. Он пишется **атомарно** (через временный файл и
переименование) и с задержкой (debounce), поэтому его удобно просматривать, копировать и
бэкапить. Рядом лежат подкаталоги `downloads/` (офлайн-загрузки) и `covers/` (обложки) —
то есть профиль целиком переносится копированием одной папки.
Обложка, лежащая рядом с треком, не копируется в профиль: на неё просто ссылаются.

В `logs/` лежит локальный журнал ошибок (`kolaars.log` и до четырёх архивных файлов).
Он никуда не отправляется автоматически: открыть папку или очистить журнал можно в
**Настройки → Диагностика**. Старые записи удаляются сами, поэтому журнал не растёт бесконечно.

Список профилей и активный профиль хранит небольшой реестр `profiles.json` в корне
каталога данных. Если каталог остался от версии без профилей (файл `kolaars.json` лежал в
корне), при первом запуске он переносится в профиль «Основной» — существующая библиотека не
теряется.

В документе хранятся настройки, плейлисты, избранное, тексты, история и состояние сессии.
Списки треков ссылаются на записи **по идентификатору**, а сами треки лежат в отдельном
словаре и во встроенном каталоге — поэтому файл не раздувается даже на больших библиотеках.

Если файл повреждён, приложение не перезаписывает его, а переименовывает в
`kolaars.json.corrupt-<время>` и стартует с чистого состояния.

---

## Архитектура

```
src/
  main/              # главный процесс (CommonJS)
    index.ts         # окно, схема kmedia://, CSP, жизненный цикл
    ipc.ts           # все IPC-обработчики
    db.ts            # JSON-документ: атомарно + debounce
    log.ts           # ошибки процессов в локальный журнал (без отправки)
    logStore.ts      # запись, ротация и очистка файла журнала
    media.ts         # протокол kmedia:// со списком разрешённых путей
    http.ts          # fetch с таймаутами, ретраями и LRU-кэшем
    localFiles.ts    # импорт файлов и папок, чтение тегов и обложек
    importList.ts    # сопоставление вставленного списка треков с источниками
    downloads.ts     # офлайн-загрузки
    providers/       # archive.ts (Internet Archive), lyrics.ts (LRCLIB, Wikisource)
    lyrics/pack.ts   # встроенный сборник текстов
  preload/           # мост window.kolaars — безопасный API без Node в окне
  renderer/src/      # React 19: state (zustand), views, components, styles
  shared/            # доменная модель, каналы IPC, LRC, tracklist.ts, i18n.ts / i18n.en.ts
data/                # seed-catalog.json, lyrics-pack.json
scripts/             # иконки, каталог, кэш упаковки, юнит-проверки, smoke-тесты
```

Подробности — в [docs/architecture.md](docs/architecture.md),
[docs/lyrics.md](docs/lyrics.md) и [docs/data.md](docs/data.md).

---

## Данные и лицензии

**Код** распространяется под лицензией [MIT](LICENSE).

**Музыка и обложки** — из Internet Archive: Great 78 Project (оцифрованные шеллачные
пластинки, общественное достояние), Musopen (записи, переданные в общественное достояние) и
коллекция Netlabels (Creative Commons). Приложение само ничего не распространяет: оно
воспроизводит записи с их первоисточников и показывает ссылку и лицензию каждой записи.

**Встроенный сборник текстов** (`data/lyrics-pack.json`) — тексты, опубликованные до 1931
года и потому находящиеся в общественном достоянии США.

**Онлайн-тексты** — LRCLIB и Wikisource, только по явному действию пользователя и с
возможностью отключить их в настройках.

Каждое стороннее имя и ссылка перечислены на экране «О программе» внутри приложения.

### Что приложение не делает

Импорт списка треков — это сопоставление **названий**, а не загрузка чужого каталога.
Kolaars Music не обращается к Яндекс.Музыке, Spotify, Genius и другим закрытым сервисам:
их правила запрещают автоматический доступ, а тексты песен охраняются авторским правом.

Отдельно есть «Источники» — но и там приложение остаётся плеером, а не загрузчиком. Оно
обращается только к **официальным** API YouTube Data API v3 и SoundCloud, которые вы
подключаете своим ключом. Звук воспроизводит официальный встроенный плеер сервиса; приложение
не извлекает аудиопоток, не подделывает подпись, не обходит DRM и не скачивает защищённые
треки. Реклама, ограничения и правила сервиса действуют как обычно.

Практическое следствие: для современной защищённой музыки свободного источника звука не
существует. Такая строка сохраняется как название и текст (из LRCLIB) **без аудио** —
воспроизвести её можно, только добавив свой файл в библиотеку. Звук берётся лишь оттуда,
где это разрешено: ваши файлы, офлайн-загрузки, открытый архив и официальные плееры
подключённых сервисов.

---

## Участие в проекте

Приветствуются pull request'ы: новые подборки и записи, тексты для сборника, исправления
интерфейса. Пожалуйста, прочитайте [CONTRIBUTING.md](CONTRIBUTING.md) и
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). О проблемах безопасности — в [SECURITY.md](SECURITY.md).

Новости, анонсы выпусков и обсуждение — в [Telegram-канале](https://t.me/kolaars_music).

Планы развития — в [ROADMAP.md](ROADMAP.md). История изменений — в [CHANGELOG.md](CHANGELOG.md).

---

## English

**Kolaars Music** is an open-source Windows desktop music service: public-domain and Creative
Commons music from the Internet Archive, paired with openly licensed lyrics (a bundled
public-domain pack plus on-demand LRCLIB and Wikisource lookups). The interface is available
in Russian and English; Russian is the default, and Settings can follow the operating system.

*Electron 44 · React 19 · TypeScript · Vite (electron-vite) · Zustand · electron-builder.*

```bash
npm install
npm run dev            # development with HMR
npm run typecheck      # type-check main/preload and renderer
npm test               # all unit checks, including the fixture-server contract
npm run smoke          # build + CDP smoke test on the local fixture server
npm run smoke:live     # optional: the same smoke test against the real archive
npm run smoke:packaged # verify the packaged artefact in release/win-unpacked
npm run dist:portable  # portable Windows .exe  → release/
npm run dist:nsis      # NSIS installer          → release/
```

* No accounts, no telemetry, no servers of our own. **Profiles** are purely local: several
  independent libraries on one machine, each a directory under `userData/profiles/<id>/`.
* Paste or import a track list from another service (`.txt`/`.csv`/`.m3u`) and the app matches
  each line against your library, then optionally the open archive and LRCLIB; playlists export
  to M3U8/CSV/JSON.
* It never talks to closed services (Yandex Music, Spotify, Genius). Copyrighted songs are kept
  as a title plus lyrics with **no audio**, because there is no legitimate free source for them.
* Optional **Sources** connect official YouTube Data API v3 and SoundCloud APIs with a key you
  supply. Playback happens inside the provider's own embedded player; the app does not extract
  streams, bypass DRM, or download protected music. Keys are encrypted locally with the OS
  keystore and never returned to the renderer.
* All library data lives in a single `kolaars.json` document per profile, written atomically and
  debounced.
* Local audio and artwork reach the renderer only through a privileged `kmedia://` scheme
  with an explicit path allowlist; the window runs with `contextIsolation` and `sandbox`.
* The UI is localised through a shared dictionary (`src/shared/i18n.ts`) used by both the
  renderer and the native menu. Switch language under **Settings → Appearance**, or let it
  follow the OS; no restart is needed. `npm run test:i18n` keeps the English dictionary in
  sync with the Russian source strings.
* Tests and smoke runs use a deterministic local stand-in for the Internet Archive
  (`scripts/fixtures/server.mjs`); the real archive is opt-in via `npm run smoke:live`.
* Crash reports go to a local, rotated `logs/kolaars.log` inside the active profile. They are
  never uploaded; **Settings → Diagnostics** reveals the folder or clears the files.
* The packaged UI is served by a built-in HTTP server bound to **`127.0.0.1` only**
  (ports 41723–41727). Official YouTube embeds need a normal HTTP origin and referrer;
  a `file://` page is rejected with error 153. The server exposes nothing but the app's
  own interface files and never leaves the machine.
* Bundled data: `data/seed-catalog.json` (211 tracks across 10 shelves) and
  `data/lyrics-pack.json` (65 pre-1931 songs). Both are regenerated by the scripts in
  `scripts/`.
* Packaging uses `electronDist: node_modules/electron/dist` and
  `downloadAlternateFFmpeg: false`, and `scripts/fetch-builder-tools.mjs` pre-seeds
  electron-builder's tool cache over `curl.exe` with SHA-256 verification, so builds work on
  restricted networks.

News, release announcements and discussion: [Telegram channel](https://t.me/kolaars_music).

Code is MIT licensed; bundled music, artwork and lyrics keep their own licences — see
[docs/data.md](docs/data.md).
