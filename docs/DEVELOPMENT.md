# Сборка и тесты

Расширение написано на JavaScript, CSS и HTML. Исходники в [extension](../extension) можно загрузить в Chrome сразу. Расширение не требует Node.js, Python или установки npm-пакетов.

## Собрать ZIP

Из корня проекта запусти команду в Python 3.11 или новее.

```sh
python -B package.py
```

Скрипт собирает `twitch-reborn.zip` из файлов расширения и сверяет каждый файл с оригиналом. В архиве `manifest.json` лежит в корне. Документация, тесты и файлы профиля браузера в него не входят.

Для проверки SHA-256 скачанного архива сравни результат с контрольной суммой в описании соответствующего релиза.

```powershell
Get-FileHash -LiteralPath .\twitch-reborn.zip -Algorithm SHA256
```

## Запустить тесты

Для автоматических тестов этой версии использовались Python 3.13.7, Playwright 1.66.1 и настольный Chrome 159 под Windows. В отдельном окружении Python установи Playwright. Скрипты используют установленный Google Chrome, загружают расширение в одноразовый профиль через тестовый канал Playwright и закрывают браузер после проверки.

```sh
python -m pip install playwright==1.66.1
python -B tests/test_extension.py
python -B tests/test_images.py
python -B tests/benchmark.py
```

- **test_extension.py** проверяет счётчики и исключения, сортировку, смену статуса, SPA-переходы, сохранение настроек, возврат исходной разметки и фреймы.
- **test_images.py** проверяет приоритет превью, прокрутку в обе стороны и отсутствие повторных запросов на локальных данных.
- **benchmark.py** имитирует обновления чата и анимации на странице с 500 карточками и 60 каналами в боковой панели. Измеряется время работы главного потока и число изменений порядка после начальной сортировки.

### Проверка публичного сайта

```sh
python -B tests/live.py
```

Эта дополнительная проверка открывает реальный Twitch без входа в аккаунт. Пары чисел в отчёте показывают, сколько элементов найдено и сколько видно. Для счётчиков каналов ожидается ноль видимых элементов. Для категорий и меток LIVE ожидается видимый текст. Отсутствие выборки означает, что состояние проверить не удалось.

Публичные страницы меняются. Персональный Following, полная выдача поиска и динамическая дозагрузка дополнительно проверяются на локальных примерах. Эмуляция мобильной вёрстки в настольном Chrome не подтверждает поддержку расширений конкретным мобильным браузером.

## English

Load [extension](../extension) as an unpacked Chrome extension, or run `python -B package.py` from the repository root to build and verify the release ZIP. The build uses only Python’s standard library.

The test commands above require Playwright and Google Chrome. The first three tests use fixtures in a temporary browser profile. Only `tests/live.py` opens real, signed-out Twitch pages. An empty result is inconclusive. The mobile fixture checks web layouts. Support for extensions depends on the mobile browser.
