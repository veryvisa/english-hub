/* English Hub · 读者设置接线（共用件 assets/readerprefs.js 的本站配置；用户令 2026-12-19）。
   语言沿用本站三种模式（学英语要对照，EN+中 保留），字号/背景/行距/级别/快捷键帮助由共用件提供。
   首页与思培首页给一条可关闭的重点提示。 */
(function () {
  'use strict';
  var EH = window.EH, RP = window.RP; if (!RP) return;
  RP.init({
    key: 'english-hub-prefs',
    t: EH ? EH.T : null,
    lang: EH ? { opts: [{ v: 'both', en: 'EN+中', zh: '中英对照' }, { v: 'en', en: 'English', zh: '英文' }, { v: 'zh', en: '中文', zh: '中文' }],
      get: function () { return document.body.dataset.lang || 'both'; }, set: function (v) { EH.setLang(v); } } : null,
    help: [['Tap 👁 to hide the Chinese until you tap a line; tap again to show it.', '点 👁 先隐藏中文，点哪行看哪行。'],
           ['Your marks (read, saved, mastered) can be backed up from the Me page.', '已读、收藏、已掌握等标记可在「我的」页导出备份。']]
  });
  var p = location.pathname.replace(/index\.html$/, ''), root = document.body.dataset.root || '';
  var home = /\/celpip\/$/.test(p) ? 'celpip' : (root === '' && /\/(english-hub\/)?$/.test(p) ? 'home' : '');
  if (home) RP.tip({
    id: 'tip-' + home, before: home === 'celpip' ? '#sp-anchor' : null,
    html: '<p>' + (EH ? EH.T('<b>⚙</b> top right: text size, background, <b>your level</b><span class="rp-kbd"> · <b>?</b> shortcuts</span>',
                             '右上角 <b>⚙</b>：字号、背景、<b>我的级别</b><span class="rp-kbd"> · 按 <b>?</b> 看快捷键</span>') : '') + '</p>'
  });
})();
