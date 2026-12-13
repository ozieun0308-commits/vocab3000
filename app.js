/* 단어 3000 — 영어 필수 3,000단어 카드 학습 앱. 모든 기록은 이 기기의 localStorage에만 저장된다. */
(function () {
  'use strict';

  var APP_VERSION = '1.3.0';
  var STORE_KEY = 'vocab3000-app';
  var INSTALL_KEY = 'vocab3000-install-hidden';
  var TIER_NAME = { 1: '기초', 2: '중급', 3: '심화' };
  var TIER_LABEL = { 0: '전체', 1: '1단계 기초', 2: '2단계 중급', 3: '3단계 심화' };
  var POS_FULL = { '명': '명사', '동': '동사', '형': '형용사', '부': '부사', '전': '전치사', '접': '접속사', '대': '대명사', '한': '한정사', '조': '조동사', '감': '감탄사', '수': '수사' };
  var INTERVAL = [0, 1, 2, 4, 7, 15]; // 복습 단계(1~5)별 다음 복습까지의 날 수
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var VIEWS = ['home', 'study', 'speak', 'words', 'stats'];
  var VIEW_TITLE = { home: '오늘', study: '카드', speak: '회화', words: '단어장', stats: '기록' };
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
     d[날짜] = { c: 넘긴 카드, y: 외웠어요, n: 모르겠어요, k: 새로 외운 단어 }
     p[표현 id], pd[날짜]: 회화 표현 기록. 형식은 w, d와 같고, 단어 기록·하루 목표와는 따로 센다. */
  function defaults() { return { goal: 30, size: 20, shuffle: true, reverse: false, autoSpeak: false, pEn: false, pSpeak: true, micOk: false }; }
  function freshStore() { return { v: 1, created: today(), w: dict(), d: dict(), p: dict(), pd: dict(), s: defaults() }; }
  function cleanWord(x) {
    var o = { s: x.s, n: num(x.n), x: num(x.x) };
    if (isDate(x.t)) o.t = x.t;
    if (isDate(x.xd)) o.xd = x.xd;
    if (x.s === 'l') { o.b = Math.min(5, Math.max(1, num(x.b) || 1)); o.due = isDate(x.due) ? x.due : today(); }
    return o;
  }
  function normalize(d) {
    if (!d || typeof d !== 'object' || d.v !== 1) return null;
    var out = { v: 1, created: isDate(d.created) ? d.created : today(), w: dict(), d: dict(), p: dict(), pd: dict(), s: defaults() };
    // 회화 기록(p, pd)이 없는 예전 기록·백업 파일도 그대로 불러온다
    ['w', 'p'].forEach(function (m) {
      if (d[m] && typeof d[m] === 'object') Object.keys(d[m]).forEach(function (k) {
        var x = d[m][k];
        if (k !== '__proto__' && x && typeof x === 'object' && (x.s === 'k' || x.s === 'l')) out[m][k] = cleanWord(x);
      });
    });
    ['d', 'pd'].forEach(function (m) {
      if (d[m] && typeof d[m] === 'object') Object.keys(d[m]).forEach(function (k) {
        var r = d[m][k];
        if (isDate(k) && r && typeof r === 'object') out[m][k] = { c: num(r.c), y: num(r.y), n: num(r.n), k: num(r.k) };
      });
    });
    var s = d.s && typeof d.s === 'object' ? d.s : {};
    if (GOALS.indexOf(s.goal) !== -1) out.s.goal = s.goal;
    if (SIZES.indexOf(s.size) !== -1) out.s.size = s.size;
    ['shuffle', 'reverse', 'autoSpeak', 'pEn', 'pSpeak', 'micOk'].forEach(function (key) { if (typeof s[key] === 'boolean') out.s[key] = s[key]; });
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
  function dayRec(days, day) { return days[day] || (days[day] = { c: 0, y: 0, n: 0, k: 0 }); }

  /* 카드 한 장의 기록 위치. 단어(mode 'w')는 w·d, 회화 표현(mode 'p')은 p·pd에 쓴다. */
  function recsOf(mode) { return mode === 'p' ? store.p : store.w; }
  function daysOf(mode) { return mode === 'p' ? store.pd : store.d; }
  function keyOf(x) { return x.id || x.w; }
  function sayText(x) { return x.plain || x.w; }

  /* ---------- 단어 데이터 ---------- */
  var WORDS = [], ALPHA = [], EX = dict();

  /* ---------- 회화 데이터 ----------
     speaking.json = [{ id, ko, en, phrases: [[표현 id, 영어, 한국어, 언제 쓰는지], ...] }, ...]
     영어 문장에서 *별표*로 감싼 부분이 외울 핵심 표현이라 굵게 보여 준다. */
  var SITS = [], PHR = [], phrasesFailed = false;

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
  function pCounts() {
    var t = today(), r = { due: 0, todayMissed: 0, sit: [] };
    SITS.forEach(function (st) {
      var c = { k: 0, l: 0, n: 0, tot: st.items.length };
      st.items.forEach(function (x) {
        var s = store.p[x.id];
        if (!s) { c.n++; return; }
        if (s.s === 'k') c.k++; else { c.l++; if (s.due <= t) r.due++; }
        if (missedToday(s, t)) r.todayMissed++;
      });
      r.sit.push(c);
    });
    return r;
  }
  function nextDue(recs) {
    var t = today(), best = null, cnt = 0;
    Object.keys(recs).forEach(function (k) {
      var s = recs[k];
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

  function dueFirst(recs) {
    return function (a, b) { var sa = recs[keyOf(a)], sb = recs[keyOf(b)]; return sa.due < sb.due ? -1 : sa.due > sb.due ? 1 : sa.b - sb.b; };
  }
  /* 카드 묶음. 'p-'로 시작하면 회화 표현 묶음이고, tier 자리에 상황 번호(SITS의 index)가 온다. */
  function isPhraseKind(kind) { return kind.indexOf('p-') === 0; }
  function isPractice(kind) { return kind === 'today' || kind === 'p-today' || kind === 'p-again'; }
  function deckSource(kind, tier) {
    var t = today();
    if (kind === 'p-review') return PHR.filter(function (x) { var s = store.p[x.id]; return s && s.s === 'l' && s.due <= t; }).sort(dueFirst(store.p));
    if (kind === 'p-today') return PHR.filter(function (x) { return missedToday(store.p[x.id], t); });
    if (kind === 'p-new') return SITS[tier] ? SITS[tier].items.filter(function (x) { return !store.p[x.id]; }) : [];
    if (kind === 'p-again') return SITS[tier] ? SITS[tier].items.slice() : [];
    if (kind === 'today') return WORDS.filter(function (x) { return missedToday(store.w[x.w], t); });
    if (kind === 'review') {
      return WORDS.filter(function (x) { var s = store.w[x.w]; return s && s.s === 'l' && s.due <= t; }).sort(dueFirst(store.w));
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
    if (kind === 'p-new') return SITS[tier].ko;
    if (kind === 'p-again') return SITS[tier].ko + ' 다시 연습';
    return { review: '오늘의 복습', today: '오늘 모른 단어 다시', wrong: '오답 노트', known: '외운 단어 다시 보기',
      'p-review': '회화 복습', 'p-today': '오늘 모른 표현 다시' }[kind] || '';
  }
  /* 섞는 순서: 단어는 카드 설정을 따른다. 새 표현은 상황의 흐름대로 두고, 복습·다시 연습만 섞는다. */
  function orderDeck(kind, src) {
    if (isPhraseKind(kind)) { if (kind !== 'p-new') shuffleArr(src); }
    else if (kind !== 'wrong' && store.s.shuffle) shuffleArr(src);
    return src;
  }

  /* 카드 한 장에 답했을 때 기록을 바꾸고, 되돌리기용 이전 상태를 돌려준다 */
  function answer(x, yes, practice, mode) {
    var t = today(), recs = recsOf(mode), days = daysOf(mode), key = keyOf(x);
    var prevW = recs[key] ? JSON.parse(JSON.stringify(recs[key])) : null;
    var prevD = days[t] ? JSON.parse(JSON.stringify(days[t])) : null;
    var s = recs[key] || { s: 'n', n: 0, x: 0 };
    var day = dayRec(days, t);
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
    recs[key] = s;
    save();
    return { m: mode, w: key, prevW: prevW, day: t, prevD: prevD };
  }
  function revert(u) {
    var recs = recsOf(u.m), days = daysOf(u.m);
    if (u.prevW) recs[u.w] = u.prevW; else delete recs[u.w];
    if (u.prevD) days[u.day] = u.prevD; else delete days[u.day];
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
    'pReviewBox', 'sitDecks', 'optPEn', 'optPSpeak', 'rowPSpeak',
    'wq', 'wTiers', 'wFilters', 'wCount', 'wList', 'wMore', 'statTiles', 'heatWrap', 'heatReadout', 'recentTable', 'recentBody', 'recentEmpty',
    'wrongList', 'wrongStart', 'optGoal', 'persistText', 'btnExport', 'btnImport', 'importFile', 'btnReset', 'aboutText',
    'session', 'sClose', 'sTitle', 'sCount', 'sUndo', 'sTally', 'sToday', 'sMeter', 'card', 'cardFront', 'cardBack', 'sSay', 'stampYes', 'stampNo',
    'sDone', 'sMic', 'sMicText', 'sNo', 'sYes', 'sHint', 'dlg', 'dlgTitle', 'dlgText', 'dlgCancel', 'dlgOk', 'toast'].forEach(function (id) { els[id] = $(id); });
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

  /* ---------- 말해서 확인: 말한 문장과 정답 비교 ----------
     음성인식이 돌려준 글자와 정답 영어를 단어 단위로 맞춰 본다. 축약형(I'm ↔ I am), 숫자(3 ↔ three),
     문장부호·대소문자 차이는 같은 말로 본다. 순서를 지키며 가장 많이 맞는 단어를 찾는다(LCS). */
  var NUM_WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  function speechTokens(text) {
    var t = (' ' + String(text).toLowerCase() + ' ').replace(/[’‘]/g, "'").replace(/[-–—\/]/g, ' ')
      .replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not')
      .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would')
      .replace(/\b(it|that|what|here|there|she|he|how|who)'s\b/g, '$1 is').replace(/\blet's\b/g, 'let us');
    return t.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean).map(function (w) {
      return /^\d+$/.test(w) && Number(w) < NUM_WORD.length ? NUM_WORD[Number(w)] : w;
    });
  }
  function lcsHits(a, b) {
    var n = a.length, m = b.length, L = [], i, j;
    for (i = 0; i <= n; i++) { L.push([]); for (j = 0; j <= m; j++) L[i][j] = 0; }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var hit = [];
    for (i = 0, j = 0; i < n && j < m;) {
      if (a[i] === b[j]) { hit[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    }
    return hit;
  }
  /* 결과: { id, text: 들린 말, ok: 맞은 단어 수, total: 정답 단어 수, miss: 빠진 단어(정답 문장에 쓰인 모양 그대로) } */
  function compareSpeech(x, text) {
    var surface = x.plain.split(/\s+/), target = [], owner = [];
    surface.forEach(function (w, i) { speechTokens(w).forEach(function (t) { target.push(t); owner.push(i); }); });
    var hit = lcsHits(target, speechTokens(text)), bad = {}, ok = 0;
    target.forEach(function (t, k) { if (hit[k]) ok++; else bad[owner[k]] = true; });
    var miss = surface.filter(function (w, i) { return bad[i]; }).map(function (w) { return w.replace(/[.,!?;:]+$/, ''); });
    return { id: x.id, text: String(text).trim(), ok: ok, total: target.length, miss: miss };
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
      var nd = nextDue(store.w);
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

  /* ---------- 회화 탭 ---------- */
  function renderSpeak() {
    setSwitch(els.optPEn, store.s.pEn);
    setSwitch(els.optPSpeak, store.s.pSpeak);
    els.rowPSpeak.hidden = !canSpeak;
    if (!SITS.length) {
      els.pReviewBox.innerHTML = phrasesFailed
        ? '<div class="panel quiet"><b>회화 표현을 불러오지 못했어요</b><span>인터넷에 연결한 뒤 앱을 다시 열어 주세요.</span></div>'
        : '<div class="panel quiet"><b>회화 표현을 불러오는 중이에요</b></div>';
      els.sitDecks.innerHTML = '';
      return;
    }
    var c = pCounts(), box = [];
    if (c.due > 0) {
      box.push('<button type="button" class="btn primary block big" data-kind="p-review" data-tier="0">오늘 복습할 표현 ' + fmt(c.due) + '개 시작</button>');
    } else {
      var nd = nextDue(store.p);
      box.push('<div class="panel quiet"><b>오늘 복습할 표현이 없어요</b><span>' +
        (nd ? '다음 복습은 ' + labelDate(nd.date) + ', ' + fmt(nd.count) + '개예요.' : '모르겠어요를 누른 표현은 다음 날부터 여기에 나와요.') + '</span></div>');
    }
    if (c.todayMissed > 0) {
      box.push('<button type="button" class="btn block miss" data-kind="p-today" data-tier="0">오늘 모른 표현 ' + fmt(c.todayMissed) + '개 다시 보기</button>');
    }
    els.pReviewBox.innerHTML = box.join('');
    // 새 표현이 남은 상황은 새 표현부터, 모두 시작한 상황은 전체를 다시 연습한다(연습이라 복습 일정은 그대로)
    els.sitDecks.innerHTML = SITS.map(function (st, i) {
      var sc = c.sit[i];
      return deckHTML({ kind: sc.n ? 'p-new' : 'p-again', tier: i, cls: 't0', title: st.ko, count: sc.n ? '새 표현 ' + fmt(sc.n) : '다시 연습',
        bar: sc.tot ? sc.k / sc.tot : 0, meta: st.en + ' · 외움 ' + fmt(sc.k) + ' · 학습 중 ' + fmt(sc.l) + ' / ' + fmt(sc.tot) });
    }).join('');
  }
  bindSwitch(els.optPEn, 'pEn');
  bindSwitch(els.optPSpeak, 'pSpeak');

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
      var pk = Object.keys(n.p).filter(function (k) { return n.p[k].s === 'k'; }).length;
      confirmDlg('기록 불러오기', '지금 기록을 이 파일 내용으로 바꿀까요? 파일에는 외운 단어 ' + fmt(kn) + '개' + (pk ? ', 외운 표현 ' + fmt(pk) + '개' : '') +
        ', 학습한 날 ' + fmt(dn) + '일이 들어 있어요.', '바꾸기', false, function () {
        store = n; save(); renderAll(); toast('기록을 불러왔어요.');
      });
    };
    fr.onerror = function () { toast('파일을 읽지 못했어요.'); };
    fr.readAsText(f);
  });
  els.btnReset.addEventListener('click', function () {
    confirmDlg('모든 기록 지우기', '외운 단어와 회화 표현, 복습 일정, 날짜별 기록이 모두 지워지고 되돌릴 수 없어요. 먼저 내보내기로 백업해 두는 걸 권해요.', '모두 지우기', true, function () {
      var s = store.s; store = freshStore(); store.s = s; save(); renderAll(); toast('기록을 모두 지웠어요.');
    });
  });

  /* ---------- 카드 학습 ---------- */
  var S = null, busy = false, flipped = false, drag = null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!canSpeak) els.sSay.hidden = true;

  function sizeFor(n) { return store.s.size || n; }
  function startSession(kind, tier) {
    var phrase = isPhraseKind(kind);
    if (phrase ? !PHR.length : !WORDS.length) return;
    var src = orderDeck(kind, deckSource(kind, tier));
    if (!src.length) { toast('지금 볼 카드가 없어요.'); return; }
    S = { mode: phrase ? 'p' : 'w', kind: kind, tier: tier, title: deckTitle(kind, tier), cards: src.slice(0, sizeFor(src.length)), at: 0, missed: [], tally: { y: 0, n: 0 }, undo: [], seen: new Set(), practice: isPractice(kind) };
    if (location.hash === '#session') showSession(); else location.hash = 'session';
  }
  function noun() { return S && S.mode === 'p' ? '표현' : '단어'; }
  function showSession() {
    els.card.setAttribute('aria-label', noun() + ' 카드. 누르면 뒤집혀요');
    els.session.hidden = false;
    document.documentElement.classList.add('locked');
    showCard();
    try { els.card.focus({ preventScroll: true }); } catch (e) {}
    askPersist();
  }
  function hideSession() {
    stopListening(); heard = null;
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
  /* 회화 표현 카드. 기본은 앞면에 한국어(영어로 말해 보기), 영어 먼저 보기를 켜면 앞면에 영어(듣고 따라 말하기). */
  function enHTML(x) { return '<div class="f-en" lang="en">' + esc(x.en).replace(/\*([^*]+)\*/g, '<b>$1</b>') + '</div>'; }
  function phraseFace(x, side) {
    var s = store.p[x.id];
    var meta = '<div class="f-meta"><span class="tier t0">' + esc(SITS[x.sit].ko) + '</span>' +
      (s && s.s === 'l' ? '<span class="st l">복습 ' + s.b + '/5</span>' : '') + '</div>';
    var tip = '<div class="f-tip"><b>언제</b>' + esc(x.tip) + '</div>';
    if (side === 'front') {
      return meta + (store.s.pEn ? enHTML(x) : '<div class="f-ko">' + esc(x.ko) + '</div>') + tip +
        '<div class="f-hint">' + (store.s.pEn ? '듣고 따라 말한 뒤 눌러서 뜻 보기' : '영어로 말해 본 뒤 눌러서 확인') + '</div>';
    }
    // 말해서 확인 결과가 있으면 "언제" 대신 결과를 보여 준다(언제는 앞면에서 이미 봤다)
    var h = heard && heard.id === x.id ? heard : null;
    return meta + enHTML(x) + '<div class="f-ko sub">' + esc(x.ko) + '</div>' + (h ? heardHTML(h) : tip);
  }
  function heardHTML(h) {
    var rate = h.total ? h.ok / h.total : 0;
    var verdict = rate === 1 ? '정확해요' : rate >= 0.8 ? '거의 맞았어요' : '발음을 듣고 다시 말해 보세요';
    var miss = h.miss.slice(0, 8).join(', ') + (h.miss.length > 8 ? ' …' : '');
    return '<div class="f-heard' + (rate >= 0.8 ? ' good' : '') + '">' +
      '<div class="f-heard-h"><b>' + verdict + '</b><span>맞은 단어 ' + fmt(h.ok) + ' / ' + fmt(h.total) + '</span></div>' +
      (h.miss.length ? '<div class="f-heard-row"><span>빠진 단어</span><span lang="en">' + esc(miss) + '</span></div>' : '') +
      '<div class="f-heard-row"><span>들린 말</span><span lang="en">' + esc(h.text) + '</span></div></div>';
  }
  function faceHTML(x, side) {
    if (x.id) return phraseFace(x, side);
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
    els.cardBack.classList.toggle('has-ex', !x.id && !!EX[x.w]);
    els.cardBack.classList.toggle('has-heard', !!(x.id && heard && heard.id === x.id));
  }
  function setFlip(on) {
    flipped = on;
    els.card.classList.toggle('flipped', on);
    els.cardFront.setAttribute('aria-hidden', String(on));
    els.cardBack.setAttribute('aria-hidden', String(!on));
  }
  /* 손으로 뒤집을 때. 한국어 먼저 보는 회화 카드는 뒤집어 영어가 보이면 바로 읽어 준다. */
  function flipCard() {
    setFlip(!flipped);
    if (flipped && S && S.mode === 'p' && S.at < S.cards.length && store.s.pSpeak && !store.s.pEn) say(S.cards[S.at].plain);
  }

  /* ---------- 말해서 확인: 음성인식 ----------
     브라우저의 Web Speech API로 말한 영어를 글자로 받아 정답과 비교하고, 카드를 뒤집어 결과를 보여 준다.
     Chrome·Safari 등에서만 되고 인터넷이 필요하다. 소리는 글자로 바꾸기 위해 브라우저 제공사 서버로 보내질 수 있어서
     처음 한 번은 안내하고 동의를 받는다. 지원하지 않는 브라우저에서는 버튼을 숨기고, 카드 연습은 그대로 쓴다. */
  function SRClass() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
  var listener = null, heard = null; // 지금 듣고 있는 인식기, 지금 카드의 비교 결과
  var MIC_ERROR = {
    'not-allowed': '마이크 사용이 허용되지 않았어요. 브라우저 설정에서 이 사이트의 마이크를 허용해 주세요.',
    'service-not-allowed': '이 브라우저에서는 음성인식을 쓸 수 없어요.',
    'no-speech': '말소리가 들리지 않았어요. 버튼을 다시 누르고 말해 보세요.',
    'audio-capture': '마이크를 찾지 못했어요.',
    'network': '음성인식에는 인터넷 연결이 필요해요.'
  };
  function setMic(on) {
    els.sMic.classList.toggle('on', on);
    els.sMic.setAttribute('aria-pressed', String(on));
    els.sMicText.textContent = on ? '듣고 있어요 · 누르면 멈춤' : '말해서 확인';
  }
  function stopListening() {
    if (!listener) return;
    var r = listener; listener = null;
    try { r.abort(); } catch (e) {}
    setMic(false);
  }
  function listen() {
    if (!S || S.mode !== 'p' || S.at >= S.cards.length || busy) return;
    if (listener) { try { listener.stop(); } catch (e) {} return; } // 듣는 중에 다시 누르면 지금까지 말한 것으로 끝낸다
    var SR = SRClass();
    if (!SR) return;
    if (navigator.onLine === false) { toast('말해서 확인은 인터넷에 연결되어 있을 때만 쓸 수 있어요.'); return; }
    if (!store.s.micOk) {
      confirmDlg('말해서 확인', '영어로 말하면 글자로 받아 적어 정답과 비교해요. 음성인식은 인터넷이 필요하고, 말한 소리는 글자로 바꾸기 위해 ' +
        '브라우저 제공사(Google, Apple 등)의 서버로 보내질 수 있어요. 학습 기록은 보내지 않아요.', '시작', false, function () {
        store.s.micOk = true; save(); listen();
      });
      return;
    }
    var x = S.cards[S.at], r, got = false, failed = false;
    try { r = new SR(); } catch (e) { toast('음성인식을 시작하지 못했어요.'); return; }
    r.lang = 'en-US'; r.interimResults = false; r.continuous = false; r.maxAlternatives = 5;
    r.onresult = function (e) {
      if (listener !== r) return;
      var alts = e.results && e.results[0], best = null;
      for (var i = 0; alts && i < alts.length; i++) {
        var c = compareSpeech(x, alts[i].transcript);
        if (!best || c.ok > best.ok) best = c;
      }
      if (!best || !best.text) return;
      got = true;
      if (S && S.cards[S.at] === x) { heard = best; renderBack(x); if (!flipped) flipCard(); }
    };
    r.onerror = function (e) {
      if (listener !== r || e.error === 'aborted') return;
      failed = true;
      toast(MIC_ERROR[e.error] || '음성인식이 잘 되지 않았어요. 다시 해 보세요.');
    };
    r.onend = function () {
      if (listener !== r) return;
      listener = null; setMic(false);
      if (!got && !failed) toast(MIC_ERROR['no-speech']);
    };
    if (canSpeak) try { window.speechSynthesis.cancel(); } catch (e) {} // 앱이 읽어 주는 소리가 마이크에 들어가지 않게
    listener = r; setMic(true);
    try { r.start(); } catch (e) { listener = null; setMic(false); toast('음성인식을 시작하지 못했어요.'); }
  }
  els.sMic.addEventListener('click', listen);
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
    var n = S.cards.length, rec = daysOf(S.mode)[today()];
    els.sTitle.textContent = S.title;
    els.sCount.textContent = fmt(Math.min(S.at + 1, n)) + ' / ' + fmt(n);
    els.sTally.textContent = '외움 ' + fmt(S.tally.y) + ' · 모름 ' + fmt(S.tally.n);
    els.sToday.textContent = S.mode === 'p' ? '오늘 회화 ' + fmt(rec ? rec.c : 0) + '개' : '오늘 ' + fmt(rec ? rec.c : 0) + ' / ' + fmt(store.s.goal) + '장';
    els.sMeter.style.width = (n ? S.at / n * 100 : 0).toFixed(1) + '%';
    els.sUndo.disabled = !S.undo.length;
    els.sHint.textContent = S.practice
      ? '연습 중 · 여기서 맞혀도 복습 일정은 그대로예요'
      : '카드를 누르면 뒤집혀요 · 오른쪽으로 밀면 외움, 왼쪽으로 밀면 모름';
  }
  function showCard() {
    if (!S) return;
    resetCardPos();
    stopListening(); heard = null;
    var done = S.at >= S.cards.length;
    els.card.hidden = done; els.sDone.hidden = !done;
    els.sYes.disabled = done; els.sNo.disabled = done;
    els.sMic.hidden = done || S.mode !== 'p' || !SRClass();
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
    if (S.mode === 'p') { if (store.s.pSpeak && store.s.pEn) say(x.plain); }
    else if (store.s.autoSpeak && !store.s.reverse) say(x.w);
  }
  function remaining() { return deckSource(S.kind, S.tier).filter(function (x) { return !S.seen.has(keyOf(x)); }); }
  function renderDone() {
    var rest = remaining().length, rec = daysOf(S.mode)[today()] || { c: 0 }, goal = store.s.goal, btns = [];
    var h = S.tally.n === 0 ? '한 묶음 끝, 전부 외웠어요' : '한 묶음 끝';
    var p = '외움 ' + fmt(S.tally.y) + '개 · 모름 ' + fmt(S.tally.n) + '개<br>' +
      (S.mode === 'p' ? '오늘 연습한 표현 ' + fmt(rec.c) + '개' : '오늘 ' + fmt(rec.c) + ' / ' + fmt(goal) + '장' + (rec.c >= goal ? ' · 목표 달성' : '')) +
      (!S.practice ? '' : S.kind === 'p-again' ? '<br>연습이라 복습 일정은 그대로예요<br>외운 표현을 모름으로 고르면 다시 복습에 들어가요' : '<br>연습이라 복습 일정은 바뀌지 않았어요');
    if (S.missed.length) btns.push('<button type="button" class="act yes" data-done="missed">모른 ' + noun() + ' ' + fmt(S.missed.length) + '개 다시</button>');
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
    if (a === 'missed') newRound(shuffleArr(S.missed.slice()), '모른 ' + noun() + ' 다시', true);
    else if (a === 'next') {
      var src = orderDeck(S.kind, remaining());
      newRound(src.slice(0, sizeFor(src.length)), deckTitle(S.kind, S.tier), isPractice(S.kind));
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
    stopListening();
    var x = S.cards[S.at], u = answer(x, yes, S.practice, S.mode);
    u.yes = yes; u.at = S.at;
    S.undo.push(u); S.seen.add(keyOf(x));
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
    if (!d.moved) { if (!cancelled) { if (d.ex) toggleEx(d.ex); else flipCard(); } return; }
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
  els.sSay.addEventListener('click', function () { if (S && S.at < S.cards.length) say(sayText(S.cards[S.at])); });

  document.addEventListener('keydown', function (e) {
    if (!els.dlg.hidden) { if (e.key === 'Escape') closeDlg(false); return; }
    if (els.session.hidden || !S) return;
    var onButton = e.target && e.target.closest && e.target.closest('button');
    if (e.key === 'Escape') { e.preventDefault(); endSession(); }
    else if ((e.key === ' ' || e.key === 'Enter') && !onButton) { if (S.at < S.cards.length) { e.preventDefault(); flipCard(); } }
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
    if (v === 'home') renderHome(); else if (v === 'study') renderStudy(); else if (v === 'speak') renderSpeak(); else if (v === 'words') renderWords(); else renderStats();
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
  // 회화 표현은 단어 목록을 받은 뒤 따로 받는다. 못 받아도 회화 탭 말고는 그대로 쓸 수 있다.
  function loadPhrases() {
    fetch('speaking.json')
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (data) {
        SITS = data.map(function (st, i) {
          return { id: st.id, ko: st.ko, en: st.en, items: st.phrases.map(function (p) {
            return { id: p[0], en: p[1], ko: p[2], tip: p[3], plain: p[1].replace(/\*/g, ''), sit: i };
          }) };
        });
        PHR = [].concat.apply([], SITS.map(function (st) { return st.items; }));
        if (currentView === 'speak' && els.session.hidden) renderSpeak();
      })
      .catch(function () { phrasesFailed = true; if (currentView === 'speak') renderSpeak(); });
  }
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
      loadPhrases();
      loadExamples();
    })
    .catch(function () {
      els.reviewBox.innerHTML = '<div class="panel quiet"><b>단어 목록을 불러오지 못했어요</b><span>인터넷에 연결한 뒤 앱을 다시 열어 주세요. 한 번 열고 나면 그다음부터는 인터넷 없이도 돼요.</span></div>';
    });
})();
