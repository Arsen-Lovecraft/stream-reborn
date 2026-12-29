# Build and tests · Сборка и тесты

[English README](../README.md) · [Русская инструкция](../README.ru.md)

Load [extension](../extension) directly into Chrome for development. The optional ZIP build uses Python 3.11+ and its standard library. The archive includes the extension and the [MIT license](../LICENSE). To verify a download, compare the PowerShell output below with the SHA-256 on the release page.

Расширение написано на JavaScript, CSS и HTML. Исходники в [extension](../extension) можно загрузить в Chrome сразу. Расширение не требует Node.js, Python или установки npm-пакетов.

## Build ZIP · Собрать ZIP

Из корня проекта запусти команду в Python 3.11 или новее.

```sh
python -B package.py
```

Скрипт собирает `twitch-reborn.zip` из файлов расширения и [лицензии MIT](../LICENSE), затем сверяет каждый файл с оригиналом. В архиве `manifest.json` и `LICENSE` лежат в корне.

Для проверки SHA-256 скачанного архива сравни результат с контрольной суммой в описании соответствующего релиза.

```powershell
Get-FileHash -LiteralPath .\twitch-reborn.zip -Algorithm SHA256
```

## Offline tests · Локальные тесты

Use Python, Playwright and desktop Google Chrome. The commands below run in disposable browser profiles with simulated pages. They cover viewer counts, sorting, language selection, saved preferences, preview loading and performance with 500 cards. The benchmark reports main-thread time and order changes after the initial sort.

Для автоматических тестов этой версии использовались Python 3.13.7, Playwright 1.66.1 и настольный Chrome 159 под Windows. В отдельном окружении Python установи Playwright. Скрипты используют установленный Google Chrome, загружают расширение в одноразовый профиль через тестовый канал Playwright и закрывают браузер после проверки.

```sh
python -m pip install playwright==1.66.1
python -B tests/test_extension.py
python -B tests/test_images.py
python -B tests/benchmark.py
```

- **test_extension.py** проверяет счётчики и исключения, сортировку, смену статуса, SPA-переходы, выбор языка, сохранение настроек, возврат исходной разметки и фреймы.
- **test_images.py** проверяет приоритет превью, прокрутку в обе стороны и отсутствие повторных запросов на локальных данных.
- **benchmark.py** имитирует обновления чата и анимации на странице с 500 карточками и 60 каналами в боковой панели. Измеряется время работы главного потока и число изменений порядка после начальной сортировки.

### Live test · Проверка публичного сайта

```sh
python -B tests/live.py
```

Only this optional test opens public Twitch pages. It runs signed out. Pairs show matched and visible elements. Expect zero visible stream counts and visible category totals. Missing results are inconclusive. Mobile emulation only tests page layouts.

Эта дополнительная проверка открывает реальный Twitch без входа в аккаунт. Пары чисел в отчёте показывают, сколько элементов найдено и сколько видно. Для счётчиков каналов ожидается ноль видимых элементов. Для категорий и меток LIVE ожидается видимый текст. Отсутствие выборки означает, что состояние проверить не удалось.

Персональный Following, полная выдача поиска и динамическая дозагрузка дополнительно проверяются на локальных примерах. Эмуляция мобильной вёрстки в настольном Chrome не подтверждает поддержку расширений конкретным мобильным браузером.
