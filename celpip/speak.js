/* English Hub · 思培口语首页（celpip/index.html；speak.html 只跳转到这里）。
   用户令 2026-12-13：进来就看到题目、话题、三级示范；左右键翻题；停留满 2 分钟记已读；可标「已掌握」；题号悬浮看题目；回来接着上次那道。
   用户令 2026-12-18：思培首页＝口语题卡。第一排并排 5–6 与 7–8 示范，第二排并排 9+ 示范与「更多话题」（换个思路＋同话题其他题），
   再往下是提纲与升级要点；每题有已读、收藏、已掌握三种标记；前后箭头；一页只练口语这一件事。
   数据：data/sp-index.js（全部题目，进页即有）＋ data/sp-<n>.js（该任务的提纲、思路、三级示范、升级要点，翻到才加载）。
   进度：EH.state.celpip.sp = {read:{id:日期}, fav:{id:日期}, mastered:{id:日期}, last:id}，与站内其他记录同一份备份。 */
(function () {
  'use strict';
  var EH = window.EH, I = window.EH_SPI, T = EH.T, E = EH.esc, S = EH.state;
  if (!I) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var READ_SECS = 120;
  var c = S.celpip || (S.celpip = {});
  var P = c.sp || (c.sp = {});
  P.read = P.read || {}; P.mastered = P.mastered || {}; P.fav = P.fav || {};
  var Q = I.q.map(function (r, k) { var m = /^s(\d+)\.(\d+)$/.exec(r[0]); return { id: r[0], topic: r[1], q: r[2], zh: r[3], n: +m[1], i: +m[2], k: k }; });
  var byId = {}; Q.forEach(function (q) { byId[q.id] = q; });
  var TASK = {}; I.tasks.forEach(function (t) { TASK[t.n] = t; });
  var cur = byId[P.last] ? byId[P.last].k : 0, view = 'card', filter = 'all', dwell = 0, timer = null;
  var LV = { l5: ['5–6', 'B1'], a: ['7–8', 'B2'], l9: ['9+', 'C1'] };
  /* 读者设置的级别（共用件 readerprefs.js）：默认只显示 7–8，其他级别读者自己加（用户令 2026-12-19） */
  var RP = window.RP, LVS = 'celpip-speak', LVK = ['l5', 'a', 'l9'];
  if (RP) RP.levels(LVS, { label: ['CELPIP speaking level', '思培口语级别'], def: 'a',
    options: [{ v: 'l5', en: '5–6', zh: '5–6 级' }, { v: 'a', en: '7–8', zh: '7–8 级' }, { v: 'l9', en: '9+', zh: '9 级以上' }] });
  function shownLv() { return RP ? RP.levels(LVS) : LVK; }

  function save() { EH.touch && EH.touch(); EH.save(); }
  function st(id) { return P.mastered[id] ? 'mastered' : P.read[id] ? 'read' : 'unread'; }
  function cls(id) { return st(id) + (P.fav[id] ? ' fav' : ''); }
  function icon(id) { var s = st(id); return (P.fav[id] ? '♥' : '') + (s === 'mastered' ? '★' : s === 'read' ? '✓' : ''); }
  function topicName(id) { var t = I.topics[id]; return t ? T(E(t[0]), E(t[1])) : E(id || ''); }
  function taskName(n) { var t = TASK[n]; return T('Task ' + n + ' · ' + E(t.en), '任务 ' + n + ' · ' + E(t.zh)); }
  function passes(q) { return filter === 'all' || (filter === 'fav' ? !!P.fav[q.id] : filter === st(q.id)); }
  function counts(list) { var r = 0, m = 0, f = 0; list.forEach(function (q) { if (P.mastered[q.id]) m++; else if (P.read[q.id]) r++; if (P.fav[q.id]) f++; }); return { r: r, m: m, f: f, n: list.length }; }
  function bar(x) {
    var pr = x.n ? 100 * x.r / x.n : 0, pm = x.n ? 100 * x.m / x.n : 0;
    return '<span class="sp-bar" title="' + x.m + ' mastered, ' + x.r + ' read, ' + (x.n - x.r - x.m) + ' unread"><i class="m" style="width:' + pm + '%"></i><i class="r" style="width:' + pr + '%"></i></span>';
  }
  function numBtn(q, label) {
    return '<button class="sp-n ' + cls(q.id) + (q.k === cur ? ' on' : '') + (passes(q) ? '' : ' dim') + '" data-k="' + q.k + '" aria-label="Task ' + q.n + ' prompt ' + (q.i + 1) + '">' + label + '</button>';
  }

  /* ---------- 任务数据懒加载 ---------- */
  var loading = {};
  function need(n, cb) {
    if ((window.EH_SP || {})[n]) return cb();
    if (loading[n]) { loading[n].push(cb); return; }
    loading[n] = [cb];
    var s = document.createElement('script'); s.src = 'data/sp-' + n + '.js';
    s.onload = function () { var l = loading[n]; loading[n] = null; l.forEach(function (f) { f(); }); };
    s.onerror = function () { $('#sp-main').innerHTML = '<p class="nudge">' + T('Could not load the sample answers. Check the connection and reload.', '示范没加载出来，检查网络后刷新。') + '</p>'; };
    document.head.appendChild(s);
  }

  /* ---------- 顶部：统计、任务条、本任务题号条 ---------- */
  function paintStat() {
    var x = counts(Q);
    $('#sp-stat').innerHTML = bar(x) + ' <b>' + x.n + '</b> ' + T('prompts', '道题') + ' · ★ ' + x.m + ' ' + T('mastered', '已掌握') + ' · ✓ ' + x.r + ' ' + T('read', '已读') + ' · ♥ ' + x.f + ' ' + T('saved', '收藏') + ' · ' + (x.n - x.r - x.m) + ' ' + T('unread', '未读')
      + ' <button class="small" id="sp-next-unread">' + T('Next unread', '下一道未读') + ' →</button>';
    $('#sp-next-unread').onclick = nextUnread;
  }
  function paintTop() {
    var n = Q[cur].n, h = '';
    I.tasks.forEach(function (t) {
      var list = Q.filter(function (q) { return q.n === t.n; }), x = counts(list);
      h += '<button class="sp-tk' + (t.n === n ? ' on' : '') + '" data-task="' + t.n + '" title="' + E(t.en) + '">' + T('Task ', '任务 ') + t.n + ' <span class="muted">' + (x.r + x.m) + '/' + x.n + '</span>' + bar(x) + '</button>';
    });
    $('#sp-tasks').innerHTML = h;
    var list = Q.filter(function (q) { return q.n === n; });
    $('#sp-strip').innerHTML = '<span class="muted sp-strip-l">' + taskName(n) + '</span>' + list.map(function (q) { return numBtn(q, q.i + 1); }).join('');
  }

  /* ---------- 题卡 ---------- */
  function say(text) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'en-CA'; u.rate = 0.95; speechSynthesis.speak(u);
  }
  function ansCol(d, k) {
    var txt = d.ans[k] || '';
    return '<div class="sp-col sp-' + k + '"><div class="cp-colh"><span class="chip lv">CELPIP ' + LV[k][0] + ' · ≈' + LV[k][1] + '</span> <span class="muted">' + txt.split(/\s+/).filter(Boolean).length + ' ' + T('words', '词') + '</span> '
      + '<button class="small sp-say" data-lv="' + k + '" aria-label="Listen">🔊</button></div>'
      + txt.split('\n').map(function (p) { return '<p>' + E(p) + '</p>'; }).join('') + '</div>';
  }
  function moreCol(q, d) {
    var h = '<div class="sp-col sp-more"><div class="cp-colh"><b>' + T('More angles and topics', '更多话题') + '</b></div>';
    if (d.my.length) h += '<h4>' + T('Other ways in, from an ordinary home life', '换个思路：从平常日子里找话说') + '</h4><ul>'
      + d.my.map(function (m) { return '<li><span class="en">' + E(m[1]) + '</span> <span class="zh" lang="zh-Hans">' + E(m[0]) + '</span></li>'; }).join('') + '</ul>';
    var same = Q.filter(function (x) { return x.topic === q.topic && x.id !== q.id; }).slice(0, 8);
    if (same.length) h += '<h4>🏷 ' + T('Same topic, other prompts', '同话题的其他题') + ' · ' + topicName(q.topic) + '</h4><ul class="sp-same">'
      + same.map(function (x) { return '<li><a href="#' + x.id + '" data-k="' + x.k + '"><b>' + x.n + '.' + (x.i + 1) + '</b> <span class="sp-ic">' + icon(x.id) + '</span> <span class="en">' + E(x.q.split(/\s+/).slice(0, 14).join(' ')) + (x.q.split(/\s+/).length > 14 ? '…' : '') + '</span></a></li>'; }).join('') + '</ul>';
    if (!d.my.length && !same.length) h += '<p class="muted">' + T('No other prompts on this topic yet.', '这个话题暂时没有别的题。') + '</p>';
    return h + '</div>';
  }
  function paintCard() {
    var q = Q[cur], t = TASK[q.n];
    P.last = q.id; save();
    need(q.n, function () {
      if (Q[cur] !== q) return;
      var d = (window.EH_SP[q.n] || {})[q.id] || { o: [], my: [], ans: {}, up: [] };
      var list = Q.filter(function (x) { return x.n === q.n; });
      var sl = shownLv(), ups = (d.up || []).filter(function (u) { return u[0] === 7 ? (sl.indexOf('l5') >= 0 || sl.indexOf('a') >= 0) : (sl.indexOf('a') >= 0 || sl.indexOf('l9') >= 0); });
      var h = '<div class="sp-card ' + cls(q.id) + '" data-focus-main>'
        + '<p class="sp-nav"><button class="sp-prev" ' + (cur ? '' : 'disabled') + ' aria-label="Previous prompt">←</button>'
        + '<span class="sp-where">' + taskName(q.n) + ' · ' + T('Prompt ' + (q.i + 1) + ' of ' + list.length, '第 ' + (q.i + 1) + ' 题 / 共 ' + list.length + ' 题') + '</span>'
        + '<button class="sp-next" ' + (cur < Q.length - 1 ? '' : 'disabled') + ' aria-label="Next prompt">→</button></p>'
        + '<p class="chips"><span class="chip sp-topic">🏷 ' + topicName(q.topic) + '</span><span class="chip">⏱ ' + T('prepare', '准备') + ' ' + t.prep + ' s · ' + T('speak', '作答') + ' ' + t.speak + ' s</span>'
        + '<span class="chip sp-state" id="sp-state"></span>'
        + '<button class="sp-mark sp-fav' + (P.fav[q.id] ? ' on' : '') + '" id="sp-fav" aria-pressed="' + !!P.fav[q.id] + '">' + (P.fav[q.id] ? '♥ ' + T('Saved', '已收藏') : '♡ ' + T('Save', '收藏')) + '</button>'
        + '<button class="sp-mark' + (P.mastered[q.id] ? ' on' : '') + '" id="sp-mark" aria-pressed="' + !!P.mastered[q.id] + '">' + (P.mastered[q.id] ? '★ ' + T('Mastered', '已掌握') : '☆ ' + T('Mark as mastered', '标为已掌握')) + '</button></p>'
        + (d.scene ? '<p class="cp-scene">' + E(d.scene) + '</p>' : '')
        + '<div class="prompt"><span class="en">' + E(q.q) + '</span> <span class="zh" lang="zh-Hans">' + E(q.zh) + '</span></div>'
        + (RP ? '<p class="sp-lvrow">' + RP.levelBar(LVS) + '</p>' : '')
        + '<div class="sp-g2">' + shownLv().map(function (k) { return ansCol(d, k); }).join('') + moreCol(q, d) + '</div>'
        + '<div class="sp-g2 sp-low">';
      h += '<div class="sp-ideas"><h3>' + T('Plan: three points to cover', '提纲：要讲的三点') + '</h3>'
        + (d.o.length ? '<ol>' + d.o.map(function (o) { return '<li>' + T(E(o[0]), E(o[1])) + '</li>'; }).join('') + '</ol>' : '<p class="muted">—</p>') + '</div>';
      h += '<div class="sp-ideas"><h3>' + T('What changes from level to level', '每升一级换了什么') + '</h3>'
        + (ups.length ? '<ul class="cp-ups">' + ups.map(function (u) {
          return '<li class="cp-up s' + u[0] + '"><span class="chip">' + (u[0] === 7 ? '5–6 → 7–8' : '7–8 → 9+') + '</span> <span class="en"><s>' + E(u[1]) + '</s> → <b>' + E(u[2]) + '</b></span>'
            + '<div>' + T(E(u[3]), E(u[4])) + '</div></li>';
        }).join('') + '</ul>' : '<p class="muted">—</p>') + '</div></div>';
      h += '<p class="sp-more-l"><a href="speaking-' + q.n + '.html#p' + q.i + '">⏱ ' + T('Practise this prompt with the timer, recorder and self-rating', '去任务页计时、录音、自评这道题') + ' →</a></p>'
        + '<p class="sp-nav sp-nav-b"><button class="sp-prev" ' + (cur ? '' : 'disabled') + ' aria-label="Previous prompt">← ' + T('Previous', '上一题') + '</button><span class="sp-where"></span>'
        + '<button class="sp-next" ' + (cur < Q.length - 1 ? '' : 'disabled') + ' aria-label="Next prompt">' + T('Next', '下一题') + ' →</button></p></div>';
      $('#sp-main').innerHTML = h;
      [].forEach.call(document.querySelectorAll('#sp-main .sp-prev'), function (b) { b.onclick = function () { go(cur - 1); }; });
      [].forEach.call(document.querySelectorAll('#sp-main .sp-next'), function (b) { b.onclick = function () { go(cur + 1); }; });
      $('#sp-mark').onclick = toggleMastered;
      $('#sp-fav').onclick = toggleFav;
      [].forEach.call(document.querySelectorAll('.sp-say'), function (b) { b.onclick = function () { say(d.ans[b.dataset.lv] || ''); }; });
      paintState();
    });
    startDwell();
  }
  function paintState() {
    var el = $('#sp-state'); if (!el) return;
    var id = Q[cur].id;
    if (P.mastered[id]) el.innerHTML = '★ ' + T('mastered', '已掌握');
    else if (P.read[id]) el.innerHTML = '✓ ' + T('read', '已读') + ' ' + E(P.read[id]);
    else { var s = Math.min(dwell, READ_SECS); el.innerHTML = '⏳ ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + ' / 2:00 ' + T('to count as read', '记为已读'); }
  }

  /* ---------- 停留计时：页面可见时才走，满 2 分钟记已读 ---------- */
  function startDwell() {
    dwell = 0; clearInterval(timer);
    timer = setInterval(function () {
      if (view !== 'card' || document.visibilityState !== 'visible') return;
      dwell++;
      var id = Q[cur].id;
      if (dwell >= READ_SECS && !P.read[id]) { P.read[id] = EH.today(); save(); paintStat(); paintTop(); }
      paintState();
    }, 1000);
  }
  function repaint() { save(); paintStat(); paintTop(); if (view === 'card') paintCard(); else if (view === 'list') paintList(); else paintTopics(); }
  function toggleMastered() {
    var id = Q[cur].id;
    if (P.mastered[id]) delete P.mastered[id]; else { P.mastered[id] = EH.today(); P.read[id] = P.read[id] || EH.today(); }
    repaint();
  }
  function toggleFav() {
    var id = Q[cur].id;
    if (P.fav[id]) delete P.fav[id]; else P.fav[id] = EH.today();
    repaint();
  }

  /* ---------- 总表与按主题 ---------- */
  function row(q) {
    return '<tr class="' + cls(q.id) + '"><td>' + numBtn(q, q.i + 1) + '</td><td class="sp-ic">' + icon(q.id) + '</td>'
      + '<td><a href="#' + q.id + '" data-k="' + q.k + '" class="sp-go"><span class="en">' + E(q.q) + '</span></a> <span class="zh muted" lang="zh-Hans">' + E(q.zh) + '</span></td>'
      + '<td><span class="chip">' + topicName(q.topic) + '</span></td></tr>';
  }
  function paintList() {
    var h = '';
    I.tasks.forEach(function (t) {
      var list = Q.filter(function (q) { return q.n === t.n; }), show = list.filter(passes), x = counts(list);
      h += '<h2 id="task-' + t.n + '">' + taskName(t.n) + ' <span class="muted">' + (x.r + x.m) + '/' + x.n + '</span> ' + bar(x) + '</h2>'
        + (show.length ? '<table class="sp-table">' + show.map(row).join('') + '</table>' : '<p class="muted">' + T('Nothing in this filter.', '这个筛选下没有题。') + '</p>');
    });
    $('#sp-main').innerHTML = h;
  }
  function paintTopics() {
    var g = {}, order = [];
    Q.forEach(function (q) { if (!g[q.topic]) { g[q.topic] = []; order.push(q.topic); } g[q.topic].push(q); });
    order.sort(function (a, b) { return g[b].length - g[a].length; });
    var h = '<p class="muted">' + order.length + ' ' + T('topics. Each number opens that prompt; hover to see it.', '个话题。点题号打开那道题，悬停可先看题目。') + '</p><div class="sp-topics">';
    order.forEach(function (tid) {
      var list = g[tid], x = counts(list), show = list.filter(passes);
      if (!show.length) return;
      h += '<div class="sp-tp"><h3>' + topicName(tid) + ' <span class="muted">' + (x.r + x.m) + '/' + x.n + '</span> ' + bar(x) + '</h3><div class="sp-grid">'
        + show.map(function (q) { return numBtn(q, q.n + '.' + (q.i + 1)); }).join('') + '</div></div>';
    });
    $('#sp-main').innerHTML = h + '</div>';
  }

  /* ---------- 视图切换与导航 ---------- */
  function setView(v) {
    view = v;
    [].forEach.call(document.querySelectorAll('.sp-views [data-view]'), function (b) { b.classList.toggle('on', b.dataset.view === v); });
    if (v === 'card') { paintCard(); try { history.replaceState(null, '', '#' + Q[cur].id); } catch (e) {} }
    else { clearInterval(timer); if (v === 'list') paintList(); else paintTopics(); try { history.replaceState(null, '', '#' + v); } catch (e) {} }
    paintTop();
  }
  function go(k) {
    if (k < 0 || k >= Q.length) return;
    cur = k; hidePop();
    if (view !== 'card') { setView('card'); return scrollCard(); }
    paintCard(); paintTop();
    try { history.replaceState(null, '', '#' + Q[cur].id); } catch (e) {}
    scrollCard();
  }
  function scrollCard() { var m = $('#sp-anchor'); if (m && m.getBoundingClientRect().top < 0) m.scrollIntoView(); }
  function nextUnread() {
    for (var j = 1; j <= Q.length; j++) { var k = (cur + j) % Q.length; if (st(Q[k].id) === 'unread') return go(k); }
    EH.toast ? EH.toast(T('Every prompt has been read.', '全部题目都读过了。')) : null;
  }

  /* ---------- 题号悬浮窗 ---------- */
  var pop = $('#sp-pop');
  function showPop(btn) {
    var q = Q[+btn.dataset.k]; if (!q) return;
    pop.innerHTML = '<b>' + taskName(q.n) + ' · #' + (q.i + 1) + '</b> <span class="sp-ic">' + icon(q.id) + '</span><div class="chip">' + topicName(q.topic) + '</div>'
      + '<div class="en">' + E(q.q) + '</div><div class="zh muted" lang="zh-Hans">' + E(q.zh) + '</div>';
    pop.hidden = false;
    var r = btn.getBoundingClientRect(), w = Math.min(380, window.innerWidth - 16);
    pop.style.width = w + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    var top = r.bottom + 6; if (top + pop.offsetHeight > window.innerHeight - 8) top = r.top - pop.offsetHeight - 6;
    pop.style.top = Math.max(8, top) + 'px';
  }
  function hidePop() { pop.hidden = true; }
  document.addEventListener('mouseover', function (e) { var b = e.target.closest && e.target.closest('.sp-n'); if (b) showPop(b); else if (!e.target.closest || !e.target.closest('.sp-pop')) hidePop(); });
  document.addEventListener('focusin', function (e) { var b = e.target.closest && e.target.closest('.sp-n'); if (b) showPop(b); });
  document.addEventListener('scroll', hidePop, true);
  document.addEventListener('click', function (e) {
    var tk = e.target.closest && e.target.closest('[data-task]');
    if (tk) { e.preventDefault(); var n = +tk.dataset.task; var f = Q.filter(function (q) { return q.n === n; }); var u = f.filter(function (q) { return st(q.id) === 'unread'; }); return go((u[0] || f[0]).k); }
    var b = e.target.closest && e.target.closest('[data-k]'); if (!b) return;
    e.preventDefault(); go(+b.dataset.k);
  });
  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'u' || e.key === 'U') nextUnread();
    else if ((e.key === 'm' || e.key === 'M') && view === 'card') toggleMastered();
    else if ((e.key === 'f' || e.key === 'F') && view === 'card') toggleFav();
    else if (e.key === 'l' || e.key === 'L') setView(view === 'list' ? 'card' : 'list');
    else if (e.key === 'Escape') hidePop();
    else if (RP && view === 'card' && /^[123]$/.test(e.key)) { var v = LVK[+e.key - 1]; if (v !== RP.myLevel(LVS)) RP.toggleAlso(LVS, v); }
  });
  if (RP) {
    RP.keys([['← →', 'Previous / next prompt', '上一题／下一题'], ['U', 'Next unread prompt', '下一道未读'], ['F', 'Save', '收藏'], ['M', 'Mark as mastered', '标为已掌握'],
      ['L', 'All prompts list', '总表'], ['1 2 3', 'Show or hide levels 5–6 · 7–8 · 9+', '显示或隐藏 5–6 · 7–8 · 9+ 级']]);
    document.addEventListener('rp:change', function (e) { if (view === 'card' && /levels|lang|reset/.test((e.detail || {}).what || '')) paintCard(); });
  }
  /* 手机：左右滑动翻题 */
  var x0 = null;
  document.addEventListener('touchstart', function (e) { if (view === 'card' && e.target.closest('#sp-main')) x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 70) go(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });

  [].forEach.call(document.querySelectorAll('.sp-views [data-view]'), function (b) { b.onclick = function () { setView(b.dataset.view); }; });
  [].forEach.call(document.querySelectorAll('.sp-filter [data-f]'), function (b) {
    b.onclick = function () {
      filter = b.dataset.f;
      [].forEach.call(document.querySelectorAll('.sp-filter [data-f]'), function (x) { x.classList.toggle('on', x === b); });
      if (view === 'list') paintList(); else if (view === 'topics') paintTopics(); paintTop();
    };
  });

  var h = location.hash.slice(1);
  if (byId[h]) cur = byId[h].k;
  paintStat();
  setView(h === 'list' || h === 'topics' ? h : 'card');
})();
