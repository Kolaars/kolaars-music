# Privacy Policy / Политика конфиденциальности

Effective date: 14 December 2026.

Kolaars Music is a local-first desktop music player. The project has no accounts,
no advertising, no analytics, and no servers of its own. This page explains what
the application stores on your computer and which third-party services it may
contact.

## English

### What is stored locally

Everything the player needs lives in the active profile inside the application
data directory:

- library, playlists, favourites, lyrics, settings, and playback history;
- imported and downloaded audio files and cached cover images;
- a local error log (`logs/kolaars.log` and its rotated copies).

API keys for optional external sources are stored separately, encrypted with the
operating system's credential protection. They are never shown back in the
interface and are not included in profile backups.

### What is never collected

Kolaars Music does not create accounts, does not use telemetry or analytics, and
does not upload the library, listening history, settings, logs, or API keys to
the project. The project does not operate an analytics backend.

### Network requests

The application makes network requests only for the features you use, except for
the optional update check:

- **Update check.** The installed build asks GitHub Releases whether a newer
  version exists. This can be disabled in Settings, or completely with the
  `KOLAARS_DISABLE_UPDATE_CHECK=1` environment variable. GitHub receives standard
  HTTPS request metadata such as your IP address.
- **Internet Archive.** Search queries are sent to archive.org when you search or
  open an online catalogue item.
- **Lyrics.** When you request online lyrics, the track title and artist are sent
  to LRCLIB and/or Wikisource.
- **YouTube Music and SoundCloud.** These sources are optional and require your
  own API key. Search queries, playlist IDs, and track identifiers are sent to the
  corresponding official API. Playback happens in the service's official embedded
  player, which is subject to that service's own privacy policy.
- **Discord Rich Presence.** Disabled by default. If enabled, the current track's
  title, artist, album, playback state, and public artwork URL are sent to the
  local Discord client and may be displayed to other Discord users according to
  your Discord privacy settings.

These third-party services receive standard request information (such as IP
address and user agent) and handle it under their own policies. Kolaars Music does
not add identifiers to those requests.

### Error logs

Uncaught exceptions, process crashes, and IPC failures are written to a local log
inside the active profile. The log is rotated and can be opened or cleared in
Settings → Diagnostics. It is never uploaded automatically. If you choose to
attach it to an issue, you do so manually; it may contain file paths or recording
identifiers, but the application deliberately does not log settings, API keys, or
the contents of your library.

### Your control over the data

You can delete an individual profile or the whole application data directory at
any time. Offline downloads and cached covers are ordinary files and can be
removed with the profile. Clearing a profile removes its library, playlists,
favourites, lyrics, settings, and logs from this computer.

### Contact

Questions about this policy can be raised in
[GitHub Issues](https://github.com/Kolaars/kolaars-music/issues) or in the
[Telegram channel](https://t.me/kolaars_music).

## Русский

### Что хранится локально

Всё, что нужно плееру, лежит в активном профиле внутри каталога данных
приложения:

- библиотека, плейлисты, избранное, тексты, настройки и история воспроизведения;
- импортированные и скачанные аудиофайлы и кэш обложек;
- локальный журнал ошибок (`logs/kolaars.log` и его ротированные копии).

Ключи необязательных внешних источников хранятся отдельно, в зашифрованном виде
средствами операционной системы. Приложение не показывает их обратно в интерфейсе
и не включает в резервную копию профиля.

### Что не собирается

Kolaars Music не создаёт аккаунтов, не использует телеметрию и аналитику и не
загружает библиотеку, историю прослушивания, настройки, журналы или ключи на
серверы проекта. У проекта нет собственного аналитического сервера.

### Сетевые запросы

Приложение обращается к сети только для тех функций, которыми вы пользуетесь,
кроме необязательной проверки обновлений:

- **Проверка обновлений.** Установленная сборка спрашивает GitHub Releases о новой
  версии. Проверку можно выключить в настройках или полностью переменной
  окружения `KOLAARS_DISABLE_UPDATE_CHECK=1`. GitHub получает стандартные
  метаданные HTTPS-запроса, включая IP-адрес.
- **Internet Archive.** Поисковые запросы отправляются на archive.org, когда вы
  ищете или открываете онлайн-запись каталога.
- **Тексты.** При запросе онлайн-текста название трека и исполнитель отправляются
  в LRCLIB и/или Wikisource.
- **YouTube Music и SoundCloud.** Эти источники необязательны и требуют вашего
  собственного ключа API. Поисковые запросы, идентификаторы плейлистов и треков
  отправляются в соответствующий официальный API. Воспроизведение идёт во
  встроенном официальном плеере сервиса и регулируется политикой этого сервиса.
- **Discord Rich Presence.** По умолчанию выключен. Если его включить, название,
  исполнитель, альбом, состояние воспроизведения и публичная ссылка на обложку
  текущего трека отправляются локальному клиенту Discord и могут отображаться
  другим пользователям Discord согласно вашим настройкам приватности в Discord.

Эти сторонние сервисы получают стандартные сведения о запросе (например, IP-адрес
и user agent) и обрабатывают их по своим правилам. Kolaars Music не добавляет к
этим запросам идентификаторы пользователя.

### Журнал ошибок

Необработанные исключения, падения процессов и ошибки IPC пишутся в локальный
журнал внутри активного профиля. Журнал ротируется, его можно открыть или очистить
в «Настройках» → «Диагностика». Автоматически он никуда не отправляется. Если вы
решите приложить его к issue, это делается вручную; в журнале могут встретиться
пути к файлам или идентификаторы записей, но приложение намеренно не записывает
настройки, ключи API и содержимое библиотеки.

### Как управлять данными

Вы можете удалить отдельный профиль или весь каталог данных приложения в любой
момент. Офлайн-загрузки и кэш обложек — обычные файлы, они удаляются вместе с
профилем. Очистка профиля удаляет с этого компьютера его библиотеку, плейлисты,
избранное, тексты, настройки и журналы.

### Связь

Вопросы по этой политике можно задать в
[GitHub Issues](https://github.com/Kolaars/kolaars-music/issues) или в
[Telegram-канале](https://t.me/kolaars_music).
