const I18N = {
  ru: {
    title: 'Новая вкладка',
    clock: 'Время',
    date: 'Дата',
    bg: 'Свой фон',
    chooseFile: 'Выбрать файл',
    resetBg: 'Сбросить фон',
    days: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
    months: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
  },
  en: {
    title: 'New tab',
    clock: 'Time',
    date: 'Date',
    bg: 'Custom background',
    chooseFile: 'Choose file',
    resetBg: 'Reset background',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  }
};

let language = 'ru';
let iconTheme = 'auto';
let ntSettings = { clock: true, date: true, bg: false };

const BG_KEY = 'newtabBg';
const DEFAULT_BG = '#2b2d31';

function t(key) {
  return (I18N[language] && I18N[language][key]) || key;
}

function applyLanguage() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
}

function getDefaultBg() {
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue('--bg-default')
    .trim();
  return v || DEFAULT_BG;
}

/* ---------- Часы и дата ---------- */

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const clockEl = document.getElementById('clock');
  const dateEl = document.getElementById('date');
  if (clockEl) clockEl.innerHTML = `${hh}<span class="colon">:</span>${mm}`;

  const days = t('days');
  const months = t('months');
  const day = days[now.getDay()];
  const dateNum = now.getDate();
  const month = months[now.getMonth()];
  if (dateEl) dateEl.textContent = `${day}, ${dateNum} ${month}`;
}

setInterval(updateClock, 1000);
updateClock();

/* ---------- Фон на html ---------- */

function setDefaultBackground() {
  const root = document.documentElement;
  root.style.backgroundImage = '';
  root.style.backgroundSize = '';
  root.style.backgroundPosition = '';
  root.style.backgroundRepeat = '';
  root.style.backgroundColor = getDefaultBg();
}

async function applyBackground() {
  const root = document.documentElement;

  if (!ntSettings.bg) {
    setDefaultBackground();
    await updateTextColor();
    return;
  }

  try {
    const res = await chrome.storage.local.get(BG_KEY);
    const bg = res[BG_KEY];
    if (bg && bg.dataUrl) {
      const avg = localStorage.getItem('newtabBgAvgColor') || getDefaultBg();
      root.style.backgroundColor = avg;
      root.style.backgroundImage = `url("${bg.dataUrl}")`;
      root.style.backgroundSize = 'cover';
      root.style.backgroundPosition = 'center';
      root.style.backgroundRepeat = 'no-repeat';
    } else {
      setDefaultBackground();
    }
  } catch {
    setDefaultBackground();
  }

  await updateTextColor();
}

/* ---------- Автоконтраст ---------- */

function rgbLuminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getImageLuminance(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 32;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;

      let sum = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        sum += rgbLuminance(data[i], data[i + 1], data[i + 2]);
        count++;
      }
      resolve(count > 0 ? sum / count : 0);
    };
    img.onerror = () => resolve(0);
    img.src = dataUrl;
  });
}

function getImageAverageColor(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 32;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;

      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
      if (!count) return resolve('#2b2d31');
      r = Math.round(r / count);
      g = Math.round(g / count);
      b = Math.round(b / count);
      resolve(`rgb(${r}, ${g}, ${b})`);
    };
    img.onerror = () => resolve('#2b2d31');
    img.src = dataUrl;
  });
}

function parseColor(color) {
  if (!color) return null;
  if (color.startsWith('#')) {
    const m = color.match(/^#([0-9a-f]{6})$/i);
    if (m) {
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  const m = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (m) return [+m[1], +m[2], +m[3]];
  return null;
}

async function updateTextColor() {
  const root = document.documentElement;
  let luminance = 0;

  if (ntSettings.bg) {
    try {
      const res = await chrome.storage.local.get(BG_KEY);
      const bg = res[BG_KEY];
      if (bg && bg.dataUrl) {
        luminance = await getImageLuminance(bg.dataUrl);
      } else {
        const rgb = parseColor(getDefaultBg());
        luminance = rgb ? rgbLuminance(rgb[0], rgb[1], rgb[2]) : 0;
      }
    } catch {
      const rgb = parseColor(getDefaultBg());
      luminance = rgb ? rgbLuminance(rgb[0], rgb[1], rgb[2]) : 0;
    }
  } else {
    const rgb = parseColor(getDefaultBg());
    luminance = rgb ? rgbLuminance(rgb[0], rgb[1], rgb[2]) : 0;
  }

  const isLightBg = luminance > 140;
  root.style.setProperty('--text-color', isLightBg ? '#202124' : '#ffffff');
  root.style.setProperty(
    '--text-shadow',
    isLightBg
      ? '0 2px 12px rgba(255, 255, 255, 0.35)'
      : '0 2px 12px rgba(0, 0, 0, 0.35)'
  );
  root.style.setProperty('--btn-bg', isLightBg ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.14)');
  root.style.setProperty('--btn-bg-hover', isLightBg ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.24)');
}

/* ---------- Favicon ---------- */

function applyFavicon() {
  const link = document.getElementById('favicon');
  if (!link) return;

  const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  try {
    chrome.storage.local.set({ systemIsDark: isDark });
  } catch {}

  const resolveMode = () => {
    if (iconTheme === 'light') return 'dark';
    if (iconTheme === 'dark') return 'light';
    return isDark ? 'light' : 'dark';
  };

  const mode = resolveMode();
  link.href = mode === 'light' ? 'chrome-icon-light.png' : 'chrome-icon-dark.png';
}

/* ---------- Настройки ---------- */

function applySettings() {
  const earlyHide = document.getElementById('early-hide-style');
  if (earlyHide) earlyHide.remove();

  const clockEl = document.getElementById('clock');
  const dateEl = document.getElementById('date');
  const optClock = document.getElementById('optClock');
  const optDate = document.getElementById('optDate');

  if (clockEl) clockEl.classList.toggle('hidden', !ntSettings.clock);
  if (dateEl) dateEl.classList.toggle('hidden', !ntSettings.date);
  if (optClock) optClock.checked = ntSettings.clock;
  if (optDate) optDate.checked = ntSettings.date;

  applyBackground();
}

async function saveSettings() {
  try {
    await chrome.storage.local.set({ newtabSettings: ntSettings });
  } catch {}
  try {
    localStorage.setItem('newtabSettings', JSON.stringify(ntSettings));
  } catch {}
}

async function loadSettings() {
  try {
    const res = await chrome.storage.local.get(['newtabSettings', 'language', 'iconTheme']);
    if (res.newtabSettings) ntSettings = { ...ntSettings, ...res.newtabSettings };
    if (res.language) language = res.language;
    if (res.iconTheme) iconTheme = res.iconTheme;
  } catch {}

  try {
    localStorage.setItem('newtabSettings', JSON.stringify(ntSettings));
  } catch {}

  try {
    const res = await chrome.storage.local.get(BG_KEY);
    const bg = res[BG_KEY];
    if (bg && bg.dataUrl) {
      localStorage.setItem('newtabBgData', bg.dataUrl);
      if (!localStorage.getItem('newtabBgAvgColor')) {
        try {
          const avg = await getImageAverageColor(bg.dataUrl);
          localStorage.setItem('newtabBgAvgColor', avg);
        } catch {}
      }
    } else {
      localStorage.removeItem('newtabBgData');
      localStorage.removeItem('newtabBgAvgColor');
    }
    localStorage.setItem('newtabBgEnabled', ntSettings.bg ? '1' : '0');
  } catch {}

  applyLanguage();
  applyFavicon();
  applySettings();
  updateClock();
}

const mq = window.matchMedia('(prefers-color-scheme: dark)');
if (mq.addEventListener) {
  mq.addEventListener('change', () => {
    setDefaultBackground();
    updateTextColor();
    if (iconTheme === 'auto') applyFavicon();
  });
}

const settingsBtn = document.getElementById('settingsBtn');
const settingsPanel = document.getElementById('settingsPanel');

if (settingsBtn && settingsPanel) {
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    settingsPanel.hidden = !settingsPanel.hidden;
  });

  document.addEventListener('click', (e) => {
    if (!settingsPanel.hidden && !settingsPanel.contains(e.target) && e.target !== settingsBtn) {
      settingsPanel.hidden = true;
    }
  });
}

const optClock = document.getElementById('optClock');
if (optClock) {
  optClock.addEventListener('change', (e) => {
    ntSettings.clock = e.target.checked;
    saveSettings();
    applySettings();
  });
}

const optDate = document.getElementById('optDate');
if (optDate) {
  optDate.addEventListener('change', (e) => {
    ntSettings.date = e.target.checked;
    saveSettings();
    applySettings();
  });
}

const bgFile = document.getElementById('bgFile');
if (bgFile) {
  bgFile.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await chrome.storage.local.set({ [BG_KEY]: { dataUrl: reader.result } });
        localStorage.setItem('newtabBgData', reader.result);
        localStorage.setItem('newtabBgEnabled', '1');

        const avg = await getImageAverageColor(reader.result);
        localStorage.setItem('newtabBgAvgColor', avg);
      } catch {}
      ntSettings.bg = true;
      await saveSettings();
      await applyBackground();
    };
    reader.readAsDataURL(file);
  });
}

const resetBg = document.getElementById('resetBg');
if (resetBg) {
  resetBg.addEventListener('click', async () => {
    try {
      await chrome.storage.local.remove(BG_KEY);
      localStorage.removeItem('newtabBgData');
      localStorage.removeItem('newtabBgAvgColor');
      localStorage.setItem('newtabBgEnabled', '0');
    } catch {}
    ntSettings.bg = false;
    await saveSettings();
    setDefaultBackground();
    await updateTextColor();
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;

  if (changes.language) {
    language = changes.language.newValue || 'ru';
    applyLanguage();
    updateClock();
  }

  if (changes.iconTheme) {
    iconTheme = changes.iconTheme.newValue || 'auto';
    applyFavicon();
  }
});

loadSettings();