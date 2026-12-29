const ICONS_LIGHT = {
  16: 'icon-light16.png',
  32: 'icon-light32.png',
  48: 'icon-light48.png',
  128: 'icon-light128.png'
};

const ICONS_DARK = {
  16: 'icon-dark16.png',
  32: 'icon-dark32.png',
  48: 'icon-dark48.png',
  128: 'icon-dark128.png'
};

let iconTheme = 'auto';
let systemIsDark = true;

// light — светлая тема → тёмная иконка
// dark  — тёмная тема  → светлая иконка
function resolveIsDark() {
  if (iconTheme === 'light') return false;
  if (iconTheme === 'dark') return true;
  return systemIsDark;
}

async function applyIcon() {
  const isDark = resolveIsDark();
  try {
    await chrome.action.setIcon({ path: isDark ? ICONS_LIGHT : ICONS_DARK });
  } catch {}
}

async function loadState() {
  try {
    const res = await chrome.storage.local.get(['iconTheme', 'systemIsDark']);
    if (res.iconTheme) iconTheme = res.iconTheme;
    if (typeof res.systemIsDark === 'boolean') systemIsDark = res.systemIsDark;
  } catch {}
  applyIcon();
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg) return;
  if (msg.type === 'iconTheme') {
    if (msg.value) iconTheme = msg.value;
    if (typeof msg.isDark === 'boolean') {
      systemIsDark = msg.isDark;
      try {
        chrome.storage.local.set({ systemIsDark: msg.isDark });
      } catch {}
    }
    applyIcon();
  }
});

chrome.runtime.onInstalled.addListener(() => {
  loadState();
});

chrome.runtime.onStartup.addListener(() => {
  loadState();
});

// При загрузке service worker (в т.ч. при старте браузера)
loadState();