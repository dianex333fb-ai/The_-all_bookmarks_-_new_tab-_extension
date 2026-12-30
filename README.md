# Все закладки / All Bookmarks

Расширение для Chrome, которое объединяет **всплывающее окно со всеми закладками** и **собственную новую вкладку** с часами, датой и пользовательским фоном.

A Chrome extension that combines **a popup with all bookmarks** and **a custom new tab page** with clock, date and a custom background.

---

## Возможности / Features

### Popup
- Дерево закладок с папками и вложенностью / Bookmark tree with folders and nesting
- Поиск по названию и URL / Search by title and URL
- Плоский список или дерево папок (переключатель) / Flat list or folder tree (toggle)
- Открытие закладки в новой вкладке / Open bookmark in a new tab
- **Удаление закладок и папок по правому клику** / **Delete bookmarks and folders via right-click**
- **Перетаскивание (drag & drop)** закладок и папок, в том числе между папками / **Drag & drop** for bookmarks and folders, including between folders
- Запоминание открытых папок / Remember open folders
- Темы: авто / светлая / тёмная / Themes: auto / light / dark
- Язык: русский / английский / Language: Russian / English

### Новая вкладка / New tab
- Часы и дата (можно отключить) / Clock and date (can be disabled)
- Свой фон: выбор изображения, сброс / Custom background: choose image, reset
- Автоматический контраст текста по яркости фона / Automatic text contrast based on background brightness
- Цвет шестерёнки и текст адаптируются к фону / Settings button and text adapt to background
- Favicon новой вкладки следует теме расширения / New tab favicon follows extension theme

---

## Установка / Installation

Расширение не опубликовано в Chrome Web Store, поэтому устанавливается вручную в режиме разработчика.

The extension is not published in the Chrome Web Store, so it is installed manually in developer mode.

### Шаг 1. Скачайте ZIP / Step 1. Download the ZIP
1. Откройте страницу релизов:  
   https://github.com/dianex333fb-ai/The_all_bookmarks_-_new_tab_-_extension/releases/latest
2. В разделе **Assets** скачайте ZIP-архив (например, `all-bookmarks-extension-v3.2.zip`).
3. Распакуйте архив в любую постоянную папку.  
   Важно: внутри распакованной папки должен лежать `manifest.json` (без вложенной папки).

### Шаг 2. Загрузите расширение в Chrome / Step 2. Load the extension in Chrome
1. Откройте `chrome://extensions`.
2. Включите **Режим разработчика** (Developer mode) в правом верхнем углу.
3. Нажмите **Загрузить распакованное расширение** (Load unpacked).
4. Выберите папку, в которой лежит `manifest.json`.
5. Готово: иконка расширения появится на панели, а новая вкладка откроется с часами и датой.

> После обновления файлов расширения нажмите кнопку **Обновить** (Reload) на странице `chrome://extensions`.

---

## Использование / Usage

### Popup
- Нажмите на иконку расширения — откроется список закладок.
- **Поиск** — введите часть названия или URL.
- **Папки** — кнопка с иконкой папки переключает между деревом и плоским списком.
- **Настройки** — кнопка с шестерёнкой: тема (авто/светлая/тёмная) и язык.
- **Правый клик по закладке или папке** → **Удалить**.
- **Перетаскивание** — зажмите строку и перетащите в нужное место. Синяя полоска показывает, куда встанет элемент. При активном поиске перетаскивание отключено.
- Открытые папки запоминаются между открытиями popup.

### Новая вкладка
- **Часы и дата** — отображаются по центру.
- **Шестерёнка** в правом нижнем углу открывает настройки:
  - Время / Дата — включить или отключить.
  - Выбрать файл — установить свой фон.
  - Сбросить фон — вернуть стандартный фон.
- Текст и кнопка настроек автоматически подстраивают цвет под яркость фона.

---

## Структура проекта / Project structure

```
.
├── manifest.json          # Манифест расширения (MV3) / Extension manifest (MV3)
├── background.js          # Service worker: иконка по теме / Theme-based icon
├── popup.html             # Разметка popup / Popup markup
├── popup.css              # Стили popup / Popup styles
├── popup.js               # Логика popup / Popup logic
├── newtab.html            # Разметка новой вкладки / New tab markup
├── newtab.css             # Стили новой вкладки / New tab styles
├── newtab.js              # Логика новой вкладки / New tab logic
├── early-bg.js            # Ранняя установка фона и контраста / Early background & contrast
├── icon-light*.png        # Иконки для светлой темы / Light theme icons
├── icon-dark*.png         # Иконки для тёмной темы / Dark theme icons
├── chrome-icon-light.png  # Favicon новой вкладки (светлая) / New tab favicon (light)
└── chrome-icon-dark.png   # Favicon новой вкладки (тёмная) / New tab favicon (dark)
```

## Разрешения / Permissions

- `bookmarks` — чтение, перемещение и удаление закладок.
- `storage` — хранение настроек (тема, язык, фон, настройки новой вкладки).

Никакие данные не отправляются на серверы. Всё хранится локально.

No data is sent to any servers. Everything is stored locally.

---

## Совместимость / Compatibility

- Google Chrome (Manifest V3)
- Другие Chromium-браузеры с поддержкой MV3 (Edge, Brave, Opera и т.п.) — как правило, работают.
