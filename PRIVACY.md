# Данные и разрешения

[Русский README](README.md) · [English](#english)

**Где работает.** Chrome запускает расширение на HTTPS-страницах Twitch и во встроенных фреймах Twitch. Скрипты читают и меняют разметку страницы, чтобы скрывать счётчики, переставлять карточки и управлять приоритетом превью. При просмотре плеера на другом сайте скрипт работает внутри фрейма Twitch.

**Что хранится.** В `chrome.storage.local` сохраняются пять настроек — общий выключатель, скрытие чисел, локальная сортировка, режим порядка и язык. Ссылки на элементы страницы нужны в памяти открытой вкладки для восстановления интерфейса.

**Сеть.** Расширение не запрашивает пароль или токен, не сохраняет историю просмотров и не отправляет аналитику. Браузер загружает изображения по адресам, которые указал Twitch. Опережающая загрузка может увеличить расход трафика. Сам Twitch продолжает работать по своим правилам.

**Удаление.** В `chrome://extensions` нажми **Удалить** и обнови открытые страницы Twitch.

[Манифест](extension/manifest.json) · [Настройки](extension/settings.js) · [Загрузка изображений](extension/images.js)

## English

[English README](README.en.md) · [Manifest](extension/manifest.json) · [Settings](extension/settings.js) · [Image loading](extension/images.js)

The extension reads and modifies the DOM of HTTPS Twitch pages and Twitch frames to hide counts, sort cards and prioritize thumbnails. On a third-party page containing an embedded player it runs inside the Twitch frame.

Five preferences are kept in `chrome.storage.local` — enabled, hide counts, local sorting, sort mode and language. The extension keeps temporary references to page elements so it can undo its changes.

The extension does not request credentials, record viewing history or send telemetry. Chrome loads images from URLs supplied by Twitch. Loading ahead can increase data usage. Twitch continues to operate under its own policies.

To uninstall, select **Remove** in `chrome://extensions` and refresh any open Twitch tabs.
