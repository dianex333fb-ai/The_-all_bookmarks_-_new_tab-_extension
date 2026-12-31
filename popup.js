const CHEVRON_SVG = `
<svg width="14" height="14" viewBox="0 0 24 24" fill="none"
     stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <polyline points="9 6 15 12 9 18"></polyline>
</svg>`;

const FOLDER_SVG = `
<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
  <path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/>
</svg>`;

const I18N = {
  ru: {
    search: 'Поиск закладок',
    foldersTitle: 'Показать/скрыть папки',
    settingsTitle: 'Настройки',
    theme: 'Тема',
    auto: 'Авто',
    light: 'Светлая',
    dark: 'Тёмная',
    language: 'Язык',
    delete: 'Удалить'
  },
  en: {
    search: 'Search bookmarks',
    foldersTitle: 'Show/hide folders',
    settingsTitle: 'Settings',
    theme: 'Theme',
    auto: 'Auto',
    light: 'Light',
    dark: 'Dark',
    language: 'Language',
    delete: 'Delete'
  }
};

let bookmarkTree = null;
let foldersVisible = false;
let query = '';
let popupSettings = { folders: false };
let iconTheme = 'auto';
let language = 'ru';
let dragState = null;
let contextMenuEl = null;
let contextTargetRow = null;
let openFolders = new Set();

function t(key) {
  return (I18N[language] && I18N[language][key]) || key;
}

function applyLanguage() {
  const search = document.getElementById('search');
  if (search) search.placeholder = t('search');

  const foldersBtn = document.getElementById('toggleFolders');
  if (foldersBtn) foldersBtn.title = t('foldersTitle');

  const settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) settingsBtn.title = t('settingsTitle');

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });

  updateContextMenuLabel();
}

function applyTheme() {
  const root = document.documentElement;
  if (iconTheme === 'light') root.setAttribute('data-theme', 'light');
  else if (iconTheme === 'dark') root.setAttribute('data-theme', 'dark');
  else root.removeAttribute('data-theme');
}

function makeFavicon(url) {
  const img = document.createElement('img');
  try {
    const u = new URL(url);
    img.src = `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=32`;
  } catch {}
  img.onerror = () => img.remove();
  return img;
}

function resolveIconMode() {
  if (iconTheme === 'light') return 'light';
  if (iconTheme === 'dark') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark';
}

function folderIconColor() {
  return 'var(--text)';
}

function createRow({ iconEl, label, hasChevron, node, parentId }) {
  const row = document.createElement('div');
  row.className = 'row';
  row.dataset.id = node.id;
  row.dataset.parentId = parentId || '';
  row.draggable = true;

  const chev = document.createElement('div');
  chev.className = 'chevron' + (hasChevron ? '' : ' empty');
  if (hasChevron) chev.innerHTML = CHEVRON_SVG;
  row.appendChild(chev);

  const icon = document.createElement('div');
  icon.className = 'icon';
  if (iconEl) icon.appendChild(iconEl);
  row.appendChild(icon);

  const text = document.createElement('div');
  text.className = 'label';
  text.textContent = label;
  row.appendChild(text);

  return row;
}

function renderFolder(node, parentId) {
  const folder = document.createElement('div');
  folder.className = 'folder' + (openFolders.has(node.id) ? ' open' : '');
  folder.dataset.id = node.id;

  const iconSpan = document.createElement('span');
  iconSpan.innerHTML = FOLDER_SVG;
  iconSpan.style.color = folderIconColor();

  const row = createRow({
    iconEl: iconSpan,
    label: node.title || '(без названия)',
    hasChevron: true,
    node,
    parentId
  });
  folder.appendChild(row);

  const children = document.createElement('div');
  children.className = 'children';
  children.dataset.parentId = node.id;

  (node.children || []).forEach(child => {
    children.appendChild(renderNode(child, node.id));
  });
  folder.appendChild(children);

  row.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = folder.classList.toggle('open');
    if (isOpen) openFolders.add(node.id);
    else openFolders.delete(node.id);
    saveOpenFolders();
  });

  return folder;
}

function renderBookmark(node, parentId) {
  const row = createRow({
    iconEl: makeFavicon(node.url),
    label: node.title || node.url,
    hasChevron: false,
    node,
    parentId
  });
  row.title = node.url;

  row.addEventListener('click', () => {
    chrome.tabs.create({ url: node.url });
    window.close();
  });

  return row;
}

function renderNode(node, parentId) {
  if (node.url) return renderBookmark(node, parentId);
  return renderFolder(node, parentId);
}

function collectAllBookmarks(node, out = []) {
  if (node.url) {
    out.push({ node, parentId: node.parentId });
    return out;
  }
  (node.children || []).forEach(ch => {
    if (ch.url) out.push({ node: ch, parentId: node.id });
    else collectAllBookmarks(ch, out);
  });
  return out;
}

function filterTree(node, q) {
  const lower = q.toLowerCase();
  if (node.url) {
    return (
      (node.title || '').toLowerCase().includes(lower) ||
      node.url.toLowerCase().includes(lower)
    );
  }
  const children = (node.children || []).filter(ch => filterTree(ch, q));
  const selfMatch = (node.title || '').toLowerCase().includes(lower);
  if (selfMatch || children.length > 0) return { ...node, children };
  return false;
}

function render() {
  const container = document.getElementById('tree');
  if (!container) return;
  container.innerHTML = '';
  container.classList.toggle('flat', !foldersVisible);
  if (!bookmarkTree) return;

  const q = query.trim().toLowerCase();

  if (!foldersVisible) {
    let all = collectAllBookmarks(bookmarkTree[0]);
    if (q) {
      all = all.filter(({ node }) =>
        (node.title || '').toLowerCase().includes(q) ||
        node.url.toLowerCase().includes(q)
      );
    }
    all.forEach(({ node, parentId }) => {
      container.appendChild(renderBookmark(node, parentId));
    });
    return;
  }

  const roots = bookmarkTree[0].children
    .map(root => {
      if (root.url) return filterTree(root, q) ? root : null;
      const children = (root.children || []).filter(ch => filterTree(ch, q));
      if (q && children.length === 0 && !(root.title || '').toLowerCase().includes(q)) {
        return null;
      }
      return { ...root, children };
    })
    .filter(Boolean);

  roots.forEach(root => container.appendChild(renderNode(root, '0')));
}

function clearDropMarkers() {
  document.querySelectorAll('.drop-before, .drop-after')
    .forEach(el => el.classList.remove('drop-before', 'drop-after'));
}

function isDescendant(folderNode, targetId) {
  if (!folderNode || !folderNode.children) return false;
  for (const ch of folderNode.children) {
    if (ch.id === targetId) return true;
    if (isDescendant(ch, targetId)) return true;
  }
  return false;
}

function findNodeById(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  if (node.children) {
    for (const ch of node.children) {
      const found = findNodeById(ch, id);
      if (found) return found;
    }
  }
  return null;
}

function setupDragAndDrop() {
  const menu = document.getElementById('tree');
  if (!menu) return;

  menu.addEventListener('dragstart', (e) => {
    if (query.trim()) {
      e.preventDefault();
      return;
    }
    const row = e.target.closest('.row');
    if (!row) return;
    dragState = { id: row.dataset.id, parentId: row.dataset.parentId || '' };
    row.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', row.dataset.id);
  });

  menu.addEventListener('dragend', () => {
    document.querySelectorAll('.dragging')
      .forEach(el => el.classList.remove('dragging'));
    clearDropMarkers();
    dragState = null;
  });

  menu.addEventListener('dragover', (e) => {
    if (query.trim()) return;
    const row = e.target.closest('.row');
    if (!row || !dragState) return;
    if (row.dataset.id === dragState.id) return;

    const draggedNode = findNodeById(bookmarkTree, dragState.id);
    const targetNode = findNodeById(bookmarkTree, row.dataset.id);

    if (draggedNode && !draggedNode.url && isDescendant(draggedNode, row.dataset.id)) {
      return;
    }

    if (draggedNode && !draggedNode.url && targetNode && targetNode.url) {
      return;
    }

    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    clearDropMarkers();
    const rect = row.getBoundingClientRect();
    const before = (e.clientY - rect.top) < rect.height / 2;
    row.classList.add(before ? 'drop-before' : 'drop-after');
  });

  menu.addEventListener('drop', async (e) => {
    if (query.trim()) return;
    const row = e.target.closest('.row');
    if (!row || !dragState) return;
    e.preventDefault();

    const targetId = row.dataset.id;
    if (!targetId || targetId === dragState.id) return;

    const before = row.classList.contains('drop-before');
    const sourceId = dragState.id;

    try {
      let parentId = row.dataset.parentId || '';
      if (!parentId) {
        const arr = await chrome.bookmarks.get(targetId);
        const t = arr && arr[0];
        if (!t || !t.parentId) return;
        parentId = t.parentId;
      }

      const container = document.getElementById('tree');
      const rows = container
        ? Array.from(container.querySelectorAll('.row'))
            .filter(r => (r.dataset.parentId || '') === parentId)
        : [];

      let index = rows.findIndex(r => r.dataset.id === targetId);
      if (index === -1) return;
      if (!before) index += 1;

      await chrome.bookmarks.move(sourceId, {
        parentId,
        index: Math.max(0, index)
      });

      await reloadTree();
    } catch (err) {
      console.error('move failed', err);
    } finally {
      clearDropMarkers();
      dragState = null;
    }
  });
}

/* ---------- Контекстное меню ---------- */

function setContextTarget(row) {
  clearContextTarget();
  contextTargetRow = row;
  if (row) row.classList.add('context-target');
}

function clearContextTarget() {
  if (contextTargetRow) {
    contextTargetRow.classList.remove('context-target');
    contextTargetRow = null;
  }
}

function ensureContextMenu() {
  if (contextMenuEl) return contextMenuEl;

  contextMenuEl = document.createElement('div');
  contextMenuEl.className = 'context-menu';
  contextMenuEl.hidden = true;

  const delBtn = document.createElement('div');
  delBtn.className = 'context-item danger';
  delBtn.dataset.action = 'delete';
  delBtn.textContent = t('delete');

  contextMenuEl.appendChild(delBtn);

  contextMenuEl.addEventListener('click', async (e) => {
    const item = e.target.closest('.context-item');
    if (!item) return;
    const action = item.dataset.action;
    const targetId = contextMenuEl.dataset.targetId;
    hideContextMenu();

    if (action === 'delete' && targetId) {
      await deleteBookmarkOrFolder(targetId);
    }
  });

  document.body.appendChild(contextMenuEl);
  return contextMenuEl;
}

function hideContextMenu() {
  if (contextMenuEl) contextMenuEl.hidden = true;
  document.body.classList.remove('context-open');
  clearContextTarget();
}

function updateContextMenuLabel() {
  if (!contextMenuEl) return;
  const item = contextMenuEl.querySelector('[data-action="delete"]');
  if (item) item.textContent = t('delete');
}

function positionContextMenuAtRow(row) {
  if (!contextMenuEl || contextMenuEl.hidden || !row) return;
  const menu = contextMenuEl;

  const rowRect = row.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // если строка ушла за пределы видимой области — закрываем меню
  if (rowRect.bottom < 0 || rowRect.top > vh) {
    hideContextMenu();
    return;
  }

  // Всегда стараемся открыть справа от строки;
  // если не помещается — прижимаем к правому краю окна (всё равно справа)
  let left = rowRect.right + 4;
  if (left + menuRect.width > vw - 4) {
    left = vw - menuRect.width - 4;
    if (left < 4) left = 4;
  }

  // По вертикали — на уровне строки; если не помещается снизу — поднимаем
  let top = rowRect.top;
  if (top + menuRect.height > vh - 4) {
    top = vh - menuRect.height - 4;
  }
  if (top < 4) top = 4;

  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
}

function showContextMenu(x, y, row) {
  const menu = ensureContextMenu();
  updateContextMenuLabel();

  menu.hidden = false;
  menu.dataset.targetId = row.dataset.id;
  document.body.classList.add('context-open');
  setContextTarget(row);

  positionContextMenuAtRow(row);
}

function onScrollWhileContextOpen() {
  if (!contextMenuEl || contextMenuEl.hidden) return;
  if (contextTargetRow) positionContextMenuAtRow(contextTargetRow);
}

async function deleteBookmarkOrFolder(id) {
  try {
    const arr = await chrome.bookmarks.get(id);
    const node = arr && arr[0];
    if (!node) return;

    if (!node.url && (id === '0' || id === '1' || id === '2')) return;

    if (node.url) {
      await chrome.bookmarks.remove(id);
    } else {
      await chrome.bookmarks.removeTree(id);
      openFolders.delete(id);
      saveOpenFolders();
    }
    await reloadTree();
  } catch (err) {
    console.error('delete failed', err);
  }
}

function setupContextMenu() {
  const menu = document.getElementById('tree');
  if (!menu) return;

  menu.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('.row');
    if (!row) return;
    e.preventDefault();
    e.stopPropagation();
    showContextMenu(e.clientX, e.clientY, row);
  });

  document.addEventListener('click', (e) => {
    if (!contextMenuEl || contextMenuEl.hidden) return;

    if (contextMenuEl.contains(e.target)) return;

    hideContextMenu();
    e.stopPropagation();
    e.preventDefault();
  }, true);

  document.addEventListener('contextmenu', (e) => {
    if (!contextMenuEl || contextMenuEl.hidden) return;
    if (!e.target.closest('.context-menu') && !e.target.closest('.row')) {
      hideContextMenu();
    }
  });

  window.addEventListener('blur', hideContextMenu);
  window.addEventListener('resize', hideContextMenu);

  window.addEventListener('scroll', onScrollWhileContextOpen, true);
  document.body.addEventListener('scroll', onScrollWhileContextOpen, true);
}

async function reloadTree() {
  try {
    bookmarkTree = await chrome.bookmarks.getTree();
  } catch {
    bookmarkTree = null;
  }
  render();
}

function applyPopupSettings() {
  const toggleFolders = document.getElementById('toggleFolders');
  if (toggleFolders) {
    foldersVisible = popupSettings.folders;
    toggleFolders.setAttribute('aria-pressed', String(foldersVisible));
  }
  render();
}

async function saveOpenFolders() {
  try {
    await chrome.storage.local.set({ openFolders: [...openFolders] });
  } catch {}
}

async function loadSettings() {
  try {
    const res = await chrome.storage.local.get(['settings', 'iconTheme', 'language', 'openFolders']);
    if (res.settings) popupSettings = { ...popupSettings, ...res.settings };
    if (res.iconTheme) iconTheme = res.iconTheme;
    if (res.language) language = res.language;
    if (Array.isArray(res.openFolders)) openFolders = new Set(res.openFolders);
  } catch {}
  applyTheme();
  applyLanguage();
  applyIconThemeUI();
  applyLanguageUI();
  applyPopupSettings();
}

async function savePopupSettings() {
  try {
    await chrome.storage.local.set({ settings: popupSettings });
  } catch {}
}

async function saveIconTheme(value) {
  iconTheme = value;
  try {
    await chrome.storage.local.set({ iconTheme: value });
  } catch {}
  applyTheme();
  render();
  sendIconTheme();
}

async function saveLanguage(value) {
  language = value;
  try {
    await chrome.storage.local.set({ language: value });
  } catch {}
  applyLanguage();
}

function applyIconThemeUI() {
  document.querySelectorAll('input[name="iconTheme"]').forEach(r => {
    r.checked = r.value === iconTheme;
  });
}

function applyLanguageUI() {
  document.querySelectorAll('input[name="language"]').forEach(r => {
    r.checked = r.value === language;
  });
}

function sendIconTheme() {
  const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  try {
    chrome.storage.local.set({ systemIsDark: isDark });
  } catch {}
  try {
    chrome.runtime.sendMessage(
      { type: 'iconTheme', value: iconTheme, isDark },
      () => { void chrome.runtime.lastError; }
    );
  } catch {}
}

/* ---------- Позиционирование меню настроек ---------- */

function positionSettingsMenu() {
  const settingsMenu = document.getElementById('settingsMenu');
  const settingsBtn = document.getElementById('settingsBtn');
  if (!settingsMenu || !settingsBtn || settingsMenu.hidden) return;

  const btnRect = settingsBtn.getBoundingClientRect();
  const vh = window.innerHeight;
  const gap = 8;

  settingsMenu.style.top = '';
  settingsMenu.style.bottom = '';
  settingsMenu.style.maxHeight = '';

  const h = settingsMenu.offsetHeight;

  if (btnRect.bottom + h + gap <= vh) {
    settingsMenu.style.top = (btnRect.bottom + gap) + 'px';
    settingsMenu.style.bottom = 'auto';
    settingsMenu.style.maxHeight = (vh - btnRect.bottom - gap - 4) + 'px';
  } else {
    const topPos = Math.max(4, btnRect.top - h - gap);
    settingsMenu.style.top = topPos + 'px';
    settingsMenu.style.bottom = 'auto';
    settingsMenu.style.maxHeight = (btnRect.top - gap - 4) + 'px';
  }
}

(async function init() {
  await reloadTree();
  setupDragAndDrop();
  setupContextMenu();

  const searchInput = document.getElementById('search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      query = e.target.value;
      render();
    });
  }

  const toggleBtn = document.getElementById('toggleFolders');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      foldersVisible = !foldersVisible;
      popupSettings.folders = foldersVisible;
      toggleBtn.setAttribute('aria-pressed', String(foldersVisible));
      savePopupSettings();
      render();
    });
  }

  const settingsBtn = document.getElementById('settingsBtn');
  const settingsMenu = document.getElementById('settingsMenu');

  if (settingsBtn && settingsMenu) {
    settingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !settingsMenu.hidden;
      settingsMenu.hidden = open;
      settingsBtn.setAttribute('aria-expanded', String(!open));

      if (!open) {
        positionSettingsMenu();
      }
    });

    document.addEventListener('click', (e) => {
      if (!settingsMenu.hidden && !settingsMenu.contains(e.target) && e.target !== settingsBtn) {
        settingsMenu.hidden = true;
        settingsBtn.setAttribute('aria-expanded', 'false');
      }
    });

    window.addEventListener('resize', positionSettingsMenu);
  }

  document.querySelectorAll('input[name="iconTheme"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) saveIconTheme(e.target.value);
    });
  });

  document.querySelectorAll('input[name="language"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) saveLanguage(e.target.value);
    });
  });

  await loadSettings();
  sendIconTheme();
})();