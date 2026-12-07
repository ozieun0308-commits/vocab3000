/* 단어 3000 — 영어 필수 3,000단어 카드 학습 앱. 모든 기록은 이 기기의 localStorage에만 저장된다. */
(function () {
  'use strict';

  var APP_VERSION = '1.2.0';
  var STORE_KEY = 'vocab3000-app';
  var INSTALL_KEY = 'vocab3000-install-hidden';
  var TIER_NAME = { 1: '기초', 2: '중급', 3: '심화' };
  var TIER_LABEL = { 0: '전체', 1: '1단계 기초', 2: '2단계 중급', 3: '3단계 심화' };
  var POS_FULL = { '명': '명사', '동': '동사', '형': '형용사', '부': '부사', '전': '전치사', '접': '접속사', '대': '대명사', '한': '한정사', '조': '조동사', '감': '감탄사', '수': '수사' };
  var INTERVAL = [0, 1, 2, 4, 7, 15]; // 복습 단계(1~5)별 다음 복습까지의 날 수
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var VIEWS = ['home', 'study', 'words', 'stats'];
  var VIEW_TITLE = { home: '오늘', study: '카드', words: '단어장', stats: '기록' };
  var GOALS = [10, 20, 30, 50, 100];
  var SIZES = [10, 20, 30, 50, 0];
  var ICON_SAY = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"></path><path d="M15.5 9a4 4 0 0 1 0 6"></path><path d="M18.5 6.5a7.5 7.5 0 0 1 0 11"></path></svg>';
  var ICON_CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function dict() { return Object.create(null); }
  function shuffleArr(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- 날짜 (기기의 현지 시간 기준) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dstr(new Date()); }
  function parseD(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function labelDate(s, withWeek) {
    var d = parseD(s);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일' + (withWeek === false ? '' : '(' + WEEK[d.getDay()] + ')');
  }

  /* ---------- 기록 저장소 ----------
     w[단어] = { s: 'k'(외움) | 'l'(학습 중), b: 복습 단계 1~5, due: 다음 복습일, n: 본 횟수, x: 틀린 횟수, t: 마지막 학습일 }
     d[날짜] = { c: 넘긴 카드, y: 외웠어요, n: 모르겠어요, k: 새로 외운 단어 } */
  function defaults() { return { goal: 30, size: 20, shuffle: true, reverse: false, autoSpeak: false }; }
  function freshStore() { return { v: 1, created: today(), w: dict(), d: dict(), s: defaults() }; }
  function cleanWord(x) {
    var o = { s: x.s, n: num(x.n), x: num(x.x) };
    if (isDate(x.t)) o.t = x.t;
    if (isDate(x.xd)) o.xd = x.xd;
    if (x.s === 'l') { o.b = Math.min(5, Math.max(1, num(x.b) || 1)); o.due = isDate(x.due) ? x.due : today(); }
    return o;
  }
  function normalize(d) {
    if (!d || typeof d !== 'object' || d.v !== 1) return null;
    var out = { v: 1, created: isDate(d.created) ? d.created : today(), w: dict(), d: dict(), s: defaults() };
    if (d.w && typeof d.w === 'object') Object.keys(d.w).forEach(function (k) {
      var x = d.w[k];
      if (k !== '__proto__' && x && typeof x === 'object' && (x.s === 'k' || x.s === 'l')) out.w[k] = cleanWord(x);
    });
    if (d.d && typeof d.d === 'object') Object.keys(d.d).forEach(function (k) {
      var r = d.d[k];
      if (isDate(k) && r && typeof r === 'object') out.d[k] = { c: num(r.c), y: num(r.y), n: num(r.n), k: num(r.k) };
    });
    var s = d.s && typeof d.s === 'object' ? d.s : {};
    if (GOALS.indexOf(s.goal) !== -1) out.s.goal = s.goal;
    if (SIZES.indexOf(s.size) !== -1) out.s.size = s.size;
    ['shuffle', 'reverse', 'autoSpeak'].forEach(function (key) { if (typeof s[key] === 'boolean') out.s[key] = s[key]; });
    return out;
  }
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { var n = normalize(JSON.parse(raw)); if (n) return n; }
    } catch (e) {}
    return freshStore();
  }
  var store = loadStore();
  var saveWarned = false;
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); saveWarned = false; }
    catch (e) { if (!saveWarned) { saveWarned = true; toast('기록을 저장하지 못했어요. 휴대폰 저장 공간을 확인해 주세요.'); } }
  }
  function dayRec(day) { return store.d[day] || (store.d[day] = { c: 0, y: 0, n: 0, k: 0 }); }

  /* ---------- 단어 데이터 ---------- */
  var WORDS = [], ALPHA = [], EX = dict();

  function counts() {
    var t = today();
    var r = { due: 0, wrong: 0, known: 0, learning: 0, todayMissed: 0, tier: { 1: { k: 0, l: 0, n: 0, tot: 0 }, 2: { k: 0, l: 0, n: 0, tot: 0 }, 3: { k: 0, l: 0, n: 0, tot: 0 } } };
    WORDS.forEach(function (x) {
      var s = store.w[x.w], tc = r.tier[x.t];
      tc.tot++;
      if (!s) { tc.n++; return; }
      if (s.s === 'k') { tc.k++; r.known++; } else { tc.l++; r.learning++; if (s.due <= t) r.due++; }
      if (s.x > 0) r.wrong++;
      if (missedToday(s, t)) r.todayMissed++;
    });
    return r;
  }
  function streak() {
    var day = today(), n = 0;
    if (!(store.d[day] && store.d[day].c > 0)) day = addDays(day, -1);
    while (store.d[day] && store.d[day].c > 0) { n++; day = addDays(day, -1); }
    return n;
  }
  function nextDue() {
    var t = today(), best = null, cnt = 0;
    Object.keys(store.w).forEach(function (k) {
      var s = store.w[k];
      if (s.s !== 'l' || s.due <= t) return;
      if (best === null || s.due < best) { best = s.due; cnt = 1; } else if (s.due === best) cnt++;
    });
    return best ? { date: best, count: cnt } : null;
  }

  /* 오늘 모르겠어요를 누른 단어인지. 1.1.0 이전 기록에는 xd(마지막으로 모른 날)가 없어서,
     "오늘 학습했고 복습 1단계이며 내일이 복습일"이면 오늘 모른 단어로 본다. */
  function missedToday(s, t) {
    if (!s) return false;
    if (s.xd) return s.xd === t;
    return s.s === 'l' && s.b === 1 && s.t === t && s.due === addDays(t, 1);
  }

  function deckSource(kind, tier) {
    var t = today();
    if (kind === 'today') return WORDS.filter(function (x) { return missedToday(store.w[x.w], t); });
    if (kind === 'review') {
      return WORDS.filter(function (x) { var s = store.w[x.w]; return s && s.s === 'l' && s.due <= t; })
        .sort(function (a, b) { var sa = store.w[a.w], sb = store.w[b.w]; return sa.due < sb.due ? -1 : sa.due > sb.due ? 1 : sa.b - sb.b; });
    }
    if (kind === 'new') return WORDS.filter(function (x) { return x.t === tier && !store.w[x.w]; });
    if (kind === 'wrong') {
      return WORDS.filter(function (x) { var s = store.w[x.w]; return s && s.x > 0; })
        .sort(function (a, b) { return store.w[b.w].x - store.w[a.w].x; });
    }
    if (kind === 'known') return WORDS.filter(function (x) { var s = store.w[x.w]; return s && s.s === 'k'; });
    return [];
  }
  function deckTitle(kind, tier) {
    if (kind === 'new') return TIER_LABEL[tier] + ' 새 단어';
    return { review: '오늘의 복습', today: '오늘 모른 단어 다시', wrong: '오답 노트', known: '외운 단어 다시 보기' }[kind] || '';
  }

  /* 카드 한 장에 답했을 때 기록을 바꾸고, 되돌리기용 이전 상태를 돌려준다 */
  function answer(x, yes, practice) {
    var t = today();
    var prevW = store.w[x.w] ? JSON.parse(JSON.stringify(store.w[x.w])) : null;
    var prevD = store.d[t] ? JSON.parse(JSON.stringify(store.d[t])) : null;
    var s = store.w[x.w] || { s: 'n', n: 0, x: 0 };
    var day = dayRec(t);
    s.n = (s.n || 0) + 1; s.t = t; day.c++;
    if (practice && s.s === 'l') {
      // 연습: 오늘 학습량에는 넣되 복습 단계·다음 복습일·틀린 횟수는 그대로 둔다
      if (yes) day.y++; else { day.n++; s.xd = t; }
    } else if (yes) {
      day.y++;
      if (s.s === 'l') {
        s.b = (s.b || 1) + 1;
        if (s.b > 5) { s.s = 'k'; delete s.b; delete s.due; day.k++; }
        else s.due = addDays(t, INTERVAL[s.b]);
      } else if (s.s !== 'k') { s.s = 'k'; day.k++; }
    } else {
      day.n++; s.x = (s.x || 0) + 1; s.s = 'l'; s.b = 1; s.due = addDays(t, 1); s.xd = t;
    }
    store.w[x.w] = s;
    save();
    return { w: x.w, prevW: prevW, day: t, prevD: prevD };
  }
  function revert(u) {
    if (u.prevW) store.w[u.w] = u.prevW; else delete store.w[u.w];
    if (u.prevD) store.d[u.day] = u.prevD; else delete store.d[u.day];
    save();
  }
  function setKnown(x, on) {
    var s = store.w[x.w];
    if (on) {
      var o = { s: 'k', n: s ? s.n : 0, x: s ? s.x : 0 };
      if (s && s.t) o.t = s.t;
      store.w[x.w] = o;
    } else if (s) {
      if (s.x > 0) { s.s = 'l'; s.b = 1; s.due = today(); } else delete store.w[x.w];
    }
    save();
  }

  /* ---------- 요소 ---------- */
  var els = {};
  ['viewTitle', 'streakPill', 'install', 'installText', 'installBtn', 'installClose', 'today', 'ringFg', 'todayCards', 'todayGoal', 'todaySub',
    'reviewBox', 'wotd', 'tierDecks', 'chart14', 'chartReadout', 'studyDecks', 'optSize', 'optShuffle', 'optReverse', 'optSpeak', 'rowSpeak',
    'wq', 'wTiers', 'wFilters', 'wCount', 'wList', 'wMore', 'statTiles', 'heatWrap', 'heatReadout', 'recentTable', 'recentBody', 'recentEmpty',
    'wrongList', 'wrongStart', 'optGoal', 'persistText', 'btnExport', 'btnImport', 'importFile', 'btnReset', 'aboutText',
    'session', 'sClose', 'sTitle', 'sCount', 'sUndo', 'sTally', 'sToday', 'sMeter', 'card', 'cardFront', 'cardBack', 'sSay', 'stampYes', 'stampNo',
    'sDone', 'sNo', 'sYes', 'sHint', 'dlg', 'dlgTitle', 'dlgText', 'dlgCancel', 'dlgOk', 'toast'].forEach(function (id) { els[id] = $(id); });
  var tabs = [].slice.call(document.querySelectorAll('.tab'));
  var viewEls = {};
  VIEWS.forEach(function (v) { viewEls[v] = $('v-' + v); });

  /* ---------- 알림·확인 ---------- */
  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg; els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 2800);
  }
  var dlgCb = null, dlgReturn = null;
  function confirmDlg(title, text, okLabel, danger, cb) {
    els.dlgTitle.textContent = title; els.dlgText.textContent = text; els.dlgOk.textContent = okLabel;
    els.dlgOk.className = 'btn ' + (danger ? 'danger-solid' : 'primary');
    dlgCb = cb; dlgReturn = document.activeElement; els.dlg.hidden = false;
    try { els.dlgCancel.focus(); } catch (e) {}
  }
  function closeDlg(ok) {
    els.dlg.hidden = true;
    var cb = dlgCb; dlgCb = null;
    if (dlgReturn && dlgReturn.focus) try { dlgReturn.focus(); } catch (e) {}
    if (ok && cb) cb();
  }
  els.dlgCancel.addEventListener('click', function () { closeDlg(false); });
  els.dlgOk.addEventListener('click', function () { closeDlg(true); });
  els.dlg.addEventListener('click', function (e) { if (e.target === els.dlg) closeDlg(false); });

  /* ---------- 발음 ---------- */
  var canSpeak = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  var enVoice = null;
  function pickVoice() {
    if (!canSpeak) return;
    var vs = window.speechSynthesis.getVoices() || [];
    enVoice = null;
    for (var i = 0; i < vs.length; i++) {
      if ((vs[i].lang || '').replace('_', '-') === 'en-US') { enVoice = vs[i]; if (vs[i].localService) break; }
    }
  }
  if (canSpeak) {
    pickVoice();
    if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', pickVoice);
  }
  function say(text) {
    if (!canSpeak) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.9;
      if (enVoice) u.voice = enVoice;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------- 공통 조각 ---------- */
  function deckHTML(o) {
    var cls = o.cls || ('t' + (o.tier || 0));
    return '<button type="button" class="deck ' + cls + '" data-kind="' + o.kind + '" data-tier="' + (o.tier || 0) + '"' + (o.disabled ? ' disabled' : '') + '>' +
      '<span class="deck-main"><span class="deck-top"><span class="dot"></span><b>' + esc(o.title) + '</b><span class="deck-count">' + esc(o.count) + '</span></span>' +
      (o.bar != null ? '<span class="bar"><i style="width:' + (o.bar * 100).toFixed(1) + '%"></i></span>' : '') +
      '<span class="deck-meta">' + esc(o.meta) + '</span></span>' + ICON_CHEV + '</button>';
  }
  function barPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y +
      'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }
  function wordSize(w) { return Math.max(28, Math.min(56, Math.round(560 / Math.max(7, w.length)))); }

  /* ---------- 오늘 ---------- */
  var chartSel = 13;
  function renderHome() {
    var c = counts(), t = today(), rec = store.d[t] || { c: 0, y: 0, n: 0, k: 0 }, goal = store.s.goal;
    els.todayCards.textContent = fmt(rec.c);
    els.todayGoal.textContent = fmt(goal);
    els.ringFg.style.strokeDashoffset = (326.73 * (1 - Math.min(1, rec.c / goal))).toFixed(2);
    var met = rec.c >= goal;
    els.today.classList.toggle('met', met);
    els.todaySub.textContent = rec.c === 0 ? '아직 시작 전이에요'
      : (met ? '오늘 목표 달성' : '목표까지 ' + fmt(goal - rec.c) + '장') + ' · 새로 외운 단어 ' + fmt(rec.k) + '개';

    var box = [];
    if (c.due > 0) {
      box.push('<button type="button" class="btn primary block big" data-kind="review" data-tier="0">오늘 복습할 단어 ' + fmt(c.due) + '개 시작</button>');
    } else {
      var nd = nextDue();
      box.push('<div class="panel quiet"><b>오늘 복습할 단어가 없어요</b><span>' +
        (nd ? '다음 복습은 ' + labelDate(nd.date) + ', ' + fmt(nd.count) + '개예요.' : '모르겠어요를 누른 단어는 다음 날부터 여기에 나와요.') + '</span></div>');
    }
    if (c.todayMissed > 0) {
      box.push('<button type="button" class="btn block miss" data-kind="today" data-tier="0">오늘 모른 단어 ' + fmt(c.todayMissed) + '개 다시 보기</button>');
    }
    els.reviewBox.innerHTML = box.join('');
    renderWotd(t);
    els.tierDecks.innerHTML = [1, 2, 3].map(function (tier) {
      var tc = c.tier[tier];
      return deckHTML({ kind: 'new', tier: tier, title: TIER_LABEL[tier], count: tc.n ? '새 단어 ' + fmt(tc.n) : '모두 시작함',
        bar: tc.tot ? tc.k / tc.tot : 0, meta: '외움 ' + fmt(tc.k) + ' · 학습 중 ' + fmt(tc.l) + ' / ' + fmt(tc.tot), disabled: !tc.n });
    }).join('');
    renderChart14();
  }

  /* 오늘의 단어: 하루 동안은 같은 단어, 날짜가 바뀌면 다른 단어.
     날 번호에 단어 수(3,000)와 서로소인 7919를 곱해서, 3,000일 동안 같은 단어가 다시 나오지 않고 단계도 골고루 섞인다. */
  function wordOfDay(t) {
    var d = parseD(t), n = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
    return WORDS[(n * 7919) % WORDS.length];
  }
  function renderWotd(t) {
    var x = wordOfDay(t), s = store.w[x.w];
    var posTitle = x.p.split('·').map(function (p) { return POS_FULL[p] || p; }).join(', ');
    var state = !s ? '' : s.s === 'k' ? '<span class="st k">외운 단어</span>' : '<span class="st l">학습 중</span>';
    els.wotd.dataset.i = x.i;
    els.wotd.innerHTML = '<div class="head"><span class="w" lang="en">' + esc(x.w) + '</span>' +
      '<span class="pos" title="' + esc(posTitle) + '">' + esc(x.p) + '</span><span class="tier t' + x.t + '">' + TIER_NAME[x.t] + '</span>' + state + '</div>' +
      '<div class="m">' + esc(x.m) + '</div>' +
      (canSpeak ? '<button type="button" class="say" data-act="say" aria-label="' + esc(x.w) + ' 발음 듣기">' + ICON_SAY + '</button>' : '');
  }
  els.wotd.addEventListener('click', function (e) {
    if (!e.target.closest('[data-act="say"]')) return;
    say(WORDS[Number(els.wotd.dataset.i)].w);
  });

  function renderChart14() {
    var t = today(), days = [], vals = [];
    for (var i = 13; i >= 0; i--) { var d = addDays(t, -i); days.push(d); vals.push(store.d[d] ? store.d[d].c : 0); }
    var goal = store.s.goal, maxV = Math.max(goal, Math.max.apply(null, vals)) * 1.15;
    var CW = 336, CH = 132, pt = 14, pb = 20, gap = 6, n = 14, bw = (CW - gap * (n - 1)) / n, ph = CH - pt - pb, base = pt + ph;
    var gy = base - goal / maxV * ph;
    var out = ['<svg viewBox="0 0 ' + CW + ' ' + CH + '" role="img" aria-label="최근 14일 동안 하루에 넘긴 카드 수">'];
    out.push('<line class="base" x1="0" x2="' + CW + '" y1="' + base + '" y2="' + base + '"></line>');
    out.push('<line class="goal" x1="0" x2="' + CW + '" y1="' + gy.toFixed(1) + '" y2="' + gy.toFixed(1) + '"></line>');
    out.push('<text class="ax" x="' + CW + '" y="' + (gy - 4).toFixed(1) + '" text-anchor="end">목표 ' + goal + '</text>');
    days.forEach(function (d, i) {
      var v = vals[i], x = i * (bw + gap), h = v > 0 ? Math.max(3, v / maxV * ph) : 0;
      if (h) out.push('<path class="b' + (i === chartSel ? ' sel' : '') + '" d="' + barPath(x, base - h, bw, h, 4) + '"></path>');
    });
    [[0, days[0]], [7, days[7]], [13, null]].forEach(function (p) {
      var d = p[1] ? parseD(p[1]) : null, label = d ? (d.getMonth() + 1) + '/' + d.getDate() : '오늘';
      var x = p[0] * (bw + gap) + bw / 2;
      out.push('<text class="ax" x="' + x.toFixed(1) + '" y="' + (CH - 4) + '" text-anchor="' + (p[0] === 0 ? 'start' : p[0] === 13 ? 'end' : 'middle') + '"' +
        (p[0] === 0 ? ' dx="-' + (bw / 2).toFixed(1) + '"' : p[0] === 13 ? ' dx="' + (bw / 2).toFixed(1) + '"' : '') + '>' + label + '</text>');
    });
    days.forEach(function (d, i) {
      out.push('<rect class="hit" data-i="' + i + '" x="' + (i * (bw + gap) - gap / 2).toFixed(1) + '" y="0" width="' + (bw + gap).toFixed(1) + '" height="' + CH + '"></rect>');
    });
    out.push('</svg>');
    els.chart14.innerHTML = out.join('');
    var sd = days[chartSel], r = store.d[sd];
    els.chartReadout.innerHTML = '<b>' + (chartSel === 13 ? '오늘' : labelDate(sd)) + '</b> <span>· ' +
      (r && r.c ? fmt(r.c) + '장 (외움 ' + fmt(r.y) + ' · 모름 ' + fmt(r.n) + ')' : '학습 안 함') + '</span>';
  }
  function pickBar(e) {
    var h = e.target.closest && e.target.closest('.hit');
    if (!h) return;
    var i = Number(h.getAttribute('data-i'));
    if (i !== chartSel) { chartSel = i; renderChart14(); }
  }
  els.chart14.addEventListener('pointerdown', pickBar);
  els.chart14.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') pickBar(e); });

  /* ---------- 카드 탭 ---------- */
  function setSwitch(btn, on) { btn.setAttribute('aria-checked', String(!!on)); }
  function renderStudy() {
    var c = counts(), html = [];
    html.push(deckHTML({ kind: 'review', title: '오늘의 복습', count: c.due ? fmt(c.due) + '개' : '없음',
      meta: '학습 중인 단어 ' + fmt(c.learning) + '개 중 오늘 볼 차례인 단어', disabled: !c.due }));
    html.push(deckHTML({ kind: 'today', cls: 'tx', title: '오늘 모른 단어', count: fmt(c.todayMissed) + '개',
      meta: '오늘 모르겠어요를 누른 단어를 다시 연습해요. 복습 일정은 그대로예요', disabled: !c.todayMissed }));
    [1, 2, 3].forEach(function (tier) {
      var tc = c.tier[tier];
      html.push(deckHTML({ kind: 'new', tier: tier, title: TIER_LABEL[tier] + ' 새 단어', count: fmt(tc.n) + '개',
        bar: tc.tot ? tc.k / tc.tot : 0, meta: '외움 ' + fmt(tc.k) + ' · 학습 중 ' + fmt(tc.l) + ' / ' + fmt(tc.tot), disabled: !tc.n }));
    });
    html.push(deckHTML({ kind: 'wrong', cls: 'tx', title: '오답 노트', count: fmt(c.wrong) + '개', meta: '많이 틀린 단어부터 나와요', disabled: !c.wrong }));
    html.push(deckHTML({ kind: 'known', title: '외운 단어 다시 보기', count: fmt(c.known) + '개', meta: '외운 단어를 섞어서 확인해요', disabled: !c.known }));
    els.studyDecks.innerHTML = html.join('');
    els.optSize.value = String(store.s.size);
    setSwitch(els.optShuffle, store.s.shuffle);
    setSwitch(els.optReverse, store.s.reverse);
    setSwitch(els.optSpeak, store.s.autoSpeak);
    els.rowSpeak.hidden = !canSpeak;
  }
  function bindSwitch(btn, key) {
    btn.addEventListener('click', function () { store.s[key] = !store.s[key]; setSwitch(btn, store.s[key]); save(); });
  }
  bindSwitch(els.optShuffle, 'shuffle');
  bindSwitch(els.optReverse, 'reverse');
  bindSwitch(els.optSpeak, 'autoSpeak');
  els.optSize.addEventListener('change', function () { store.s.size = Number(els.optSize.value); save(); });

  /* ---------- 단어장 ---------- */
  var W = { q: '', tier: 0, f: 'all', list: [], shown: 0 };
  var CHUNK = 120;
  function wordsMatch(x, q) {
    if (W.tier && x.t !== W.tier) return false;
    var s = store.w[x.w];
    if (W.f === 'k' && !(s && s.s === 'k')) return false;
    if (W.f === 'l' && !(s && s.s === 'l')) return false;
    if (W.f === 'n' && s) return false;
    if (W.f === 'x' && !(s && s.x > 0)) return false;
    if (q && x.lw.indexOf(q) === -1 && x.m.indexOf(q) === -1) return false;
    return true;
  }
  function wordRow(x) {
    var s = store.w[x.w], k = !!(s && s.s === 'k'), meta = '';
    if (s && s.s === 'l') meta += '<span class="st l">학습 중 ' + s.b + '/5</span>';
    if (s && s.x > 0) meta += '<span class="st x">틀림 ' + s.x + '</span>';
    var posTitle = x.p.split('·').map(function (p) { return POS_FULL[p] || p; }).join(', ');
    return '<li class="row' + (k ? ' is-k' : '') + '" data-i="' + x.i + '">' +
      '<div class="head"><span class="w" lang="en">' + esc(x.w) + '</span><span class="pos" title="' + esc(posTitle) + '">' + esc(x.p) + '</span>' +
      (W.tier ? '' : '<span class="tier t' + x.t + '">' + TIER_NAME[x.t] + '</span>') + '</div>' +
      '<div class="m">' + esc(x.m) + '</div><div class="meta">' + meta + '</div>' +
      '<div class="acts">' + (canSpeak ? '<button type="button" class="say" data-act="say" aria-label="' + esc(x.w) + ' 발음 듣기">' + ICON_SAY + '</button>' : '') +
      '<label class="known" for="wk-' + x.i + '" title="외운 단어로 표시"><input type="checkbox" id="wk-' + x.i + '" data-act="known" aria-label="' + esc(x.w) + ' 외움"' + (k ? ' checked' : '') + '></label></div></li>';
  }
  function renderWords() {
    var q = W.q.trim().toLowerCase();
    W.list = ALPHA.filter(function (x) { return wordsMatch(x, q); });
    W.shown = 0;
    els.wList.innerHTML = '';
    if (W.list.length) els.wCount.textContent = fmt(W.list.length) + '개 단어';
    else els.wCount.textContent = q ? '“' + W.q.trim() + '”에 맞는 단어가 없어요.' : '조건에 맞는 단어가 없어요.';
    appendWords();
  }
  function appendWords() {
    var end = Math.min(W.list.length, W.shown + CHUNK), html = [];
    for (var i = W.shown; i < end; i++) html.push(wordRow(W.list[i]));
    els.wList.insertAdjacentHTML('beforeend', html.join(''));
    W.shown = end;
    els.wMore.hidden = W.shown >= W.list.length;
  }
  var qTimer = null;
  els.wq.addEventListener('input', function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { W.q = els.wq.value; renderWords(); }, 150);
  });
  els.wTiers.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tier]'); if (!b) return;
    W.tier = Number(b.dataset.tier);
    [].forEach.call(els.wTiers.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    renderWords();
  });
  els.wFilters.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-f]'); if (!b) return;
    W.f = b.dataset.f;
    [].forEach.call(els.wFilters.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    renderWords();
  });
  els.wList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="say"]'); if (!b) return;
    say(WORDS[Number(b.closest('.row').dataset.i)].w);
  });
  els.wList.addEventListener('change', function (e) {
    var c = e.target;
    if (!c.dataset || c.dataset.act !== 'known') return;
    var li = c.closest('.row'), x = WORDS[Number(li.dataset.i)];
    setKnown(x, c.checked);
    li.outerHTML = wordRow(x);
    renderAppbar();
  });
  els.wMore.addEventListener('click', appendWords);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting && !els.wMore.hidden && currentView === 'words') appendWords(); });
    }, { rootMargin: '600px 0px' }).observe(els.wMore);
  }

  /* ---------- 기록 ---------- */
  var heatSel = null;
  function heatLevel(c, goal) { if (!c) return 0; if (c < goal * 0.5) return 1; if (c < goal) return 2; if (c < goal * 2) return 3; return 4; }
  function renderStats() {
    var c = counts(), days = Object.keys(store.d).filter(function (d) { return store.d[d].c > 0; }).sort().reverse();
    var tot = { c: 0, y: 0 };
    days.forEach(function (d) { tot.c += store.d[d].c; tot.y += store.d[d].y; });
    var acc = tot.c ? Math.round(tot.y / tot.c * 100) + '%' : '–';
    var tiles = [
      ['연속 학습', fmt(streak()) + '일', ''],
      ['학습한 날', fmt(days.length) + '일', ''],
      ['외운 단어', fmt(c.known), '3,000개 중'],
      ['학습 중', fmt(c.learning), '오늘 복습 ' + fmt(c.due) + '개'],
      ['넘긴 카드', fmt(tot.c), '전체 기간'],
      ['정답률', acc, '외웠어요를 누른 비율']
    ];
    els.statTiles.innerHTML = tiles.map(function (t) {
      return '<div class="tile"><span>' + t[0] + '</span><b>' + t[1] + '</b>' + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</div>';
    }).join('');
    renderHeat();

    els.recentTable.hidden = !days.length;
    els.recentEmpty.hidden = !!days.length;
    els.recentBody.innerHTML = days.slice(0, 30).map(function (d) {
      var r = store.d[d];
      return '<tr><td>' + labelDate(d) + '</td><td>' + fmt(r.c) + '</td><td>' + fmt(r.y) + '</td><td>' + fmt(r.n) + '</td><td>' + fmt(r.k) + '</td></tr>';
    }).join('');

    var wrong = WORDS.filter(function (x) { var s = store.w[x.w]; return s && s.x > 0; })
      .sort(function (a, b) { return store.w[b.w].x - store.w[a.w].x; }).slice(0, 15);
    els.wrongList.innerHTML = wrong.length ? wrong.map(function (x) {
      return '<li><span class="w" lang="en">' + esc(x.w) + '</span><span class="x">틀림 ' + store.w[x.w].x + '회</span><span class="m">' + esc(x.m) + '</span></li>';
    }).join('') : '<li class="none">아직 틀린 단어가 없어요. 모르겠어요를 누른 단어가 여기에 모여요.</li>';
    els.wrongStart.hidden = !wrong.length;

    els.optGoal.value = String(store.s.goal);
    updatePersist();
    els.aboutText.textContent = '단어 3000 버전 ' + APP_VERSION + ' · 단어 3,000개 · ' + labelDate(store.created, false) + '부터 기록 중. ' +
      '단계 구분과 뜻은 학습용으로 정리한 대략적인 기준이에요.';
  }
  function renderHeat() {
    var weeks = 17, cell = 14, gap = 3, left = 20, top = 16, t = today(), td = parseD(t);
    var dow = (td.getDay() + 6) % 7; // 월요일 = 0
    var sy = td.getFullYear(), sm = td.getMonth(), sdd = td.getDate() - dow - (weeks - 1) * 7;
    var HW = left + weeks * (cell + gap) - gap, HH = top + 7 * (cell + gap) - gap, goal = store.s.goal;
    var out = ['<svg viewBox="0 0 ' + HW + ' ' + HH + '" role="img" aria-label="최근 17주 학습 달력. 칸이 진할수록 많이 공부한 날">'];
    ['월', '', '수', '', '금', '', ''].forEach(function (l, r) {
      if (l) out.push('<text class="ax" x="' + (left - 5) + '" y="' + (top + r * (cell + gap) + cell - 3) + '" text-anchor="end">' + l + '</text>');
    });
    var months = [];
    for (var c0 = 0; c0 < weeks; c0++) months.push(new Date(sy, sm, sdd + c0 * 7).getMonth());
    for (var c = 0; c < weeks; c++) {
      var show = c === 0 ? (months[1] === months[0] && months[2] === months[0]) : months[c] !== months[c - 1];
      if (show && c < weeks - 1) out.push('<text class="ax" x="' + (left + c * (cell + gap)) + '" y="10">' + (months[c] + 1) + '월</text>');
      for (var r = 0; r < 7; r++) {
        var ds = dstr(new Date(sy, sm, sdd + c * 7 + r));
        if (ds > t) continue;
        var rec = store.d[ds];
        out.push('<rect class="h' + heatLevel(rec ? rec.c : 0, goal) + (ds === t ? ' today' : '') + (ds === heatSel ? ' sel' : '') + '" data-d="' + ds + '" x="' +
          (left + c * (cell + gap)) + '" y="' + (top + r * (cell + gap)) + '" width="' + cell + '" height="' + cell + '" rx="3"></rect>');
      }
    }
    out.push('</svg>');
    els.heatWrap.innerHTML = out.join('');
    var sd = heatSel || t, sr = store.d[sd];
    els.heatReadout.innerHTML = '<b>' + (sd === t ? '오늘' : labelDate(sd)) + '</b> <span>· ' +
      (sr && sr.c ? fmt(sr.c) + '장' + (sr.c >= goal ? ' · 목표 달성' : '') : '학습 안 함') + '</span>';
  }
  function pickHeat(e) {
    var r = e.target.closest && e.target.closest('rect[data-d]');
    if (!r) return;
    var d = r.getAttribute('data-d');
    if (d !== heatSel) { heatSel = d; renderHeat(); }
  }
  els.heatWrap.addEventListener('pointerdown', pickHeat);
  els.heatWrap.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') pickHeat(e); });
  els.optGoal.addEventListener('change', function () { store.s.goal = Number(els.optGoal.value); save(); renderStats(); });

  function updatePersist() {
    var base = '기록은 이 휴대폰(브라우저) 안에만 저장돼요. 휴대폰을 바꾸거나 앱을 지우기 전에 내보내기로 백업해 두세요.';
    els.persistText.textContent = base;
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(function (p) { if (p) els.persistText.textContent = base + ' 지금은 브라우저가 기록을 임의로 지우지 않도록 보호되고 있어요.'; }).catch(function () {});
    }
  }
  var persistAsked = false;
  function askPersist() {
    if (persistAsked || !(navigator.storage && navigator.storage.persist)) return;
    persistAsked = true;
    navigator.storage.persist().catch(function () {});
  }

  /* 백업 */
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  els.btnExport.addEventListener('click', function () {
    var json = JSON.stringify({ app: 'vocab3000', version: APP_VERSION, exported: new Date().toISOString(), data: store });
    var name = 'danguh3000-backup-' + today() + '.json';
    var blob = new Blob([json], { type: 'application/json' });
    if (coarse && navigator.canShare && typeof File === 'function') {
      try {
        var file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: '단어 3000 기록 백업' }).catch(function () {});
          return;
        }
      } catch (e) {}
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('기록 파일을 저장했어요.');
  });
  els.btnImport.addEventListener('click', function () { els.importFile.value = ''; els.importFile.click(); });
  els.importFile.addEventListener('change', function () {
    var f = els.importFile.files && els.importFile.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      var obj = null;
      try { obj = JSON.parse(String(fr.result)); } catch (e) {}
      var n = normalize(obj && obj.app === 'vocab3000' ? obj.data : obj);
      if (!n) { toast('단어 3000 기록 파일이 아니에요. 내보내기로 만든 파일을 골라 주세요.'); return; }
      var kn = Object.keys(n.w).filter(function (k) { return n.w[k].s === 'k'; }).length;
      var dn = Object.keys(n.d).filter(function (k) { return n.d[k].c > 0; }).length;
      confirmDlg('기록 불러오기', '지금 기록을 이 파일 내용으로 바꿀까요? 파일에는 외운 단어 ' + fmt(kn) + '개, 학습한 날 ' + fmt(dn) + '일이 들어 있어요.', '바꾸기', false, function () {
        store = n; save(); renderAll(); toast('기록을 불러왔어요.');
      });
    };
    fr.onerror = function () { toast('파일을 읽지 못했어요.'); };
    fr.readAsText(f);
  });
  els.btnReset.addEventListener('click', function () {
    confirmDlg('모든 기록 지우기', '외운 단어, 복습 일정, 날짜별 기록이 모두 지워지고 되돌릴 수 없어요. 먼저 내보내기로 백업해 두는 걸 권해요.', '모두 지우기', true, function () {
      var s = store.s; store = freshStore(); store.s = s; save(); renderAll(); toast('기록을 모두 지웠어요.');
    });
  });

  /* ---------- 카드 학습 ---------- */
  var S = null, busy = false, flipped = false, drag = null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!canSpeak) els.sSay.hidden = true;

  function sizeFor(n) { return store.s.size || n; }
  function startSession(kind, tier) {
    if (!WORDS.length) return;
    var src = deckSource(kind, tier);
    if (!src.length) { toast('지금 볼 카드가 없어요.'); return; }
    if (kind !== 'wrong' && store.s.shuffle) shuffleArr(src);
    S = { kind: kind, tier: tier, title: deckTitle(kind, tier), cards: src.slice(0, sizeFor(src.length)), at: 0, missed: [], tally: { y: 0, n: 0 }, undo: [], seen: new Set(), practice: kind === 'today' };
    if (location.hash === '#session') showSession(); else location.hash = 'session';
  }
  function showSession() {
    els.session.hidden = false;
    document.documentElement.classList.add('locked');
    showCard();
    try { els.card.focus({ preventScroll: true }); } catch (e) {}
    askPersist();
  }
  function hideSession() {
    els.session.hidden = true;
    document.documentElement.classList.remove('locked');
    if (canSpeak) try { window.speechSynthesis.cancel(); } catch (e) {}
    S = null;
  }
  function endSession() { if (location.hash === '#session') history.back(); else { hideSession(); renderAll(); } }

  /* 예문: sentences.json = { 단어: [[영어, 한국어], ...] }. 영어 문장에서 *별표*로 감싼 부분이 그 단어라 굵게 보여 준다.
     해석은 처음엔 숨겨 두고, 문장을 누르면 펼친다. */
  function exHTML(x) {
    var list = EX[x.w];
    if (!list || !list.length) return '';
    return '<div class="f-ex"><div class="f-ex-h"><b>예문</b><span>문장을 누르면 해석이 보여요</span></div><ol>' + list.map(function (p) {
      return '<li><button type="button" class="ex" aria-expanded="false">' +
        '<span class="ex-en" lang="en">' + esc(p[0]).replace(/\*([^*]+)\*/g, '<b>$1</b>') + '</span>' +
        '<span class="ex-ko" hidden>' + esc(p[1]) + '</span></button></li>';
    }).join('') + '</ol></div>';
  }
  function toggleEx(b) {
    var open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    b.querySelector('.ex-ko').hidden = !open;
  }
  function faceHTML(x, side) {
    var s = store.w[x.w];
    var meta = '<div class="f-meta"><span class="tier t' + x.t + '">' + TIER_NAME[x.t] + '</span><span class="pos">' + esc(x.p) + '</span>' +
      (s && s.s === 'l' ? '<span class="st l">복습 ' + s.b + '/5</span>' : '') + '</div>';
    var mean = '<div class="f-mean">' + esc(x.m) + '</div>';
    function word(size) { return '<div class="f-word" lang="en" style="font-size:' + size + 'px">' + esc(x.w) + '</div>'; }
    if (side === 'front') {
      return meta + (store.s.reverse ? mean : word(wordSize(x.w))) + '<div class="f-hint">눌러서 ' + (store.s.reverse ? '단어' : '뜻') + ' 보기</div>';
    }
    var ex = exHTML(x);
    return meta + word(Math.min(ex ? 28 : 32, wordSize(x.w))) + mean + ex;
  }
  function renderBack(x) {
    els.cardBack.innerHTML = faceHTML(x, 'back');
    els.cardBack.classList.toggle('has-ex', !!EX[x.w]);
  }
  function setFlip(on) {
    flipped = on;
    els.card.classList.toggle('flipped', on);
    els.cardFront.setAttribute('aria-hidden', String(on));
    els.cardBack.setAttribute('aria-hidden', String(!on));
  }
  function resetCardPos() {
    els.card.style.transition = 'none';
    els.card.style.transform = '';
    els.card.style.opacity = '';
    els.stampYes.style.opacity = '0';
    els.stampNo.style.opacity = '0';
    void els.card.offsetWidth;
    els.card.style.transition = '';
  }
  function updateSessionBar() {
    var n = S.cards.length, rec = store.d[today()];
    els.sTitle.textContent = S.title;
    els.sCount.textContent = fmt(Math.min(S.at + 1, n)) + ' / ' + fmt(n);
    els.sTally.textContent = '외움 ' + fmt(S.tally.y) + ' · 모름 ' + fmt(S.tally.n);
    els.sToday.textContent = '오늘 ' + fmt(rec ? rec.c : 0) + ' / ' + fmt(store.s.goal) + '장';
    els.sMeter.style.width = (n ? S.at / n * 100 : 0).toFixed(1) + '%';
    els.sUndo.disabled = !S.undo.length;
    els.sHint.textContent = S.practice
      ? '연습 중 · 여기서 맞혀도 복습 일정은 그대로예요'
      : '카드를 누르면 뒤집혀요 · 오른쪽으로 밀면 외움, 왼쪽으로 밀면 모름';
  }
  function showCard() {
    if (!S) return;
    resetCardPos();
    var done = S.at >= S.cards.length;
    els.card.hidden = done; els.sDone.hidden = !done;
    els.sYes.disabled = done; els.sNo.disabled = done;
    updateSessionBar();
    if (done) { renderDone(); return; }
    els.card.classList.add('no-anim');
    setFlip(false);
    var x = S.cards[S.at];
    els.cardFront.innerHTML = faceHTML(x, 'front');
    renderBack(x);
    void els.card.offsetWidth;
    els.card.classList.remove('no-anim');
    if (!reduceMotion) { els.card.classList.remove('enter'); void els.card.offsetWidth; els.card.classList.add('enter'); }
    if (store.s.autoSpeak && !store.s.reverse) say(x.w);
  }
  function remaining() { return deckSource(S.kind, S.tier).filter(function (x) { return !S.seen.has(x.w); }); }
  function renderDone() {
    var rest = remaining().length, rec = store.d[today()] || { c: 0 }, goal = store.s.goal, btns = [];
    var h = S.tally.n === 0 ? '한 묶음 끝, 전부 외웠어요' : '한 묶음 끝';
    var p = '외움 ' + fmt(S.tally.y) + '개 · 모름 ' + fmt(S.tally.n) + '개<br>오늘 ' + fmt(rec.c) + ' / ' + fmt(goal) + '장' + (rec.c >= goal ? ' · 목표 달성' : '') +
      (S.practice ? '<br>연습이라 복습 일정은 바뀌지 않았어요' : '');
    if (S.missed.length) btns.push('<button type="button" class="act yes" data-done="missed">모른 단어 ' + fmt(S.missed.length) + '개 다시</button>');
    if (rest) btns.push('<button type="button" class="act ' + (S.missed.length ? 'no' : 'yes') + '" data-done="next">다음 ' + fmt(Math.min(sizeFor(rest), rest)) + '개 계속</button>');
    btns.push('<button type="button" class="link" data-done="close">끝내기</button>');
    els.sDone.innerHTML = '<h2>' + h + '</h2><p>' + p + '</p><div class="done-acts">' + btns.join('') + '</div>';
    var first = els.sDone.querySelector('button');
    if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
  }
  function newRound(cards, title, practice) {
    S.cards = cards; S.at = 0; S.missed = []; S.tally = { y: 0, n: 0 }; S.undo = []; S.title = title; S.practice = !!practice;
    showCard();
    try { els.card.focus({ preventScroll: true }); } catch (e) {}
  }
  els.sDone.addEventListener('click', function (e) {
    var b = e.target.closest('[data-done]'); if (!b || !S) return;
    var a = b.dataset.done;
    if (a === 'missed') newRound(shuffleArr(S.missed.slice()), '모른 단어 다시', true);
    else if (a === 'next') {
      var src = remaining();
      if (S.kind !== 'wrong' && store.s.shuffle) shuffleArr(src);
      newRound(src.slice(0, sizeFor(src.length)), deckTitle(S.kind, S.tier), S.kind === 'today');
    } else endSession();
  });

  function flyOut(dir, done) {
    if (reduceMotion) { done(); return; }
    busy = true;
    els.card.classList.remove('dragging');
    els.card.style.transition = 'transform .24s ease-in, opacity .24s ease-in';
    els.card.style.transform = 'translateX(' + (dir * 120) + '%) rotate(' + (dir * 14) + 'deg)';
    els.card.style.opacity = '0';
    (dir > 0 ? els.stampYes : els.stampNo).style.opacity = '1';
    setTimeout(function () { busy = false; done(); }, 240);
  }
  function decide(yes) {
    if (!S || busy || S.at >= S.cards.length) return;
    var x = S.cards[S.at], u = answer(x, yes, S.practice);
    u.yes = yes; u.at = S.at;
    S.undo.push(u); S.seen.add(x.w);
    if (yes) S.tally.y++; else { S.tally.n++; S.missed.push(x); }
    flyOut(yes ? 1 : -1, function () { if (S) { S.at++; showCard(); } });
  }
  function undoLast() {
    if (!S || busy) return;
    var u = S.undo.pop(); if (!u) return;
    revert(u);
    S.at = u.at; S.seen.delete(u.w);
    if (u.yes) S.tally.y--; else { S.tally.n--; S.missed.pop(); }
    showCard();
    try { els.card.focus({ preventScroll: true }); } catch (e) {}
  }

  els.card.addEventListener('pointerdown', function (e) {
    if (busy || !S || e.target.closest('.say')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // 예문 위에서 시작해도 스와이프는 그대로 되고, 움직이지 않고 떼면 카드 대신 그 예문의 해석을 펼친다
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, moved: false, ex: e.target.closest('.ex') };
    try { els.card.setPointerCapture(e.pointerId); } catch (err) {}
  });
  els.card.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    var dy = e.clientY - drag.y;
    if (!drag.moved && (Math.abs(drag.dx) > 8 || Math.abs(dy) > 8)) { drag.moved = true; els.card.classList.add('dragging'); }
    if (drag.moved) {
      els.card.style.transform = 'translateX(' + drag.dx + 'px) rotate(' + (drag.dx / 18) + 'deg)';
      var p = Math.min(1, Math.abs(drag.dx) / 100);
      els.stampYes.style.opacity = drag.dx > 0 ? String(p) : '0';
      els.stampNo.style.opacity = drag.dx < 0 ? String(p) : '0';
    }
  });
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    els.card.classList.remove('dragging');
    if (!d.moved) { if (!cancelled) { if (d.ex) toggleEx(d.ex); else setFlip(!flipped); } return; }
    if (!cancelled && Math.abs(d.dx) > 90) { decide(d.dx > 0); return; }
    els.card.style.transform = '';
    els.stampYes.style.opacity = '0';
    els.stampNo.style.opacity = '0';
  }
  els.card.addEventListener('pointerup', function (e) { endDrag(e, false); });
  els.card.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  // 키보드(Enter·Space)로 예문 버튼을 누른 경우. 손가락·마우스 클릭은 위 endDrag에서 이미 처리했으니(detail > 0) 건너뛴다.
  els.cardBack.addEventListener('click', function (e) {
    var b = e.target.closest('.ex');
    if (b && e.detail === 0) toggleEx(b);
  });
  els.sYes.addEventListener('click', function () { decide(true); });
  els.sNo.addEventListener('click', function () { decide(false); });
  els.sUndo.addEventListener('click', undoLast);
  els.sClose.addEventListener('click', endSession);
  els.sSay.addEventListener('click', function () { if (S && S.at < S.cards.length) say(S.cards[S.at].w); });

  document.addEventListener('keydown', function (e) {
    if (!els.dlg.hidden) { if (e.key === 'Escape') closeDlg(false); return; }
    if (els.session.hidden || !S) return;
    var onButton = e.target && e.target.closest && e.target.closest('button');
    if (e.key === 'Escape') { e.preventDefault(); endSession(); }
    else if ((e.key === ' ' || e.key === 'Enter') && !onButton) { if (S.at < S.cards.length) { e.preventDefault(); setFlip(!flipped); } }
    else if (e.key === 'ArrowRight') { e.preventDefault(); decide(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); decide(false); }
    else if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') { e.preventDefault(); undoLast(); }
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-kind]');
    if (!b || b.disabled) return;
    startSession(b.dataset.kind, Number(b.dataset.tier || 0));
  });

  /* ---------- 화면 전환 ---------- */
  var currentView = 'home';
  function renderAppbar() {
    var n = streak();
    els.streakPill.hidden = !n;
    els.streakPill.textContent = '연속 ' + fmt(n) + '일';
  }
  function renderView(v) {
    if (!WORDS.length) return;
    if (v === 'home') renderHome(); else if (v === 'study') renderStudy(); else if (v === 'words') renderWords(); else renderStats();
  }
  function renderAll() { renderView(currentView); renderAppbar(); }
  function showView(v) {
    currentView = v;
    VIEWS.forEach(function (k) { viewEls[k].hidden = k !== v; });
    tabs.forEach(function (b) { if (b.dataset.view === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    els.viewTitle.textContent = VIEW_TITLE[v];
    renderAll();
    window.scrollTo(0, 0);
  }
  function route() {
    var h = location.hash.replace('#', '');
    if (h === 'session') {
      if (S) { if (els.session.hidden) showSession(); }
      else { history.replaceState(null, '', '#' + currentView); showView(currentView); }
      return;
    }
    if (!els.session.hidden) hideSession();
    showView(VIEWS.indexOf(h) !== -1 ? h : 'home');
  }
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.dataset.view;
      history.replaceState(null, '', '#' + v);
      showView(v);
    });
  });
  window.addEventListener('hashchange', route);

  var renderedDay = today();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || today() === renderedDay) return;
    renderedDay = today();
    if (els.session.hidden) renderAll();
  });

  /* ---------- 설치 안내 ---------- */
  var deferredPrompt = null;
  var standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true);
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function installHidden() { try { return localStorage.getItem(INSTALL_KEY) === '1'; } catch (e) { return false; } }
  function renderInstall() {
    if (standalone || installHidden()) { els.install.hidden = true; return; }
    if (isIOS) els.installText.textContent = 'Safari 아래쪽의 공유 버튼을 누르고 “홈 화면에 추가”를 고르면 앱처럼 열리고, 인터넷이 없어도 공부할 수 있어요.';
    else if (deferredPrompt) els.installText.textContent = '설치하면 홈 화면 아이콘으로 바로 열리고, 인터넷이 없어도 공부할 수 있어요.';
    else els.installText.textContent = '브라우저 메뉴(⋮)에서 “홈 화면에 추가” 또는 “앱 설치”를 누르면 앱처럼 쓸 수 있어요.';
    els.installBtn.hidden = !deferredPrompt;
    els.install.hidden = false;
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; renderInstall(); });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; els.install.hidden = true; toast('홈 화면에 설치했어요.'); });
  els.installBtn.addEventListener('click', function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () { deferredPrompt = null; renderInstall(); }).catch(function () {});
  });
  els.installClose.addEventListener('click', function () {
    try { localStorage.setItem(INSTALL_KEY, '1'); } catch (e) {}
    els.install.hidden = true;
  });

  /* ---------- 시작 ---------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // 새 버전이 설치되면, 학습 중이 아닐 때 바로 새로 고쳐 새 버전을 보여 준다
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (hadController && els.session.hidden && els.dlg.hidden) location.reload();
    });
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  renderInstall();
  // 예문은 단어 목록보다 커서 앱을 먼저 띄운 뒤 따로 받는다. 못 받아도 카드는 예문 없이 그대로 쓸 수 있다.
  function loadExamples() {
    fetch('sentences.json')
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (data) {
        Object.keys(data).forEach(function (k) { EX[k] = data[k]; });
        if (S && S.at < S.cards.length) renderBack(S.cards[S.at]);
      })
      .catch(function () {});
  }
  fetch('words.json')
    .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(function (rows) {
      WORDS = rows.map(function (r, i) { return { w: r[0], p: r[1], m: r[2], t: r[3], i: i, lw: r[0].toLowerCase() }; });
      ALPHA = WORDS.slice().sort(function (a, b) { return a.lw < b.lw ? -1 : a.lw > b.lw ? 1 : (a.w < b.w ? -1 : 1); });
      var h = location.hash.replace('#', '');
      if (VIEWS.indexOf(h) === -1) history.replaceState(null, '', '#home');
      route();
      loadExamples();
    })
    .catch(function () {
      els.reviewBox.innerHTML = '<div class="panel quiet"><b>단어 목록을 불러오지 못했어요</b><span>인터넷에 연결한 뒤 앱을 다시 열어 주세요. 한 번 열고 나면 그다음부터는 인터넷 없이도 돼요.</span></div>';
    });
})();
