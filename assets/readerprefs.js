/* 读者设置共用件 readerprefs.js（用户令 2026-12-19：所有网站都要让读者自己配）
   一个文件、零依赖、自带样式。提供：
   ① 设置面板（右上角 ⚙）：字号、背景（跟随系统/浅/米黄/深）、行距、语言（站点给回调才显示）、
      我的级别＋「同时显示其他级别」（页面注册级别组才显示）、快捷键与帮助、恢复默认；
   ② 快捷键：? 打开帮助，Esc 关闭；页面用 RP.keys([...]) 登记自己的快捷键，帮助里自动列出；
   ③ 首页可关闭的重点提示：RP.tip({id, en, zh})，关掉后不再出现（设置里可重新打开）；
   ④ 级别：RP.levels(scope, {label, options:[{v,en,zh}], def:'v'}) 返回当前要显示的级别数组；
      改动时在 document 上派发 'rp:change' 事件，页面重画即可。
   存储：localStorage[cfg.key]，只在本浏览器，不上传。
   用法：RP.init({key:'site-prefs', t:function(en,zh){...}, lang:{opts:[{v,en,zh}], get:fn, set:fn}})
   现行权威 fcgbbs/design/reader-settings-levels-2026-12-19.md；正本在 fcgbbs/kit/learnrec/，SITE_KIT 与各站 assets 为副本。 */
(function () {
  'use strict';
  var cfg = { key: 'rp-prefs', t: null, lang: null }, P = {}, scopes = {}, keyList = [], tipCfg = null, base = 16, inited = false;
  var SIZES = [0.85, 0.93, 1, 1.1, 1.22, 1.36, 1.5];
  var THEMES = [['', 'Follow system', '跟随系统'], ['light', 'Light', '浅色'], ['sepia', 'Paper', '米黄'], ['dark', 'Dark', '深色']];
  var LHS = [['', 'Normal', '标准'], ['1.85', 'Relaxed', '宽松'], ['2.1', 'Extra', '更宽']];

  function load() { try { P = JSON.parse(localStorage.getItem(cfg.key)) || {}; } catch (e) { P = {}; } P.lv = P.lv || {}; P.tips = P.tips || {}; }
  function save() { try { localStorage.setItem(cfg.key, JSON.stringify(P)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function T(en, zh) {
    if (cfg.t) return cfg.t(en, zh);
    return /^zh/i.test(document.documentElement.lang || '') ? zh : en;
  }
  function fire(what) { try { document.dispatchEvent(new CustomEvent('rp:change', { detail: { what: what } })); } catch (e) {} }

  /* ---------- 应用阅读属性 ---------- */
  function apply() {
    var b = document.body; if (!b) return;
    var s = SIZES[P.size == null ? 2 : P.size] || 1;
    b.style.fontSize = s === 1 ? '' : (base * s).toFixed(1) + 'px';
    if (P.theme) b.dataset.theme = P.theme; else if (b.dataset.theme && b.dataset.rpTheme) delete b.dataset.theme;
    b.dataset.rpTheme = P.theme || '';
    b.style.lineHeight = P.lh || '';
  }

  /* ---------- 级别 ---------- */
  function levels(scope, c) {
    if (c) scopes[scope] = c;
    c = scopes[scope]; if (!c) return [];
    var x = P.lv[scope] || {}, my = x.my || c.def || c.options[0].v, also = x.also || [];
    return c.options.map(function (o) { return o.v; }).filter(function (v) { return v === my || also.indexOf(v) >= 0; });
  }
  function myLevel(scope) { var c = scopes[scope]; return c ? ((P.lv[scope] || {}).my || c.def || c.options[0].v) : null; }
  function setMy(scope, v) { var x = P.lv[scope] || (P.lv[scope] = {}); x.my = v; x.also = (x.also || []).filter(function (a) { return a !== v; }); save(); fire('levels'); paintPanel(); }
  function toggleAlso(scope, v) {
    if (v === myLevel(scope)) return;
    var x = P.lv[scope] || (P.lv[scope] = {}), a = x.also || (x.also = []), i = a.indexOf(v);
    if (i >= 0) a.splice(i, 1); else a.push(v);
    save(); fire('levels'); paintPanel();
  }
  /* 页面内的级别切换条：当前显示哪些级别一目了然、一点就加减（不必进设置） */
  function levelBar(scope) {
    var c = scopes[scope]; if (!c) return '';
    var shown = levels(scope), my = myLevel(scope);
    return '<span class="rp-lvbar" role="group" aria-label="Levels shown"><span class="rp-mut">' + T('Showing', '显示') + '</span> '
      + c.options.map(function (o) {
        var on = shown.indexOf(o.v) >= 0;
        return '<button type="button" class="rp-lvb' + (on ? ' on' : '') + (o.v === my ? ' my' : '') + '" data-rp-lv="' + esc(scope) + '|' + esc(o.v) + '" aria-pressed="' + on + '"'
          + ' title="' + (o.v === my ? 'Your level' : on ? 'Hide this level' : 'Also show this level') + '">' + (o.v === my ? '★ ' : on ? '✓ ' : '+ ') + esc(o.en) + '</button>';
      }).join('') + ' <button type="button" class="rp-lvset" data-rp-open="levels">' + T('My level…', '我的级别…') + '</button></span>';
  }

  /* ---------- 面板 ---------- */
  var panel = null, gear = null;
  function ensureUI() {
    if (gear) return;
    var st = document.createElement('style');
    st.textContent = '.rp-gear{font:inherit;font-size:1.05em;line-height:1;padding:.35em .5em;min-width:44px!important;min-height:44px!important;box-sizing:border-box;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--card,#fff);color:var(--fg,#222);cursor:pointer;margin-left:.4em}'
      + '.langs>.rp-gear{margin-left:0}'
      + '.rp-gear.rp-float{position:fixed;top:10px;right:10px;z-index:60}'
      + '.rp-pan{position:fixed;inset:0;z-index:80;display:flex;justify-content:flex-end;background:rgba(0,0,0,.35)}.rp-pan[hidden]{display:none}'
      + '.rp-box{width:min(420px,100%);height:100%;overflow:auto;background:var(--card,#fff);color:var(--fg,#222);padding:16px 18px 40px;box-shadow:-4px 0 20px rgba(0,0,0,.2);font-size:16px;line-height:1.55}'
      + '.rp-box h2{font-size:1.15em;margin:.2em 0 .6em;display:flex;justify-content:space-between;align-items:center}.rp-box h3{font-size:1em;margin:1.2em 0 .4em}'
      + '.rp-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}'
      + '.rp-box button,.rp-lvbar button,.rp-tip button{font:inherit;font-size:.92em;padding:.3em .7em;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--bg,#fafafa);color:var(--fg,#222);cursor:pointer}'
      + '.rp-box button.on,.rp-lvbar button.on{background:var(--acc,#0f6b62);color:var(--on-acc,#fff);border-color:var(--acc,#0f6b62)}'
      + '.rp-lvbar button.my{font-weight:700}.rp-mut{color:var(--mut,#666);font-size:.92em}'
      + '.rp-lvbar{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center}.rp-lvbar button{font-size:.85em;padding:.2em .6em;min-height:44px}.rp-tip button{min-width:44px;min-height:44px}'
      + '.rp-keys{width:100%;border-collapse:collapse}.rp-keys td{padding:.25em .3em;border-bottom:1px solid var(--line,#eee);vertical-align:top}.rp-keys kbd{font:inherit;font-size:.85em;padding:.05em .45em;border:1px solid var(--line,#ccc);border-bottom-width:2px;border-radius:5px;background:var(--bg,#f6f6f6);white-space:nowrap}'
      + '.rp-tip{display:flex;gap:8px;align-items:center;margin:8px 0;padding:4px 4px 4px 10px;font-size:.9em;border:1px solid var(--line,#ddd);border-left:4px solid var(--acc,#0f6b62);border-radius:10px;background:var(--card,#fff);color:var(--fg,#222)}.rp-tip>div{flex:1}.rp-tip p{margin:0}'
      + '.rp-x{border:none!important;background:none!important;font-size:1.3em!important;line-height:1;padding:0 .2em!important;cursor:pointer;color:var(--mut,#666)!important}'
      + '@media (hover:none){.rp-kbd{display:none}}'
      + '@media print{.rp-gear,.rp-pan,.rp-tip{display:none!important}}';
    document.head.appendChild(st);
    gear = document.createElement('button');
    gear.type = 'button'; gear.className = 'rp-gear'; gear.setAttribute('aria-label', 'Reading settings and help (?)'); gear.title = 'Settings & help  ( ? )';
    gear.textContent = '⚙';
    var host = document.querySelector('[data-rp-gear]') || document.querySelector('header .langs') || document.querySelector('header');
    if (host) host.appendChild(gear); else { gear.classList.add('rp-float'); document.body.appendChild(gear); }
    gear.onclick = function () { open(); };
    panel = document.createElement('div'); panel.className = 'rp-pan'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Reading settings and help');
    document.body.appendChild(panel);
    panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
  }
  function chips(list, cur, attr) {
    return list.map(function (o) { return '<button type="button" ' + attr + '="' + esc(o[0]) + '" class="' + (String(cur) === String(o[0]) ? 'on' : '') + '">' + T(o[1], o[2]) + '</button>'; }).join('');
  }
  function paintPanel() {
    if (!panel || panel.hidden) return;
    var h = '<div class="rp-box"><h2><span>⚙ ' + T('Reading settings', '阅读设置') + '</span><button type="button" class="rp-x" data-rp-close aria-label="Close">×</button></h2>';
    var si = P.size == null ? 2 : P.size;
    h += '<h3>' + T('Text size', '字号') + '</h3><div class="rp-row"><button type="button" data-rp-size="-1" aria-label="Smaller">A−</button><span>' + Math.round(SIZES[si] * 100) + '%</span><button type="button" data-rp-size="1" aria-label="Larger">A+</button></div>';
    h += '<h3>' + T('Background', '背景') + '</h3><div class="rp-row">' + chips(THEMES, P.theme || '', 'data-rp-theme') + '</div>';
    h += '<h3>' + T('Line spacing', '行距') + '</h3><div class="rp-row">' + chips(LHS, P.lh || '', 'data-rp-lh') + '</div>';
    if (cfg.lang) h += '<h3>' + T('Language', '语言') + '</h3><div class="rp-row">' + chips(cfg.lang.opts.map(function (o) { return [o.v, o.en, o.zh]; }), cfg.lang.get(), 'data-rp-lang') + '</div>';
    Object.keys(scopes).forEach(function (sc) {
      var c = scopes[sc], my = myLevel(sc), shown = levels(sc);
      h += '<h3 id="rp-levels">' + T(c.label[0], c.label[1]) + '</h3><p class="rp-mut">' + T('Your level: the page shows this one by default.', '我的级别：页面默认只显示这一级。') + '</p><div class="rp-row">'
        + c.options.map(function (o) { return '<button type="button" data-rp-my="' + esc(sc) + '|' + esc(o.v) + '" class="' + (o.v === my ? 'on' : '') + '">' + esc(o.en) + '</button>'; }).join('') + '</div>'
        + '<p class="rp-mut">' + T('Also show (optional):', '同时显示（可选）：') + '</p><div class="rp-row">'
        + c.options.filter(function (o) { return o.v !== my; }).map(function (o) { return '<button type="button" data-rp-also="' + esc(sc) + '|' + esc(o.v) + '" class="' + (shown.indexOf(o.v) >= 0 ? 'on' : '') + '" aria-pressed="' + (shown.indexOf(o.v) >= 0) + '">' + (shown.indexOf(o.v) >= 0 ? '✓ ' : '+ ') + esc(o.en) + '</button>'; }).join('') + '</div>';
    });
    h += '<h3 id="rp-help">⌨ ' + T('Keyboard shortcuts', '快捷键') + '</h3><table class="rp-keys">'
      + keyList.concat([['?', 'Open this help', '打开这个帮助'], ['Esc', 'Close', '关闭']]).map(function (k) { return '<tr><td>' + k[0].split(' / ').map(function (x) { return '<kbd>' + esc(x) + '</kbd>'; }).join(' ') + '</td><td>' + T(k[1], k[2]) + '</td></tr>'; }).join('') + '</table>';
    h += '<h3>' + T('Help', '帮助') + '</h3><ul class="rp-mut">'
      + '<li>' + T('Settings and progress stay in this browser only; nothing is uploaded.', '设置与进度只存在这个浏览器里，不上传。') + '</li>'
      + '<li>' + T('On a phone: swipe left or right on a card to move between items.', '手机上：在卡片上左右滑动翻页。') + '</li>'
      + (cfg.help || []).map(function (x) { return '<li>' + T(x[0], x[1]) + '</li>'; }).join('')
      + '</ul><div class="rp-row">' + (tipCfg ? '<button type="button" data-rp-tipback>' + T('Show the tips again', '重新显示提示') + '</button>' : '')
      + '<button type="button" data-rp-reset>' + T('Reset settings', '恢复默认设置') + '</button></div></div>';
    panel.innerHTML = h;
  }
  var lastFocus = null;
  function open(sec) {
    ensureUI(); lastFocus = document.activeElement; panel.hidden = false; paintPanel();
    var t = sec && panel.querySelector('#rp-' + sec);
    if (t) t.scrollIntoView({ block: 'start' });
    var c = panel.querySelector('[data-rp-close]'); if (c) c.focus();
  }
  function close() { if (!panel || panel.hidden) return; panel.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-rp-size],[data-rp-theme],[data-rp-lh],[data-rp-lang],[data-rp-my],[data-rp-also],[data-rp-lv],[data-rp-open],[data-rp-close],[data-rp-reset],[data-rp-tipback],[data-rp-tipx]');
    if (!el) return;
    var d = el.dataset, sp;
    if (d.rpClose != null) return close();
    if (d.rpOpen != null) { e.preventDefault(); return open(d.rpOpen); }
    if (d.rpSize) { P.size = Math.max(0, Math.min(SIZES.length - 1, (P.size == null ? 2 : P.size) + (+d.rpSize))); save(); apply(); fire('size'); }
    else if (d.rpTheme != null) { P.theme = d.rpTheme; save(); apply(); fire('theme'); }
    else if (d.rpLh != null) { P.lh = d.rpLh; save(); apply(); fire('lh'); }
    else if (d.rpLang != null && cfg.lang) { cfg.lang.set(d.rpLang); fire('lang'); }
    else if (d.rpMy) { sp = d.rpMy.split('|'); return setMy(sp[0], sp[1]); }
    else if (d.rpAlso) { sp = d.rpAlso.split('|'); return toggleAlso(sp[0], sp[1]); }
    else if (d.rpLv) { e.preventDefault(); sp = d.rpLv.split('|'); return toggleAlso(sp[0], sp[1]); }
    else if (d.rpReset != null) { P = { lv: {}, tips: P.tips }; save(); apply(); fire('reset'); }
    else if (d.rpTipback != null) { P.tips = {}; save(); showTip(); close(); return; }
    else if (d.rpTipx != null) { P.tips[d.rpTipx] = 1; save(); var b = document.getElementById('rp-tip'); if (b) b.remove(); return; }
    paintPanel();
  });

  document.addEventListener('keydown', function (e) {
    var tg = (e.target || {}).tagName || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tg) || (e.target && e.target.isContentEditable) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '?') { e.preventDefault(); if (panel && !panel.hidden) close(); else open('help'); }
    else if (e.key === 'Escape' && panel && !panel.hidden) { e.stopPropagation(); close(); }
  }, true);

  /* ---------- 首页重点提示 ---------- */
  function showTip() {
    if (!tipCfg || P.tips[tipCfg.id] || document.getElementById('rp-tip')) return;
    var d = document.createElement('div'); d.id = 'rp-tip'; d.className = 'rp-tip'; d.setAttribute('role', 'note');
    d.innerHTML = '<div>' + tipCfg.html + '</div><button type="button" class="rp-x" data-rp-tipx="' + esc(tipCfg.id) + '" aria-label="Dismiss this tip">×</button>';
    var host = tipCfg.before ? document.querySelector(tipCfg.before) : null;
    if (host && host.parentNode) host.parentNode.insertBefore(d, host);
    else { var m = document.querySelector('main') || document.body; m.insertBefore(d, (m.querySelector('header') || {}).nextSibling || m.firstChild); }
  }

  var RP = {
    init: function (c) {
      for (var k in c) cfg[k] = c[k];
      load();
      if (document.body && !inited) { base = parseFloat(getComputedStyle(document.body).fontSize) || 16; inited = true; }
      apply(); ensureUI();
      return RP;
    },
    levels: levels, myLevel: myLevel, levelBar: levelBar, setMy: setMy, toggleAlso: toggleAlso,
    keys: function (list) { keyList = keyList.concat(list); paintPanel(); return RP; },
    tip: function (c) { tipCfg = c; showTip(); return RP; },
    open: open, close: close, prefs: function () { return P; }
  };
  window.RP = RP;
})();
