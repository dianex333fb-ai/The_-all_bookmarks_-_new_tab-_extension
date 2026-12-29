function parseRgb(color) {
  if (!color) return null;
  var m = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (m) return [+m[1], +m[2], +m[3]];
  if (color.charAt(0) === '#') {
    var h = color.match(/^#([0-9a-f]{6})$/i);
    if (h) {
      var n = parseInt(h[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  return null;
}

try {
  var root = document.documentElement;
  var enabled = localStorage.getItem('newtabBgEnabled') === '1';
  var bg = localStorage.getItem('newtabBgData');
  var avg = localStorage.getItem('newtabBgAvgColor');
  var isLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  var defaultColor = isLight ? '#f1f3f4' : '#2b2d31';

  if (enabled && bg) {
    root.style.backgroundColor = avg || defaultColor;

    var img = new Image();
    img.src = bg;

    if (img.decode) {
      img.decode().then(function () {
        root.style.backgroundImage = 'url("' + bg + '")';
        root.style.backgroundSize = 'cover';
        root.style.backgroundPosition = 'center';
        root.style.backgroundRepeat = 'no-repeat';
      }).catch(function () {});
    } else {
      root.style.backgroundImage = 'url("' + bg + '")';
      root.style.backgroundSize = 'cover';
      root.style.backgroundPosition = 'center';
      root.style.backgroundRepeat = 'no-repeat';
    }
  } else {
    root.style.backgroundColor = defaultColor;
  }
} catch (e) {}

/* Синхронно выставляем цвет текста до первой отрисовки */
try {
  var settingsRaw = localStorage.getItem('newtabSettings');
  var nt = settingsRaw ? JSON.parse(settingsRaw) : null;
  var bgEnabled = nt ? !!nt.bg : (localStorage.getItem('newtabBgEnabled') === '1');

  var lum = null;
  if (bgEnabled) {
    var avgColor = localStorage.getItem('newtabBgAvgColor');
    var rgb = parseRgb(avgColor);
    if (rgb) lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  if (lum === null) {
    var isLightSys = window.matchMedia('(prefers-color-scheme: light)').matches;
    var def = isLightSys ? [241, 243, 244] : [43, 45, 49];
    lum = 0.2126 * def[0] + 0.7152 * def[1] + 0.0722 * def[2];
  }

  var isLightBg = lum > 140;
  root.style.setProperty('--text-color', isLightBg ? '#202124' : '#ffffff');
  root.style.setProperty(
    '--text-shadow',
    isLightBg
      ? '0 2px 12px rgba(255, 255, 255, 0.35)'
      : '0 2px 12px rgba(0, 0, 0, 0.35)'
  );
  root.style.setProperty('--btn-bg', isLightBg ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.14)');
  root.style.setProperty('--btn-bg-hover', isLightBg ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.24)');
} catch (e) {}

/* Синхронно скрываем часы/дату до первой отрисовки (всегда) */
try {
  var style = document.createElement('style');
  style.id = 'early-hide-style';
  style.textContent = '#clock,#date{display:none!important}';
  document.head.appendChild(style);
} catch (e) {}