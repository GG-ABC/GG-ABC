/* ============================================================================
   새벽잡화점 화면 로직 (app.js)
   - 입력 → 만세력 계산(SajuEngine) → 명식 · 물상 카드 · 오행 · 해설
   - 물상 카드 이미지 저장(Canvas) · 한 줄 요약 복사 · 궁합 초대 링크
   - 오늘의 운세 · 일진 점괘 카드(날짜별 저장 + 연속 방문) · 2027 신년 · 궁합
   - 테마 진단(재물·연애·직장) · 블러 티저 잠금 · 테스트 결제(프로토타입)
   ============================================================================ */
(function () {
  'use strict';

  var E = window.SajuEngine;
  var R = window.READINGS;
  var M = window.MULSANG;

  /* 배포 주소 — 공유 링크에 쓰입니다. 도메인이 바뀌면 이 한 줄만 고치세요. */
  var SITE_URL = 'https://dawnselect.com/';

  /* --------------------------------------------------------------- 유틸 */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(p) { return p.y + '년 ' + p.m + '월 ' + p.d + '일'; }
  function fmtDateTime(p) { return fmtDate(p) + ' ' + pad(p.h) + ':' + pad(p.mi); }
  function fmtClock(h, mi) { return pad(h) + ':' + pad(mi); }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function seeded(seed, min, max) {
    var v = hash(seed) % 100000;
    return min + Math.floor((v / 100000) * (max - min + 1));
  }
  function pick(arr, seed) { return arr[seeded(seed, 0, arr.length - 1)]; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function dayKey(o) { return o.y + '-' + pad(o.m) + '-' + pad(o.d); }
  function kstNow() {
    var d = new Date();
    var t = new Date(d.getTime() + 9 * 3600 * 1000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), dow: t.getUTCDay() };
  }
  function shiftDay(o, n) {
    var d = new Date(Date.UTC(o.y, o.m - 1, o.d + n));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var EL_CLASS = ['el-wood', 'el-fire', 'el-earth', 'el-metal', 'el-water'];

  /* -------------------------------------------------------------- 저장소 */
  var LS_INPUT = 'cheongwoldang.input.v1';
  var LS_UNLOCK = 'cheongwoldang.unlock.v1';
  var LS_THEME = 'cheongwoldang.theme.v1';
  var LS_STREAK = 'cheongwoldang.streak.v1';
  var LS_DAY = 'cheongwoldang.day.';
  var LS_GH_A = 'cheongwoldang.ghA.v1';
  var LS_GH_B = 'cheongwoldang.ghB.v1';

  function lsGet(k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : v; } catch (e) { return def; }
  }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function lsJSON(k, def) {
    var raw = lsGet(k, null);
    if (!raw) return def;
    try { return JSON.parse(raw); } catch (e) { return def; }
  }

  /* --------------------------------------------------------------- 상태 */
  var state = {
    tab: 'saju',
    chart: null,
    ghA: null,
    ghB: null,
    unlocks: {},
    inputA: null,
    inputB: null,
    stickyClosed: false,
    invited: false
  };

  function loadStored() {
    state.inputA = lsJSON(LS_INPUT, null);
    state.unlocks = lsJSON(LS_UNLOCK, {}) || {};
  }
  function saveInput(obj) { lsSet(LS_INPUT, JSON.stringify(obj)); }
  function saveUnlocks() { lsSet(LS_UNLOCK, JSON.stringify(state.unlocks)); }
  function hasUnlock(product) { return !!(state.unlocks[product] || state.unlocks.pass); }

  /* --------------------------------------------------------------- 물상 */
  function seasonOf(branch) {
    if (branch >= 2 && branch <= 4) return 0;   /* 인묘진 = 봄 */
    if (branch >= 5 && branch <= 7) return 1;   /* 사오미 = 여름 */
    if (branch >= 8 && branch <= 10) return 2;  /* 신유술 = 가을 */
    return 3;                                   /* 해자축 = 겨울 */
  }
  function mulsangOf(r) {
    var s = seasonOf(r.pillars.month.branch);
    return {
      idx: s,
      season: M.SEASON[s],
      name: M.NAME[r.dayStem][s],
      line: M.LINE[r.dayStem][s],
      body: M.BODY[r.dayStem],
      note: M.SEASON[s].note,
      stemHanja: E.STEMS[r.dayStem],
      stemKo: R.DAY_STEM[r.dayStem].ko
    };
  }
  function shareLine(r) {
    var ms = mulsangOf(r);
    var il = iljuOf(r);
    return '나는 「' + ms.name + '」 ' + ms.stemHanja + ' ' + ms.stemKo + ' · ' + ms.line +
      (il ? '\n' + r.pillars.day.hanja + ' 일주 한 줄 — ' + il.hook : '') + ' (새벽잡화점 사주)';
  }
  function iljuOf(r) {
    if (!r || !r.ilju) return null;
    if (typeof ILJU60 !== 'undefined' && ILJU60 && ILJU60.LIST) {
      return ILJU60.LIST[r.ilju.index] || null;
    }
    return null;
  }
  function posKoOf(p) { return ({ year: '년주', month: '월주', day: '일주', hour: '시주' })[p] || p; }

  /* ---------------------------------------------------------- 물상 그림 */
  /* 밝은 카드 위에 놓이므로 하늘은 연하게, 해·달은 따뜻하게, 땅은 계절색을 옅게,
     일간 상징은 진한 계절색으로 그린다. */
  function sceneSVG(stem, season, uid) {
    var pal = M.SEASON[season].pal, deep = pal[0], soft = pal[1];
    var gid = 'sky-' + uid, rid = 'glow-' + uid;
    var s = '<svg class="scene" viewBox="0 0 300 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">';
    s += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + soft + '" stop-opacity=".12"/>' +
      '<stop offset=".6" stop-color="' + soft + '" stop-opacity=".32"/>' +
      '<stop offset="1" stop-color="' + deep + '" stop-opacity=".26"/></linearGradient>' +
      '<radialGradient id="' + rid + '"><stop offset="0" stop-color="#f6b268" stop-opacity=".85"/>' +
      '<stop offset=".5" stop-color="#f0a85c" stop-opacity=".38"/>' +
      '<stop offset="1" stop-color="#f0a85c" stop-opacity="0"/></radialGradient></defs>';
    s += '<rect width="300" height="170" fill="url(#' + gid + ')"/>';

    /* 계절 배경 — 해는 인장(오른쪽 위)과 겹치지 않게 왼쪽에 둔다 */
    s += '<ellipse cx="62" cy="46" rx="54" ry="36" fill="url(#' + rid + ')"/>';
    s += '<circle cx="62" cy="46" r="13" fill="' + (season === 3 ? '#dbeaf6' : '#f2c07e') + '" />';
    if (season === 0) {
      s += '<path d="M0 130 Q58 112 116 128 T300 122 V170 H0Z" fill="' + deep + '" opacity=".2"/>';
      s += '<path d="M0 148 Q80 134 160 146 T300 140 V170 H0Z" fill="' + deep + '" opacity=".34"/>';
      for (var f = 0; f < 9; f++) {
        s += '<circle cx="' + (36 + f * 27) + '" cy="' + (66 + (f % 3) * 22) + '" r="2" fill="#e8836a" opacity=".55"/>';
      }
    } else if (season === 1) {
      s += '<path d="M0 136 Q72 118 142 134 T300 128 V170 H0Z" fill="' + deep + '" opacity=".26"/>';
      s += '<path d="M0 154 Q90 140 180 152 T300 146 V170 H0Z" fill="' + deep + '" opacity=".42"/>';
    } else if (season === 2) {
      s += '<path d="M0 124 L54 98 L100 126 L152 94 L208 128 L254 102 L300 126 V170 H0Z" fill="' + deep + '" opacity=".18"/>';
      s += '<path d="M0 150 Q90 136 180 148 T300 142 V170 H0Z" fill="' + deep + '" opacity=".36"/>';
    } else {
      s += '<path d="M0 122 L48 94 L88 120 L134 84 L184 122 L228 98 L300 124 V170 H0Z" fill="#8ea9c6" opacity=".26"/>';
      s += '<path d="M0 148 Q80 136 160 148 T300 142 V170 H0Z" fill="#dfe8f1" opacity=".95"/>';
      for (var sn = 0; sn < 14; sn++) {
        s += '<circle cx="' + ((sn * 37 + 13) % 290) + '" cy="' + ((sn * 53 + 17) % 112) + '" r="1.7" fill="#9fbcd8" opacity=".7"/>';
      }
    }

    /* 일간 상징 */
    var c1 = deep, c2 = soft;
    if (stem === 0) { /* 갑목 — 곧은 나무 */
      s += '<path d="M150 168 V62" stroke="' + c1 + '" stroke-width="5" stroke-linecap="round" opacity=".8"/>';
      s += '<path d="M150 108 L124 84 M150 96 L176 72 M150 124 L128 104" stroke="' + c1 + '" stroke-width="3" stroke-linecap="round" opacity=".6"/>';
      s += '<ellipse cx="150" cy="58" rx="46" ry="26" fill="' + c2 + '" opacity=".55"/>';
      s += '<ellipse cx="126" cy="76" rx="24" ry="14" fill="' + c2 + '" opacity=".45"/>';
      s += '<ellipse cx="174" cy="70" rx="22" ry="13" fill="' + c2 + '" opacity=".45"/>';
    } else if (stem === 1) { /* 을목 — 덩굴 */
      s += '<path d="M112 168 C118 140 146 138 144 118 C142 100 116 98 122 80 C128 62 156 62 158 44" stroke="' + c1 + '" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".75"/>';
      for (var lv = 0; lv < 6; lv++) {
        var lx = 118 + lv * 7, ly = 160 - lv * 20;
        s += '<ellipse cx="' + lx + '" cy="' + ly + '" rx="9" ry="4.5" fill="' + c2 + '" opacity=".65" transform="rotate(-25 ' + lx + ' ' + ly + ')"/>';
        s += '<ellipse cx="' + (lx + 14) + '" cy="' + (ly - 8) + '" rx="8" ry="4" fill="' + c2 + '" opacity=".55" transform="rotate(20 ' + (lx + 14) + ' ' + (ly - 8) + ')"/>';
      }
    } else if (stem === 2) { /* 병화 — 태양 */
      s += '<circle cx="150" cy="76" r="54" fill="url(#' + rid + ')"/>';
      s += '<circle cx="150" cy="76" r="31" fill="#f0a95c" opacity=".9"/>';
      s += '<circle cx="150" cy="76" r="24" fill="#f6c489" opacity=".9"/>';
      for (var ry = 0; ry < 8; ry++) {
        var a = ry * Math.PI / 4;
        s += '<line x1="' + (150 + Math.cos(a) * 38).toFixed(1) + '" y1="' + (76 + Math.sin(a) * 38).toFixed(1) +
          '" x2="' + (150 + Math.cos(a) * 54).toFixed(1) + '" y2="' + (76 + Math.sin(a) * 54).toFixed(1) +
          '" stroke="#e79a4c" stroke-width="2.4" opacity=".6" stroke-linecap="round"/>';
      }
    } else if (stem === 3) { /* 정화 — 촛불 */
      s += '<rect x="132" y="112" width="36" height="58" rx="5" fill="' + c2 + '" opacity=".9"/>';
      s += '<rect x="132" y="112" width="36" height="58" rx="5" fill="' + c1 + '" opacity=".18"/>';
      s += '<ellipse cx="150" cy="100" rx="44" ry="28" fill="url(#' + rid + ')"/>';
      s += '<path d="M150 62 C163 80 159 96 150 106 C141 96 137 80 150 62Z" fill="#ef9d4b" opacity=".95"/>';
      s += '<path d="M150 76 C156 88 154 96 150 102 C146 96 144 88 150 76Z" fill="#fbe0a8" opacity=".95"/>';
    } else if (stem === 4) { /* 무토 — 산 */
      s += '<path d="M56 168 L108 96 L160 168Z" fill="' + c2 + '" opacity=".5"/>';
      s += '<path d="M112 168 L178 74 L244 168Z" fill="' + c1 + '" opacity=".38"/>';
      s += '<path d="M0 168 L60 118 L120 168Z" fill="' + c2 + '" opacity=".32"/>';
    } else if (stem === 5) { /* 기토 — 밭 */
      for (var row = 0; row < 5; row++) {
        var y = 108 + row * 13;
        s += '<path d="M20 ' + y + ' Q150 ' + (y - 6) + ' 280 ' + y + '" stroke="' + c1 + '" stroke-width="2" fill="none" opacity=".3"/>';
      }
      for (var sp = 0; sp < 7; sp++) {
        var sx = 42 + sp * 36;
        s += '<path d="M' + sx + ' 112 q-6 -12 -1 -18 M' + sx + ' 112 q6 -12 1 -18" stroke="#5aa06f" stroke-width="2.2" fill="none" opacity=".7"/>';
      }
    } else if (stem === 6) { /* 경금 — 칼 */
      s += '<path d="M138 44 L162 44 L156 122 L150 134 L144 122Z" fill="#aab6be" opacity=".85"/>';
      s += '<path d="M150 44 L162 44 L156 122 L150 134Z" fill="#8c9aa3" opacity=".6"/>';
      s += '<rect x="132" y="124" width="36" height="9" rx="4" fill="' + c1 + '" opacity=".6"/>';
      s += '<rect x="144" y="132" width="12" height="34" rx="5" fill="' + c1 + '" opacity=".45"/>';
    } else if (stem === 7) { /* 신금 — 보석 */
      s += '<path d="M150 62 L186 100 L150 140 L114 100Z" fill="' + c2 + '" opacity=".75"/>';
      s += '<path d="M150 62 L186 100 L150 140Z" fill="' + c1 + '" opacity=".3"/>';
      s += '<path d="M114 100 L186 100 M150 62 L150 140" stroke="#ffffff" stroke-width="1.4" opacity=".8"/>';
    } else if (stem === 8) { /* 임수 — 바다 */
      for (var wv = 0; wv < 4; wv++) {
        var wy = 108 + wv * 18;
        s += '<path d="M-10 ' + wy + ' q30 -12 60 0 t60 0 t60 0 t60 0 t60 0" stroke="#4f86b8" stroke-width="2.6" fill="none" opacity="' + (0.7 - wv * 0.12).toFixed(2) + '"/>';
      }
    } else { /* 계수 — 비 */
      for (var dr = 0; dr < 12; dr++) {
        var dx = 34 + ((dr * 53) % 240), dy = 40 + ((dr * 41) % 90);
        s += '<line x1="' + dx + '" y1="' + dy + '" x2="' + (dx - 4) + '" y2="' + (dy + 13) + '" stroke="#6c9cc9" stroke-width="2" opacity=".6" stroke-linecap="round"/>';
      }
      s += '<path d="M0 150 Q75 140 150 150 T300 146 V170 H0Z" fill="' + c2 + '" opacity=".45"/>';
    }
    s += '</svg>';
    return s;
  }

  /* ------------------------------------------------------- 물상 카드 (HTML) */
  var uidSeq = 0;
  function mulsangCard(r) {
    var ms = mulsangOf(r);
    var il = iljuOf(r);
    uidSeq += 1;
    var uuid = 'c' + uidSeq;
    var els = '';
    for (var i = 0; i < 5; i++) {
      els += '<li class="mc-el"><span class="mc-el-n">' + E.ELEM[i] + '</span>' +
        '<span class="mc-el-bar"><i class="' + EL_CLASS[i] + '" style="width:' +
        Math.round((r.counts[i] / Math.max(r.totalLetters, 1)) * 100) + '%"></i></span>' +
        '<span class="mc-el-c">' + r.counts[i] + '</span></li>';
    }
    return '<section class="mcard" id="mcard" style="--c1:' + ms.season.pal[0] + ';--c2:' + ms.season.pal[1] + '">' +
      '<div class="mcard-art">' + sceneSVG(r.dayStem, ms.idx, uuid) +
      '<span class="mcard-seal"><b class="hanja">' + ms.stemHanja + '</b><i>' + ms.season.hanja + '</i></span></div>' +
      '<div class="mcard-body">' +
      '<p class="mcard-kicker">나의 물상 · 物象 · ' + ms.season.ko + '에 태어난 ' + ms.stemKo + '</p>' +
      '<h2 class="mcard-name">' + esc(ms.name) + '</h2>' +
      '<p class="mcard-line">' + esc(ms.line) + '</p>' +
      (il ? '<div class="mcard-hook"><span class="mcard-hook-k">일주 한 줄 팩트폭력</span><p>' + esc(il.hook) + '</p></div>' : '') +
      '<div class="mcard-facts">' +
      '<span><b>일주</b>' + r.pillars.day.hanja + ' <i>' + r.ilju.num + '/60</i></span>' +
      '<span><b>일간</b>' + ms.stemHanja + ' ' + ms.stemKo + '</span>' +
      '<span><b>계절</b>' + ms.season.ko + ' ' + ms.season.hanja + '월</span>' +
      '<span><b>신강도</b>' + r.strength.grade + '</span>' +
      '</div>' +
      '<ul class="mc-els">' + els + '</ul>' +
      '<p class="mcard-desc">' + esc(ms.body) + '</p>' +
      '<p class="mcard-desc sub">' + esc(ms.note) + '</p>' +
      '</div>' +
      '<div class="mcard-foot">' +
      '<div class="mcard-actions">' +
      '<button type="button" class="btn btn-gold sm" id="saveCard">카드 이미지 저장</button>' +
      '<button type="button" class="btn btn-line sm" id="copySummary">한 줄 요약 복사</button>' +
      '<button type="button" class="btn btn-line sm" id="copyInvite">궁합 초대 링크</button>' +
      '</div>' +
      '<span class="mcard-brand">새벽잡화점</span>' +
      '</div></section>';
  }

  /* ------------------------------------------------------ 카드 이미지(Canvas) */
  function roundRect(x, w, h, r2) {
    var ctx = x;
    ctx.beginPath();
    ctx.moveTo(r2, 0);
    ctx.lineTo(w - r2, 0);
    ctx.quadraticCurveTo(w, 0, w, r2);
    ctx.lineTo(w, h - r2);
    ctx.quadraticCurveTo(w, h, w - r2, h);
    ctx.lineTo(r2, h);
    ctx.quadraticCurveTo(0, h, 0, h - r2);
    ctx.lineTo(0, r2);
    ctx.quadraticCurveTo(0, 0, r2, 0);
    ctx.closePath();
  }
  function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
    var words = String(text).split(' ');
    var line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '') + ' …';
    }
    for (var k = 0; k < lines.length; k++) ctx.fillText(lines[k], x, y + k * lh);
    return lines.length;
  }

  function drawShareCard(canvas, r) {
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var x = canvas.getContext('2d');
    if (!x) return false;
    var ms = mulsangOf(r);
    var pal = ms.season.pal, sky = ms.season.sky;

    /* 배경 */
    x.fillStyle = '#fdfaf3';
    x.fillRect(0, 0, W, H);
    var gg = x.createLinearGradient(0, 0, W, H);
    gg.addColorStop(0, '#fffefb');
    gg.addColorStop(.55, '#fdf6ea');
    gg.addColorStop(1, '#f9f0e0');
    x.fillStyle = gg; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W / 2, 250, 40, W / 2, 250, 620);
    rg.addColorStop(0, sky); rg.addColorStop(.45, pal[1]); rg.addColorStop(1, 'rgba(255,255,255,0)');
    x.globalAlpha = .2; x.fillStyle = rg; x.fillRect(0, 0, W, 900); x.globalAlpha = 1;
    var rg2 = x.createRadialGradient(W * .85, H, 60, W * .85, H, 520);
    rg2.addColorStop(0, pal[1]); rg2.addColorStop(1, 'rgba(255,255,255,0)');
    x.globalAlpha = .14; x.fillStyle = rg2; x.fillRect(0, H - 700, W, 700); x.globalAlpha = 1;

    /* 금박 테두리 */
    x.strokeStyle = 'rgba(150,120,64,.5)'; x.lineWidth = 3;
    x.strokeRect(46, 46, W - 92, H - 92);
    x.strokeStyle = 'rgba(150,120,64,.22)'; x.lineWidth = 1.5;
    x.strokeRect(62, 62, W - 124, H - 124);
    x.strokeStyle = 'rgba(150,120,64,.35)'; x.lineWidth = 2;
    [[46, 46], [W - 46, 46], [46, H - 46], [W - 46, H - 46]].forEach(function (p) {
      x.beginPath();
      x.moveTo(p[0] - 14, p[1]); x.lineTo(p[0] + 14, p[1]);
      x.moveTo(p[0], p[1] - 14); x.lineTo(p[0], p[1] + 14);
      x.stroke();
    });

    var SERIF = '"Hahmlet", "AppleMyungjo", "Nanum Myeongjo", Batang, serif';
    var SANS = '"Pretendard", -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

    /* 머리 */
    x.textAlign = 'center';
    x.fillStyle = '#1f2421';
    x.font = '500 38px ' + SERIF;
    x.fillText('새 벽 잡 화 점', W / 2, 118);
    x.fillStyle = '#96702a';
    x.font = '500 19px ' + SANS;
    x.fillText('四 柱 命 式 · 물 상 카 드', W / 2, 156);

    /* 일간 인장 */
    x.beginPath(); x.arc(W / 2, 286, 90, 0, Math.PI * 2);
    x.strokeStyle = 'rgba(150,120,64,.5)'; x.lineWidth = 2.5; x.stroke();
    x.beginPath(); x.arc(W / 2, 286, 79, 0, Math.PI * 2);
    x.strokeStyle = 'rgba(150,120,64,.22)'; x.lineWidth = 1.4; x.stroke();
    x.fillStyle = '#1f2421';
    x.font = '600 96px ' + SERIF;
    x.fillText(ms.stemHanja, W / 2, 286 + 34);
    x.fillStyle = pal[0];
    x.font = '500 21px ' + SANS;
    x.fillText(ms.season.ko + ' · ' + ms.stemKo, W / 2, 408);

    /* 이름 */
    x.fillStyle = '#1f2421';
    x.font = '600 64px ' + SERIF;
    x.fillText(ms.name, W / 2, 498);

    /* 물상 한 줄 */
    x.fillStyle = '#3e4945';
    x.font = '400 27px ' + SANS;
    wrapText(x, ms.line, W / 2, 548, W - 220, 37, 2);

    /* 일주 한 줄 팩트폭력 상자 */
    var il = iljuOf(r);
    if (il && il.hook) {
      var hx = 88, hy = 622, hw = W - 176, hh = 122;
      x.save(); x.translate(hx, hy);
      x.fillStyle = 'rgba(188,79,53,.07)';
      roundRect(x, hw, hh, 18); x.fill();
      x.strokeStyle = 'rgba(150,120,64,.4)'; x.lineWidth = 1.6;
      roundRect(x, hw, hh, 18); x.stroke();
      x.restore();
      x.textAlign = 'center';
      x.fillStyle = '#96702a';
      x.font = '600 18px ' + SANS;
      x.fillText('일주 한 줄 팩트폭력  ·  ' + r.pillars.day.hanja + ' ' + r.ilju.ko + '일주  ·  ' + r.ilju.num + '/60', W / 2, 654);
      x.fillStyle = '#3a2620';
      x.font = '600 29px ' + SERIF;
      wrapText(x, il.hook, W / 2, 692, hw - 56, 36, 2);
      x.textAlign = 'center';
    }

    /* 사주 네 기둥 */
    var py = 822;
    var labels = ['연', '월', '일', '시'];
    var keys = ['year', 'month', 'day', 'hour'];
    x.textAlign = 'center';
    for (var i = 0; i < 4; i++) {
      var cx = W / 2 + (i - 1.5) * 170;
      var g = r.pillars[keys[i]];
      x.fillStyle = '#8a6a24';
      x.font = '500 20px ' + SANS;
      x.fillText(labels[i], cx, py - 36);
      x.fillStyle = g ? '#1f2421' : 'rgba(31,36,33,.22)';
      x.font = '500 44px ' + SERIF;
      x.fillText(g ? g.hanja : '—', cx, py + 16);
    }

    /* 오행 막대 */
    var bx = 200, bw = 660, by = 918;
    for (var e = 0; e < 5; e++) {
      var y = by + e * 51;
      x.textAlign = 'left';
      x.fillStyle = '#3e4945';
      x.font = '500 24px ' + SERIF;
      x.fillText(E.ELEM[e], bx - 46, y + 8);
      x.fillStyle = 'rgba(31,36,33,.08)';
      roundRect(x, bw, 12, 6);
      x.save(); x.translate(bx, y - 4); x.fill(); x.restore();
      var pct = Math.round((r.counts[e] / Math.max(r.totalLetters, 1)) * 100);
      x.fillStyle = ['#3e9a76', '#d0583b', '#c79b3a', '#93a0a8', '#3e86bf'][e];
      x.globalAlpha = .9;
      x.save(); x.translate(bx, y - 4);
      roundRect(x, Math.max(12, bw * pct / 100), 12, 6); x.fill();
      x.restore(); x.globalAlpha = 1;
      x.fillStyle = 'rgba(31,36,33,.5)';
      x.font = '500 20px ' + SANS;
      x.fillText(r.counts[e] + '개', bx + bw + 16, y + 8);
    }

    /* 꼬리 */
    x.textAlign = 'center';
    x.fillStyle = '#8a6a24';
    x.font = '500 26px ' + SERIF;
    var tail = r.strength.grade + ' · 용신 ' + r.yongsin.elemName + '(' + r.yongsin.elemHanja + ')' +
      (r.daeun && r.daeun.current ? ' · 현재 대운 ' + r.daeun.current.hanja : '');
    x.fillText(tail, W / 2, 1214);
    x.fillStyle = 'rgba(31,36,33,.45)';
    x.font = '400 20px ' + SANS;
    x.fillText('dawnselect.com · ' + fmtDate(kstNow()) + ' · 오락·자기성찰 목적의 콘텐츠', W / 2, 1262);
    return true;
  }

  function saveCardImage() {
    if (!state.chart) { toast('먼저 명식을 만들어 주세요.'); return; }
    var canvas = document.createElement('canvas');
    try {
      if (!drawShareCard(canvas, state.chart)) throw new Error('canvas');
      var url = canvas.toDataURL('image/png');
      var a = document.createElement('a');
      a.href = url;
      a.download = 'dawnselect-' + (mulsangOf(state.chart).name.replace(/\s+/g, '')) + '.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      toast('카드 이미지를 저장했습니다. 사진첩·다운로드 폴더를 확인해 보세요.');
    } catch (e) {
      toast('이 브라우저에서는 이미지 저장이 막혀 있습니다. 화면을 캡처해 주세요.');
    }
  }

  /* ------------------------------------------------------------ 복사/공유 */
  function shareText(text, okMsg) {
    var fallback = function () {
      var m = $('#copyModal');
      var t = $('#copyText');
      if (m && t) {
        t.value = text;
        m.hidden = false;
        document.body.classList.add('modal-open');
        setTimeout(function () { try { t.focus(); t.select(); } catch (e) {} }, 60);
      } else {
        toast('복사할 수 없습니다. 화면의 문구를 직접 선택해 주세요.');
      }
    };
    /* 클립보드가 없는 화면(앱 안 등)에서는 문구를 그대로 보여 준다 */
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        var pr = navigator.clipboard.writeText(text);
        if (pr && typeof pr.then === 'function') {
          pr.then(function () { toast(okMsg || '복사했습니다.'); }, fallback);
          return;
        }
      }
    } catch (e) { /* 아래 폴백으로 */ }
    fallback();
  }

  function buildParams(kind, input) {
    var q = [];
    q.push('t=' + kind);
    q.push('y=' + input.year);
    q.push('m=' + input.month);
    q.push('d=' + input.day);
    q.push('h=' + (input.timeUnknown ? 'x' : input.hour));
    q.push('mi=' + (input.timeUnknown ? 0 : (input.minute || 0)));
    q.push('g=' + (input.gender === 'female' ? 'f' : 'm'));
    q.push('c=' + (input.calendar === 'lunar' ? 'l' : 's'));
    if (input.calendar === 'lunar' && input.leap) q.push('lp=1');
    if (input.name) q.push('n=' + encodeURIComponent(input.name));
    return SITE_URL.replace(/\/+$/, '/') + '?' + q.join('&');
  }

  function inviteLink() {
    if (!state.inputA) { toast('먼저 내 명식을 만들어 주세요.'); return; }
    shareText(buildParams('gh', state.inputA), '궁합 초대 링크를 복사했습니다. 상대에게 보내 보세요.');
  }

  /* ------------------------------------------------------------- 명식표 */
  function pillarCell(g, god, labelHanja, labelKo, isDay) {
    if (!g) {
      return '<div class="pillar is-empty' + (isDay ? ' is-day' : '') + '">' +
        '<div class="pillar-label"><span class="hanja">' + labelHanja + '</span>' + labelKo + '</div>' +
        '<div class="pillar-god">모름</div>' +
        '<div class="pillar-char empty">—</div>' +
        '<div class="pillar-char empty">—</div>' +
        '<div class="pillar-ko">시각 미상</div>' +
        '</div>';
    }
    var se = E.STEM_ELEM[g.stem], be = E.BRANCH_ELEM[g.branch];
    return '<div class="pillar' + (isDay ? ' is-day' : '') + '">' +
      '<div class="pillar-label"><span class="hanja">' + labelHanja + '</span>' + labelKo + '</div>' +
      '<div class="pillar-god">' + (god ? esc(god.stem) : '') + '</div>' +
      '<div class="pillar-char ' + EL_CLASS[se] + '">' + E.STEMS[g.stem] + '</div>' +
      '<div class="pillar-char ' + EL_CLASS[be] + '">' + E.BRANCHES[g.branch] + '</div>' +
      '<div class="pillar-ko">' + E.STEMS_KO[g.stem] + E.BRANCHES_KO[g.branch] +
      '<span class="pillar-el">' + E.ELEM[se] + '·' + E.ELEM[be] + '</span></div>' +
      '<div class="pillar-god sub">' + (god ? esc(god.branch) : '') + '</div>' +
      '</div>';
  }

  function myeongTable(r) {
    var p = r.pillars, g = r.gods;
    var head = '<div class="myeong-title">' +
      '<div class="myeong-name">' + (r.input.name ? esc(r.input.name) + ' 님의 명식' : '명식') + '</div>' +
      '<div class="myeong-sub">' + (r.input.gender === 'female' ? '여' : '남') + ' · 양력 ' +
      fmtDate(r.solar) + (r.timeUnknown ? ' · 시각 미상' : ' ' + fmtClock(r.clock.h, r.clock.mi)) +
      (r.lunar ? ' · 음력 ' + r.lunar.y + '년 ' + r.lunar.m + '월 ' + r.lunar.d + '일' + (r.lunar.leap ? '(윤달)' : '') : '') +
      '</div></div>';
    return '<section class="myeong" aria-label="사주 명식">' + head +
      '<div class="pillars">' +
      pillarCell(p.year, g.year, '年', '연주', false) +
      pillarCell(p.month, g.month, '月', '월주', false) +
      pillarCell(p.day, g.day, '日', '일주', true) +
      pillarCell(p.hour, g.hour, '時', '시주', false) +
      '</div>' +
      '<div class="myeong-foot">' +
      '<span class="seal" aria-hidden="true">새벽잡화점</span>' +
      '<span class="myeong-fact">일주 ' + p.day.hanja + ' · ' + E.ELEM[r.dayElem] + ' 일간 · ' +
      (r.pillars.month ? E.BRANCHES[r.pillars.month.branch] + '월(' + r.monthName + ' 절입 후)' : '') + '</span>' +
      '</div></section>';
  }

  /* ------------------------------------------------------- 오행 오각형 */
  function pentagon(r) {
    var counts = r.counts, max = Math.max.apply(null, counts) || 1;
    var cx = 100, cy = 100, R0 = 74;
    var angles = [-90, -18, 54, 126, 198];
    var pts = [], grid = [], axes = [], labels = [];
    [0.25, 0.5, 0.75, 1].forEach(function (k) {
      var p = angles.map(function (a) {
        var rad = a * Math.PI / 180;
        return (cx + Math.cos(rad) * R0 * k).toFixed(1) + ',' + (cy + Math.sin(rad) * R0 * k).toFixed(1);
      });
      grid.push('<polygon points="' + p.join(' ') + '" class="pg-grid"/>');
    });
    angles.forEach(function (a) {
      var rad = a * Math.PI / 180;
      axes.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(rad) * R0).toFixed(1) +
        '" y2="' + (cy + Math.sin(rad) * R0).toFixed(1) + '" class="pg-axis"/>');
    });
    counts.forEach(function (c, i) {
      var rad = angles[i] * Math.PI / 180;
      var k = 0.12 + 0.88 * (c / max);
      pts.push((cx + Math.cos(rad) * R0 * k).toFixed(1) + ',' + (cy + Math.sin(rad) * R0 * k).toFixed(1));
    });
    ['목', '화', '토', '금', '수'].forEach(function (name, i) {
      var rad = angles[i] * Math.PI / 180;
      var lx = cx + Math.cos(rad) * (R0 + 20), ly = cy + Math.sin(rad) * (R0 + 20) + 4;
      labels.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" class="pg-label ' + EL_CLASS[i] + '">' + name + '</text>');
      labels.push('<text x="' + lx.toFixed(1) + '" y="' + (ly + 14).toFixed(1) + '" class="pg-count">' + counts[i] + '</text>');
    });
    return '<svg class="pentagon" viewBox="0 0 200 200" role="img" aria-label="오행 분포 오각형">' +
      grid.join('') + axes.join('') +
      '<polygon points="' + pts.join(' ') + '" class="pg-area"/>' +
      pts.map(function (pt) {
        var xy = pt.split(',');
        return '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="2.6" class="pg-dot"/>';
      }).join('') +
      labels.join('') + '</svg>';
  }

  function elementBlock(r) {
    var rows = '';
    for (var i = 0; i < 5; i++) {
      rows += '<li class="el-row">' +
        '<span class="el-name ' + EL_CLASS[i] + '">' + E.ELEM[i] + '</span>' +
        '<span class="el-bar"><i class="' + EL_CLASS[i] + '" style="width:' + Math.round((r.counts[i] / Math.max(r.totalLetters, 1)) * 100) + '%"></i></span>' +
        '<span class="el-num">' + r.counts[i] + '</span></li>';
    }
    var most = 0, least = 0;
    for (var k = 1; k < 5; k++) {
      if (r.counts[k] > r.counts[most]) most = k;
      if (r.counts[k] < r.counts[least]) least = k;
    }
    var manyText = R.ELEMENT[most].many;
    var fewText = R.ELEMENT[least].few;
    var leastNote = r.counts[least] === 0
      ? '<b>' + E.ELEM[least] + '(' + E.ELEM_HANJA[least] + ')</b> — 이 오행이 아예 없는 명식입니다.'
      : '<b>' + E.ELEM[least] + '(' + E.ELEM_HANJA[least] + ')</b> — 가장 적은 오행입니다.';
    return '<section class="panel-block">' +
      '<h3 class="block-title">오행 분포</h3>' +
      '<div class="ohaeng">' +
      '<div class="ohaeng-chart">' + pentagon(r) + '</div>' +
      '<div class="ohaeng-side">' +
      '<ul class="el-list">' + rows + '</ul>' +
      '<p class="el-note">가장 많은 기운은 <b>' + E.ELEM[most] + '(' + E.ELEM_HANJA[most] + ')</b> ' + r.counts[most] + '개, ' +
      leastNote + '</p>' +
      '</div></div>' +
      '<div class="el-readings">' +
      '<p><b>' + R.ELEMENT[most].keyword + '</b> — ' + manyText + '</p>' +
      '<p><b>' + R.ELEMENT[least].keyword + '</b> — ' + fewText + '</p>' +
      '</div></section>';
  }

  /* -------------------------------------------------- 신강/신약 게이지 */
  function strengthBlock(r) {
    var pct = Math.round(r.strength.ratio * 100);
    var desc = {
      '극신강': '중심 기운이 매우 강합니다. 스스로 밀고 나가는 힘이 크지만, 주변의 도움을 받아들이는 연습이 필요합니다.',
      '신강': '중심 기운이 단단합니다. 내 힘으로 해내는 편이라, 기회가 왔을 때 과감히 움직이면 좋습니다.',
      '중화': '기운이 균형을 이루었습니다. 어느 한쪽으로 치우치지 않아 상황에 맞게 움직일 수 있습니다.',
      '신약': '중심 기운이 조금 약합니다. 주변의 도움과 환경을 잘 활용할 때 힘이 배가 됩니다.',
      '극신약': '중심 기운이 여린 편입니다. 무리한 확장보다 나를 지켜 주는 사람과 자리를 먼저 만드는 것이 좋습니다.'
    };
    return '<div class="strength">' +
      '<div class="strength-head"><span class="block-title-sm">신강·신약</span>' +
      '<span class="strength-grade">' + r.strength.grade + '</span></div>' +
      '<div class="gauge"><i style="width:' + pct + '%"></i></div>' +
      '<p class="strength-text">' + desc[r.strength.grade] + '</p>' +
      '<p class="strength-yong">용신(참고) <b>' + r.yongsin.elemName + '(' + r.yongsin.elemHanja + ')</b> · ' +
      '희신 <b>' + r.yongsin.heeName + '</b> · 기신 <b>' + r.yongsin.giName + '</b></p>' +
      '</div>';
  }

  /* ------------------------------------------------------ 십성 집계 */
  function countGods(r) {
    var map = {};
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var g = r.gods[k];
      if (!g) return;
      map[g.stem] = (map[g.stem] || 0) + 1;
      map[g.branch] = (map[g.branch] || 0) + 1;
    });
    var arr = Object.keys(map).map(function (k) { return { name: k, count: map[k] }; });
    arr.sort(function (a, b) { return b.count - a.count; });
    return { map: map, sorted: arr.length ? arr : [{ name: '비견', count: 0 }] };
  }
  function godCount(r, names) {
    var g = countGods(r).map, n = 0;
    names.forEach(function (k) { n += (g[k] || 0); });
    return n;
  }

  /* ------------------------------------------------------- 무료 해설 본문 */
  function freeReading(r) {
    var stem = R.DAY_STEM[r.dayStem];
    var godCounts = countGods(r);
    var topGod = godCounts.sorted[0];
    return '<section class="panel-block read">' +
      '<h3 class="block-title">일간 <span class="hanja">' + stem.hanja + '</span> ' + stem.ko + ' — ' + stem.epithet + '</h3>' +
      '<p class="lead">' + stem.lead + '</p>' +
      stem.body.map(function (t) { return '<p>' + t + '</p>'; }).join('') +
      '<div class="cols2">' +
      '<div><h4 class="minor">강점</h4><ul class="dots">' + stem.strength.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' +
      '<div><h4 class="minor">그림자</h4><ul class="dots shadow">' + stem.shadow.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' +
      '</div>' +
      '<div class="quote-row">' +
      '<div class="quote"><span class="quote-k">관계</span>' + stem.love + '</div>' +
      '<div class="quote"><span class="quote-k">일</span>' + stem.work + '</div>' +
      '</div>' +
      '<p class="god-summary">이 명식에서 가장 많은 십성은 <b>' + topGod.name + '</b>(' + topGod.count + '개)입니다. ' +
      R.TEN_GOD[topGod.name].text + '</p>' +
      '</section>' + strengthBlock(r);
  }

  /* --------------------------------------------------------- 테마 진단 */
  function themeData(r) {
    var jae = godCount(r, ['편재', '정재']);
    var sik = godCount(r, ['식신', '상관']);
    var gwan = godCount(r, ['편관', '정관']);
    var in_ = godCount(r, ['편인', '정인']);
    var bi = godCount(r, ['비견', '겁재']);
    var female = r.input.gender === 'female';
    var spouse = female ? gwan : jae;
    var dohwa = 0;
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var p = r.pillars[k];
      if (p && [0, 3, 6, 9].indexOf(p.branch) >= 0) dohwa += 1;
    });
    var strong = r.strength.grade === '신강' || r.strength.grade === '극신강';
    var weak = r.strength.grade === '신약' || r.strength.grade === '극신약';

    var money = clamp(Math.round(50 + jae * 8 + sik * 4 + (strong ? 5 : 0) - (weak ? 6 : 0) +
      (r.yongsin.elem === 3 || r.yongsin.elem === 4 ? 4 : 0)), 24, 93);
    var love = clamp(Math.round(50 + spouse * 8 + dohwa * 5 + (r.dayBranch % 2 === 0 ? 3 : 0) - (weak ? 4 : 0)), 24, 93);
    var work = clamp(Math.round(50 + gwan * 8 + in_ * 5 + sik * 2 + (strong ? 3 : 0) - (weak ? 5 : 0)), 24, 93);

    var bucket = function (v) { return v >= 78 ? 3 : v >= 62 ? 2 : v >= 46 ? 1 : 0; };
    return [
      {
        key: 'money', name: '재물운', score: money, bucket: bucket(money),
        facts: '재성 ' + jae + ' · 식상 ' + sik + ' · ' + r.strength.grade, target: 'deep'
      },
      {
        key: 'love', name: '연애·궁합', score: love, bucket: bucket(love),
        facts: (female ? '관성 ' : '재성 ') + spouse + ' · 도화 ' + dohwa + ' · 일지 ' + E.BRANCHES[r.dayBranch], target: 'gunghap'
      },
      {
        key: 'work', name: '직장·이직운', score: work, bucket: bucket(work),
        facts: '관성 ' + gwan + ' · 인성 ' + in_ + ' · 비겁 ' + bi, target: 'deep'
      }
    ];
  }

  function themeCards(r) {
    var list = themeData(r);
    var cards = list.map(function (t) {
      var tx = M.THEME[t.key][t.bucket];
      return '<article class="theme-card">' +
        '<div class="theme-top"><span class="theme-name">' + t.name + '</span>' +
        '<span class="theme-score"><b>' + t.score + '</b><i>점</i></span></div>' +
        '<div class="theme-bar"><i style="width:' + t.score + '%"></i></div>' +
        '<p class="theme-facts">' + t.facts + '</p>' +
        '<h4 class="theme-head-line">' + tx.head + '</h4>' +
        '<p class="theme-body">' + tx.body + '</p>' +
        '<p class="theme-action">→ ' + tx.action + '</p>' +
        '<button type="button" class="theme-more" data-target="' + t.target + '">심화 리포트에서 더 보기 ›</button>' +
        '</article>';
    }).join('');
    return '<section class="panel-block">' +
      '<h3 class="block-title">지금 가장 궁금한 세 가지</h3>' +
      '<p class="small muted" style="margin-top:-6px">명식의 십성 분포와 신강도로 계산한 요약입니다. 탭하면 해당 심화 리포트 위치로 이동합니다.</p>' +
      '<div class="theme-grid">' + cards + '</div></section>';
  }

  /* ------------------------------------------------------------ 광고 슬롯 */
  function adSlot(variant, label) {
    return '<!-- 광고 위치: ' + label + ' -->' +
      '<aside class="ad" aria-label="광고 영역">' +
      '<div class="ad-head"><span class="ad-tag">AD</span><span class="ad-cap">광고</span>' +
      '<span class="ad-size">' + (variant === 'wide' ? '728 × 90' : variant === 'box' ? '300 × 250' : '반응형') + '</span></div>' +
      '<div class="ad-box ' + variant + '">' +
      '<span class="ad-ph">애드센스 광고 영역</span>' +
      '<span class="ad-ph-sub">AdSense 승인 후 이 자리에 광고가 표시됩니다</span>' +
      '</div></aside>';
  }

  /* ------------------------------------------------- 블러 티저 + 목차 */
  function lockCard(product, price, title, desc, bullets, sampleHTML) {
    if (hasUnlock(product)) return '';
    return '<div class="lock" data-product="' + product + '" id="lock-' + product + '">' +
      '<div class="lock-body">' +
      '<div class="lock-badge">심화 리포트 · 미리보기</div>' +
      '<h4 class="lock-title">' + title + '</h4>' +
      '<p class="lock-desc">' + desc + '</p>' +
      (sampleHTML ? '<div class="lock-blur" aria-hidden="true">' + sampleHTML + '</div>' : '') +
      '<ul class="lock-list">' + bullets.map(function (b) { return '<li>' + b + '</li>'; }).join('') + '</ul>' +
      '<button class="btn btn-primary btn-buy" data-product="' + product + '" data-price="' + price + '" data-title="' + esc(title) + '">' +
      '전체 리포트 열기 · ' + comma(price) + '원</button>' +
      '<p class="lock-note">토스페이 · 카카오페이 · 신용카드 · 결제 후 즉시 열람 · <span class="lock-pass" data-product="pass">네 개 한 번에 6,900원</span></p>' +
      '</div></div>';
  }

  /* ------------------------------------------------------ 올인원 패스 배너 */
  function packBanner() {
    if (hasUnlock('pass')) return '';
    var left = ['deep', 'y2027', 'gunghap'].filter(function (p) { return !hasUnlock(p); });
    if (!left.length) return '';
    return '<aside class="pack-banner">' +
      '<div class="pack-badge sm">41% 할인</div>' +
      '<p class="pack-b-title">네 리포트를 한 번에 — 올인원 패스</p>' +
      '<p class="pack-b-desc">심화 사주 + 2027 신년 + 궁합 심화 + 개명·네이밍을 6,900원에 모두 엽니다. (정가 15,600원)</p>' +
      '<button class="btn btn-gold" data-product="pass" data-price="6900" data-title="올인원 종합 패키지">패키지로 열기 · 6,900원</button>' +
      '</aside>';
  }

  /* ------------------------------------------------------- 일주 팩트폭력 카드 */
  function iljuFactCard(r) {
    var il = iljuOf(r);
    if (!il) return '';
    return '<section class="ilju-card" id="iljuCard">' +
      '<div class="ilju-top">' +
      '<div class="ilju-seal"><b class="hanja">' + r.pillars.day.hanja + '</b><i>' + r.ilju.num + ' / 60</i></div>' +
      '<div class="ilju-head">' +
      '<p class="mcard-kicker">일주 한 줄 팩트폭력 · 60갑자 일주</p>' +
      '<h2 class="ilju-title">' + r.ilju.ko + '일주 <span>' + esc(il.epithet) + '</span></h2>' +
      '<div class="ilju-kw">' + il.kw.map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('') + '</div>' +
      '</div></div>' +
      '<blockquote class="ilju-hook">' + esc(il.hook) + '</blockquote>' +
      '<div class="ilju-cols">' +
      '<div><h4 class="minor">겉과 속, 진짜 강점과 약점</h4><p>' + esc(il.core) + '</p></div>' +
      '<div><h4 class="minor">연애·대인관계</h4><p>' + esc(il.love) + '</p>' +
      '<h4 class="minor">돈 버는 스타일·직업 적성</h4><p>' + esc(il.wealth) + '</p></div>' +
      '</div>' +
      '<div class="ilju-actions">' +
      '<button type="button" class="btn btn-gold sm" id="copyFact">한 줄 팩트 복사</button>' +
      '<button type="button" class="btn btn-line sm" id="saveCard2">공유 카드 저장</button>' +
      '</div>' +
      '<p class="ilju-foot small muted">같은 일주라도 월지·시주·대운에 따라 실제 삶은 달라집니다. 일주는 나를 보여 주는 기본 골격입니다.</p>' +
      '</section>';
  }

  /* ---------------------------------------------------- 신살·합충 배지와 요약 */
  function sinsalBlock(r) {
    var sn = r.sinsal || { list: [] };
    var inter = r.interactions || { natal: [], seun: [] };
    var sList = sn.list || [];
    var sBadges = sList.length
      ? sList.map(function (s) {
          return '<span class="sbadge"><b>' + esc(s.name) + '</b><i>' + esc(s.posKo.join('·')) + '</i></span>';
        }).join('')
      : '<span class="sbadge is-none">두드러진 신살 없음</span>';

    var sNotes = sList.map(function (s) {
      var info = R.SINSAL[s.key];
      if (!info) return '';
      return '<li class="snote">' +
        '<div class="snote-head"><b>' + esc(info.name) + ' <span class="hanja">' + info.hanja + '</span></b>' +
        '<span class="snote-pos">' + esc(s.posKo.join('·')) + ' · ' + esc(info.kw) + '</span></div>' +
        '<p>' + esc(info.short) + '</p>' +
        '<p class="snote-tip"><span class="good">+</span> ' + esc(info.good) + ' <span class="caution">!</span> ' + esc(info.caution) + '</p>' +
        '</li>';
    }).join('');

    var natal = inter.natal || [];
    var iBadges = natal.length
      ? natal.map(function (it) {
          return '<span class="ibadge"><b>' + esc(it.type) + '</b><i>' + esc(it.label) + '</i></span>';
        }).join('')
      : '<span class="ibadge is-none">두드러진 합충 없음</span>';
    var iNotes = natal.map(function (it) {
      var info = R.INTERACTION[it.type];
      return '<li class="inote"><b>' + esc(it.type) + '</b> <span class="inote-label">' + esc(it.label) + '</span>' +
        (info ? '<p>' + esc(info.short) + '</p>' : '') + '</li>';
    }).join('');

    var seun = r.seun2027;
    var seunInter = inter.seun || [];
    var seunHTML = '';
    if (seun) {
      seunHTML = '<div class="seun-box">' +
        '<div class="seun-head"><span class="seun-k">2027 세운</span>' +
        '<b class="hanja">' + seun.hanja + '</b> <span>' + seun.ko + '년 · ' + seun.animal + '의 해</span></div>' +
        '<p>내 일간 <b>' + E.STEMS[r.dayStem] + '</b> 기준으로 <b>' + esc(seun.godStem) + '·' + esc(seun.godBranch) + '</b>의 기운이 들어옵니다.</p>' +
        (seunInter.length
          ? '<p class="seun-inter"><b>세운이 건드리는 합·충</b> ' + seunInter.map(function (it) {
              return '<span class="sib">' + esc(it.type) + ' <i>' + esc(it.label) + '</i></span>';
            }).join(' ') + '</p>'
          : '<p class="seun-inter muted">세운과 사주 사이에 두드러진 합·충은 없습니다. 세운 십성의 기운만 차분히 보세요.</p>') +
        '</div>';
    }

    return '<section class="panel-block sinsal-block" id="sinsalBlock">' +
      '<h3 class="block-title">신살·합충 배지 <span class="small muted">어느 주에 걸렸는지 함께 봅니다</span></h3>' +
      '<div class="sbadges">' + sBadges + '</div>' +
      (sNotes ? '<ul class="snotes">' + sNotes + '</ul>' : '<p class="small muted">두드러진 신살은 없습니다. 일간과 오행의 균형으로 보세요.</p>') +
      '<h4 class="minor">합(合)·충(沖)·원진(怨嗔)</h4>' +
      '<div class="ibadges">' + iBadges + '</div>' +
      (iNotes ? '<ul class="inotes">' + iNotes + '</ul>' : '<p class="small muted">사주 네 기둥 안에 두드러진 합·충·원진이 없습니다. 담백한 구조입니다.</p>') +
      seunHTML +
      '</section>';
  }

  /* ------------------------------------------------------ 10년 대운 타임라인 */
  function daeunTimeline(r) {
    var d = r.daeun;
    if (!d || !d.list) return '';
    var steps = d.list.map(function (x, i) {
      var cur = d.current && d.current.index === i;
      return '<li class="ds' + (cur ? ' is-current' : '') + '">' +
        '<span class="ds-age">' + x.age + '~' + (x.age + 9) + '세</span>' +
        '<b class="ds-gz hanja ' + EL_CLASS[E.STEM_ELEM[x.stem]] + '">' + x.hanja + '</b>' +
        '<span class="ds-yr">' + x.year + '~' + x.endYear + '</span>' +
        '<span class="ds-god">' + x.godStem + '·' + x.godBranch + '</span>' +
        (cur ? '<span class="ds-now">지금</span>' : '') +
        '</li>';
    }).join('');
    var curHtml;
    if (d.current) {
      var tone = R.DAEUN_TONE[d.current.godStem];
      curHtml = '<div class="daeun-now">' +
        '<div class="daeun-now-head"><span class="dnt-k">현재 대운</span><b class="hanja">' + d.current.hanja + '</b>' +
        '<span>' + d.current.age + '~' + d.current.ageEnd + '세 · ' + d.current.year + '~' + d.current.endYear + '</span></div>' +
        (tone ? '<p class="daeun-now-headline">' + esc(tone.head) + ' <span class="muted">(' + d.current.godStem + '·' + d.current.godBranch + ')</span></p>' +
          '<p>' + esc(tone.body) + '</p><p class="daeun-tip">→ ' + esc(tone.tip) + '</p>' : '') +
        '</div>';
    } else {
      curHtml = '<p class="small muted">아직 첫 대운(만 ' + d.startAge + '세 무렵) 전입니다. 대운이 들어오기 전까지는 월주와 세운의 흐름을 봅니다.</p>';
    }
    var forwardTxt = d.forward ? '순행(順行)' : '역행(逆行)';
    return '<section class="panel-block daeun-block" id="daeunBlock">' +
      '<h3 class="block-title">10년 대운 타임라인</h3>' +
      '<p class="small muted daeun-intro">' + forwardTxt + ' 대운 · 대운수 ' + d.startAge + '세 (절입까지 ' +
      Math.round(d.days) + '일 ÷ 3' + (d.startMonths ? ' ≈ ' + d.startYears + '년 ' + d.startMonths + '개월' : '') + ') · 만 ' + d.ageNow + '세 · ' + d.nowYear + '년 기준</p>' +
      '<div class="daeun-scroll"><ol class="daeun-track">' + steps + '</ol></div>' +
      curHtml +
      '</section>';
  }

  /* ------------------------------------------------------- 사주 전체 화면 */
  function renderSaju(r) {
    var most = 0;
    for (var q = 1; q < 5; q++) if (r.counts[q] > r.counts[most]) most = q;
    var chips = '<div class="chips">' +
      '<span class="chip"><b>일간</b> ' + E.STEMS[r.dayStem] + ' ' + R.DAY_STEM[r.dayStem].ko + '</span>' +
      '<span class="chip"><b>신강도</b> ' + r.strength.grade + '</span>' +
      '<span class="chip"><b>용신</b> ' + r.yongsin.elemName + '(' + r.yongsin.elemHanja + ')</span>' +
      '<span class="chip"><b>기운</b> ' + E.ELEM[most] + ' ' + r.counts[most] + '</span>' +
      (r.gongmang ? '<span class="chip"><b>공망</b> ' + r.gongmang.join('·') + '</span>' : '') +
      (r.timeUnknown ? '<span class="chip"><b>시주</b> 미상</span>' : '') +
      '</div>';

    var deepTeaser = hasUnlock('deep') ? deepReport(r) : lockCard('deep', 3900,
      '심화 사주 풀이 — 여덟 글자의 전체 해석',
      '무료 풀이가 일간과 오행을 짚었다면, 심화 리포트는 이 명식이 실제로 어디에 쓰이는지를 다룹니다.',
      ['십성 8글자 개별 해석과 기질 구조', '신살·합충·원진 맞춤 해석과 2027 세운', '대운 8개 흐름과 현재 대운 분석', '용신·희신 개운 전략(색상·행동·피할 습관)', '분야별 심층(재물·일·연애·건강)'],
      deepSample(r));

    return iljuFactCard(r) + mulsangCard(r) + myeongTable(r) + chips +
      adSlot('wide', '명식 아래 광고') +
      sinsalBlock(r) +
      elementBlock(r) + freeReading(r) +
      adSlot('box', '본문 중간 광고') +
      daeunTimeline(r) +
      themeCards(r) +
      deepTeaser +
      packBanner() +
      adSlot('wide', '리포트 하단 광고') +
      '<section class="notice"><h4>계산 기준</h4>' +
      '<p>입춘·절입 시각은 태양 황경을 직접 계산해 구했고, 한국천문연구원 발표값과 분 단위까지 일치합니다' +
      '(2026년 입춘 2월 4일 05:02, 2027년 2월 4일 10:46 등). 표준시 변천과 1948~1988년 서머타임을 반영했습니다. ' +
      '일주는 율리우스 적일 기준 60갑자로, 시지는 ' +
      (r.input.hourBoundary === '0' ? '정시설(자시 23:00~01:00)' : '30분설(자시 23:30~01:30)') + '을 따랐습니다. ' +
      '음력 변환은 한국천문연구원(KASI) 음양력 데이터를 사용했습니다.</p>' +
      '<details class="meta"><summary>이 명식의 절입 정보</summary>' +
      '<p>절입: ' + (r.terms.prev ? r.terms.prev.name + ' ' + fmtDateTime(r.terms.prev.parts) : '-') +
      ' · 다음 절입: ' + (r.terms.next ? r.terms.next.name + ' ' + fmtDateTime(r.terms.next.parts) : '-') + '</p>' +
      '<p>입춘: ' + fmtDateTime(r.ipchun) + ' — 이 시각 이후 출생이므로 ' + r.sajuYear + '년 ' +
      E.STEMS[r.pillars.year.stem] + E.BRANCHES[r.pillars.year.branch] + '년으로 봅니다.</p>' +
      '<p>적용한 표준시: UTC' + (r.offsetMinutes >= 0 ? '+' : '-') +
      Math.floor(Math.abs(r.offsetMinutes) / 60) + ':' + pad(Math.round(Math.abs(r.offsetMinutes) % 60)) +
      (r.dst ? ' (서머타임 적용)' : '') + ' · 일주 경계: ' +
      (r.nextDayApplied ? '23:30 기준(조자시설)' : '자정 기준(야자시설)') + '</p>' +
      '</details>' +
      '<p class="notice-actions"><button type="button" class="link" id="clearSaved">이 기기에 저장된 입력 지우기</button></p>' +
      '</section>' +
      '<p class="to-guide"><a href="#guide">사주·만세력이 처음이라면 — 기초 가이드 읽어보기</a></p>';
  }

  /* --------------------------------------------- 심화 리포트 미리보기(블러) */
  function deepSample(r) {
    var gc = countGods(r);
    var pos = [['year', '연주'], ['month', '월주'], ['day', '일주'], ['hour', '시주']];
    var rows = pos.map(function (p) {
      var g = r.pillars[p[0]], god = r.gods[p[0]];
      if (!g) return '<tr><td>' + p[1] + '</td><td colspan="4">시각 미상</td></tr>';
      return '<tr><td>' + p[1] + '</td><td>' + E.STEMS[g.stem] + '</td><td>' + god.stem + '</td>' +
        '<td>' + E.BRANCHES[g.branch] + '</td><td>' + god.branch + '</td></tr>';
    }).join('');
    var d = r.daeun;
    var daeunRows = (d.list || []).slice(0, 5).map(function (x) {
      return '<tr><td class="age">' + x.age + '세~</td><td class="gz">' + x.hanja + '</td>' +
        '<td class="small">' + x.godStem + '·' + x.godBranch + '</td></tr>';
    }).join('');
    var sNames = (r.sinsal && r.sinsal.list || []).slice(0, 4).map(function (s) {
      return s.name + '(' + s.posKo.join('·') + ')';
    }).join(', ') || '두드러진 신살 없음';
    var iNames = (r.interactions && r.interactions.natal || []).slice(0, 4).map(function (it) {
      return it.type + ' ' + it.label;
    }).join(' · ') || '두드러진 합충 없음';
    var g = R.YONGSIN_GAEUN[r.yongsin.elem];
    return '<table class="tbl"><thead><tr><th>자리</th><th>천간</th><th>십성</th><th>지지</th><th>십성</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p><b>신살</b> ' + sNames + '<br><b>합충</b> ' + iNames + '</p>' +
      '<p><b>대운</b> ' + (d.forward ? '순행' : '역행') + ' · ' + d.startAge + '세 시작 · 현재 ' +
      (d.current ? d.current.hanja + '(' + d.current.godStem + '·' + d.current.godBranch + ')' : '첫 대운 전') + '</p>' +
      '<table class="tbl"><thead><tr><th>나이</th><th>대운</th><th>흐름</th></tr></thead><tbody>' + daeunRows + '</tbody></table>' +
      '<p><b>용신 개운</b> — ' + g.color + ' · ' + g.action + ' (피할 습관: ' + g.avoid + ')</p>' +
      '<p>' + fieldTexts(r).split('</p>')[0].replace(/<p>/g, '') + '</p>';
  }

  /* ---------------------------------------------------- 유료: 심화 리포트 */
  function deepReport(r) {
    var gc = countGods(r);
    var pos = [['year', '연주'], ['month', '월주'], ['day', '일주'], ['hour', '시주']];
    var godTable = '<table class="tbl"><thead><tr><th>자리</th><th>천간</th><th>십성</th><th>지지</th><th>십성</th></tr></thead><tbody>' +
      pos.map(function (p) {
        var g = r.pillars[p[0]], god = r.gods[p[0]];
        if (!g) return '<tr><td>' + p[1] + '</td><td colspan="4" class="muted">시각 미상</td></tr>';
        return '<tr><td>' + p[1] + '</td>' +
          '<td class="gz ' + EL_CLASS[E.STEM_ELEM[g.stem]] + '">' + E.STEMS[g.stem] + '</td><td>' + god.stem + '</td>' +
          '<td class="gz ' + EL_CLASS[E.BRANCH_ELEM[g.branch]] + '">' + E.BRANCHES[g.branch] + '</td><td>' + god.branch + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="small muted">지지의 십성은 각 지지의 본기(本氣) 천간을 기준으로 보았습니다.</p>' +
      '<ul class="dots">' + gc.sorted.map(function (x) {
        return '<li><b>' + x.name + '</b> ' + x.count + '개 — ' + R.TEN_GOD[x.name].text + '</li>';
      }).join('') + '</ul>';

    var d = r.daeun;
    var daeunRows = d.list.map(function (x, i) {
      var cur = d.current && d.current.index === i;
      var tone = R.DAEUN_TONE[x.godStem];
      return '<tr' + (cur ? ' class="is-current-row"' : '') + '>' +
        '<td class="age">' + x.age + '~' + (x.age + 9) + '세</td>' +
        '<td class="gz ' + EL_CLASS[E.STEM_ELEM[x.stem]] + '">' + x.hanja + (cur ? ' <span class="now-tag">현재</span>' : '') + '</td>' +
        '<td class="small">' + x.year + '~' + x.endYear + '</td>' +
        '<td class="small">' + x.godStem + '·' + x.godBranch + (tone ? ' — ' + tone.head : '') + '</td></tr>';
    }).join('');

    var curDaeunHTML = '';
    if (d.current) {
      var toneNow = R.DAEUN_TONE[d.current.godStem];
      curDaeunHTML = '<div class="deep-daeun-now">' +
        '<b>현재 대운 ' + d.current.hanja + ' (' + d.current.year + '~' + d.current.endYear + ', ' + d.current.age + '~' + d.current.ageEnd + '세)</b>' +
        (toneNow ? '<p>' + toneNow.head + '. ' + toneNow.body + '</p><p class="deep-tip">실천 — ' + toneNow.tip + '</p>' : '') +
        '</div>';
    } else {
      curDaeunHTML = '<p class="small muted">아직 첫 대운(' + d.startAge + '세 무렵) 전입니다.</p>';
    }

    var seun = '';
    for (var y = 2027; y <= 2036; y++) {
      var gz = E.yearGanzhi(y);
      seun += '<tr><td>' + y + '</td><td class="gz ' + EL_CLASS[E.STEM_ELEM[gz.stem]] + '">' + gz.hanja + '</td>' +
        '<td class="small">' + godPhrase(r.dayStem, gz.stem, gz.branch) + '</td></tr>';
    }

    var sList = (r.sinsal && r.sinsal.list) || [];
    var sinsalDeep = sList.length ? '<ul class="dots">' + sList.map(function (s) {
      var info = R.SINSAL[s.key];
      if (!info) return '';
      return '<li><b>' + s.name + ' <span class="hanja">' + info.hanja + '</span></b> — ' + s.posKo.join('·') +
        ' (' + s.bases.join(', ') + '). ' + info.short +
        '<br><span class="good">+</span> ' + info.good + ' <span class="caution">!</span> ' + info.caution + '</li>';
    }).join('') + '</ul>' : '<p class="small muted">두드러진 신살은 없습니다.</p>';

    var natalInter = (r.interactions && r.interactions.natal) || [];
    var interDeep = natalInter.length ? '<ul class="dots">' + natalInter.map(function (it) {
      var info = R.INTERACTION[it.type];
      return '<li><b>' + it.type + ' · ' + it.detail + '</b> — ' + it.label +
        (info ? '. ' + info.short + '<br><span class="good">+</span> ' + info.good + ' <span class="caution">!</span> ' + info.caution : '') + '</li>';
    }).join('') + '</ul>' : '<p class="small muted">사주 안에 두드러진 합·충·원진이 없습니다.</p>';

    var seunInter = (r.interactions && r.interactions.seun) || [];
    var seunInterHTML = seunInter.length
      ? '<ul class="dots">' + seunInter.map(function (it) {
          var info = R.INTERACTION[it.type];
          return '<li><b>' + it.type + '</b> ' + it.label + ' — ' + it.detail +
            (info ? '. ' + info.short + ' <span class="good">+</span> ' + info.good : '') + '</li>';
        }).join('') + '</ul>'
      : '<p class="small muted">2027 세운과 사주 사이에 두드러진 합·충은 없습니다.</p>';

    var gaeun = R.YONGSIN_GAEUN[r.yongsin.elem];
    var gaeunHTML = '<ul class="dots gaeun">' +
      '<li><b>색상</b> — ' + gaeun.color + ' 계열을 가까이 두세요.</li>' +
      '<li><b>공간·소품</b> — ' + gaeun.place + ' / ' + gaeun.item + '</li>' +
      '<li><b>행동</b> — ' + gaeun.action + '</li>' +
      '<li><b>피할 습관</b> — ' + gaeun.avoid + '</li>' +
      '</ul>' +
      '<p class="small muted">희신 ' + r.yongsin.heeName + '의 기운도 함께 채워 주면 용신이 더 안정됩니다. 기신 ' +
      r.yongsin.giName + '이 강한 날은 큰 결정을 미루세요.</p>';

    return '<section class="panel-block deep">' +
      '<h3 class="block-title">심화 리포트</h3>' +
      '<h4 class="minor">1. 여덟 글자의 십성 구조</h4>' + godTable +
      '<h4 class="minor">2. 용신과 희기신</h4>' +
      '<p>' + yongsinText(r) + '</p>' +
      '<h4 class="minor">3. 대운의 흐름 — 10년 타임라인</h4>' +
      '<p class="small muted">' + (d.forward ? '순행(順行)' : '역행(逆行)') + ' 대운 · ' + d.startAge + '세에 첫 대운이 시작됩니다(절입까지 ' + Math.round(d.days) + '일 ÷ 3).</p>' +
      curDaeunHTML +
      '<table class="tbl"><thead><tr><th>나이</th><th>대운</th><th>기간</th><th>흐름</th></tr></thead><tbody>' + daeunRows + '</tbody></table>' +
      '<h4 class="minor">4. 앞으로 10년 세운 (2027~2036)</h4>' +
      '<p class="small muted">2027 정미년은 내 일간 기준 <b>' + r.seun2027.godStem + '·' + r.seun2027.godBranch + '</b>의 해입니다.</p>' +
      seunInterHTML +
      '<table class="tbl"><thead><tr><th>연도</th><th>세운</th><th>흐름</th></tr></thead><tbody>' + seun + '</tbody></table>' +
      '<h4 class="minor">5. 신살 세부 해석</h4>' + sinsalDeep +
      '<h4 class="minor">6. 합·충·원진 세부 해석</h4>' + interDeep +
      '<h4 class="minor">7. 용신 기반 개운 전략</h4>' + gaeunHTML +
      '<h4 class="minor">8. 분야별 심층</h4>' + fieldTexts(r) +
      '<h4 class="minor">9. 실천 조언</h4>' + adviceText(r) +
      '</section>';
  }

  function godPhrase(dayStem, stem, branch) {
    var a = E.tenGod(dayStem, stem), b = E.tenGod(dayStem, E.BRANCH_MAIN_STEM[branch]);
    var map = {
      '비견': '자립·경쟁', '겁재': '동지·분산', '식신': '표현·여유', '상관': '재능·비판',
      '편재': '활동·재물', '정재': '안정·축적', '편관': '압박·성취', '정관': '질서·명예',
      '편인': '직관·탐구', '정인': '배움·보호'
    };
    return map[a] + ' / ' + map[b];
  }

  function yongsinText(r) {
    var y = r.yongsin;
    var base = y.strong
      ? '중심 기운이 강한 명식이므로, 넘치는 힘을 밖으로 흘려보내는 것이 핵심입니다. '
      : y.weak
        ? '중심 기운이 여린 명식이므로, 나를 도와주는 기운을 채워 균형을 잡는 것이 핵심입니다. '
        : '기운이 균형을 이루고 있어, 계절의 차고 더움을 조절하는 것이 핵심입니다. ';
    return base + '이 명식의 용신은 <b>' + y.elemName + '(' + y.elemHanja + ')</b>, 희신은 <b>' + y.heeName + '</b>입니다. ' +
      '용신은 부족한 곳을 채우고 넘치는 곳을 덜어 주는 오행으로, ' +
      E.ELEM[y.elem] + '의 기운을 가진 사람·공간·일과 가까워질 때 일이 풀립니다. ' +
      '반대로 기신인 <b>' + y.giName + '</b>이 지나치게 커지면 같은 실수가 반복될 수 있으니, ' +
      '그 기운이 강한 환경에서는 한 걸음 물러서는 것이 좋습니다. ' +
      '<span class="muted">용신론은 유파에 따라 견해가 다를 수 있어 참고용으로 보시길 권합니다.</span>';
  }

  function fieldTexts(r) {
    var gc = countGods(r).map;
    var jae = (gc['편재'] || 0) + (gc['정재'] || 0);
    var sik = (gc['식신'] || 0) + (gc['상관'] || 0);
    var gwan = (gc['편관'] || 0) + (gc['정관'] || 0);
    var in_ = (gc['편인'] || 0) + (gc['정인'] || 0);
    var bi = (gc['비견'] || 0) + (gc['겁재'] || 0);
    var female = r.input.gender === 'female';
    var spouseStar = female ? gwan : jae;

    var money = '<p><b>재물</b> — 재성(財星)이 ' + jae + '개, 식상(食傷)이 ' + sik + '개입니다. ' +
      (jae >= 3 ? '재물을 보는 눈이 밝고 돈이 오가는 자리에 자주 섭니다. 다만 들어온 만큼 나가기 쉬워, 수입의 일정 비율을 자동으로 떼어 두는 장치가 필요합니다.'
        : jae === 0 ? '재성이 드러나 있지 않아 돈을 좇기보다 실력을 쌓는 쪽이 결국 재물로 이어집니다. 급한 투자보다 꾸준한 적립이 유리합니다.'
          : '안정적인 재물 흐름을 만들 수 있는 구조입니다. 식상의 기운을 살려 내 기술과 콘텐츠를 수익으로 연결하면 좋습니다.') +
      (r.yongsin.elem === 3 || r.yongsin.elem === 4 ? ' 용신이 금·수에 있어 현금 흐름과 계약 관리에 특히 유리합니다.' : '') + '</p>';

    var work = '<p><b>일·직업</b> — 관성(官星) ' + gwan + '개, 인성(印星) ' + in_ + '개, 비겁 ' + bi + '개입니다. ' +
      (gwan >= 2 ? '조직 안에서 역할이 분명한 자리에 강합니다. 규칙과 평가가 있는 환경에서 실력이 인정받습니다.'
        : in_ >= 2 ? '배움과 자격이 힘이 됩니다. 전문 자격이나 연구·교육 쪽으로 깊이 들어가면 오래 갑니다.'
          : sik >= 2 ? '자기 재능을 직접 파는 일이 잘 맞습니다. 기획·창작·영업처럼 결과가 눈에 보이는 일에서 성과가 납니다.'
            : '한 곳에 오래 머물기보다 여러 역할을 겸하는 일이 어울립니다. 다만 마감을 정해 두지 않으면 벌인 일이 흩어집니다.') + '</p>';

    var love = '<p><b>연애·결혼</b> — ' + (female ? '관성' : '재성') + '이 배우자 자리로 ' + spouseStar + '개입니다. ' +
      (spouseStar === 0 ? '배우자 인연이 늦게 무르익는 편입니다. 서두르기보다 내 생활이 안정될 때 인연이 또렷해집니다.'
        : spouseStar === 1 ? '한 사람에게 집중하는 관계가 잘 맞습니다. 소개나 오랜 지인을 통해 인연이 이어지는 경우가 많습니다.'
          : '인연이 여러 번 오가며 사람을 통해 배우는 관계입니다. 선택의 순간에는 마음보다 생활의 리듬이 맞는지를 보세요.') +
      ' 일지가 <b>' + E.BRANCHES[r.dayBranch] + '(' + E.ANIMALS[r.dayBranch] + ')</b>이라, 가까운 사이에서는 ' +
      (r.dayBranch % 2 === 0 ? '정이 많고 표현이 직접적인 편입니다.' : '배려가 세밀하고 속마음을 아끼는 편입니다.') + '</p>';

    var weak = 0;
    for (var i = 1; i < 5; i++) if (r.counts[i] < r.counts[weak]) weak = i;
    var health = '<p><b>건강</b> — 오행 중 <b>' + E.ELEM[weak] + '</b>의 기운이 가장 약합니다. ' +
      ['간·눈·근육·수면의 리듬', '심장·혈액·수면의 질', '위장·소화·체중', '폐·호흡·피부', '신장·방광·수분'][weak] +
      ' 쪽이 피로가 쌓이기 쉬운 자리입니다. ' + (r.counts[weak] === 0 ? '해당 기운이 아예 없어 평소 의식적으로 채워 주는 것이 좋습니다.' : '무리한 일정이 반복될 때 먼저 신호가 옵니다.') + '</p>';

    return money + work + love + health;
  }

  function adviceText(r) {
    var y = r.yongsin;
    var g = R.YONGSIN_GAEUN[y.elem];
    var items = [
      '용신 <b>' + y.elemName + '</b>의 기운을 일상에 두세요 — ' + R.LUCK_BY_ELEM[y.elem].color + ' 소품, ' + R.LUCK_BY_ELEM[y.elem].dir + ' 방향의 자리, ' + R.LUCK_BY_ELEM[y.elem].item + '.',
      '개운 행동 — ' + g.action,
      '피할 습관 — ' + g.avoid + '.',
      r.strength.strong ? '혼자 결정하는 일이 많다면, 중요한 선택 앞에서 한 사람에게 먼저 말해 보세요. 강한 기운은 나눌 때 오래갑니다.'
        : '도움을 청하는 것을 미루지 마세요. 이 명식은 관계에서 힘을 받는 구조입니다.',
      '기신 <b>' + y.giName + '</b>이 강한 시기(대운·세운)에는 새 일을 벌이기보다 정리와 회복에 시간을 쓰는 편이 이득입니다.'
    ];
    return '<ul class="dots">' + items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
  }

  /* ------------------------------------------------- 시진(時辰) 시간표 */
  var BRANCH_HOURS = ['23:30~01:30', '01:30~03:30', '03:30~05:30', '05:30~07:30', '07:30~09:30', '09:30~11:30',
    '11:30~13:30', '13:30~15:30', '15:30~17:30', '17:30~19:30', '19:30~21:30', '21:30~23:30'];
  var YUKHAP = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };

  /* ---------------------------------------------------------- 오늘의 운세 */
  function todayFortune(r) {
    var now = kstNow();
    var p = E.pillarsAt(now.y, now.m, now.d, now.h, now.mi);
    var god = E.tenGod(r.dayStem, p.day.stem);
    var seedKey = now.y + '-' + now.m + '-' + now.d + '|' + r.dayStem + '|' + p.day.hanja;
    var base = { '비견': 58, '겁재': 54, '식신': 76, '상관': 66, '편재': 74, '정재': 72, '편관': 62, '정관': 70, '편인': 64, '정인': 72 }[god] || 65;
    var total = clamp(base + seeded(seedKey + 'T', -9, 12), 40, 96);
    var cats = [
      { key: 'money', name: '재물', v: clamp(base + seeded(seedKey + 'M', -14, 16), 30, 97) },
      { key: 'love', name: '연애·관계', v: clamp(base + seeded(seedKey + 'L', -14, 16), 30, 97) },
      { key: 'work', name: '일·공부', v: clamp(base + seeded(seedKey + 'W', -12, 16), 30, 97) },
      { key: 'health', name: '건강·컨디션', v: clamp(base + seeded(seedKey + 'H', -16, 14), 30, 97) }
    ];
    var T = R.TODAY[god];
    var pp = function (arr) { return arr[seeded(seedKey + arr.length + arr[0].slice(0, 4), 0, arr.length - 1)]; };
    var luck = R.LUCK_BY_ELEM[r.yongsin.elem];
    var goodBranch = YUKHAP[p.day.branch];
    var badBranch = (p.day.branch + 6) % 12;
    var advice = pick(M.ADVICE_ONE[god], seedKey + 'A');

    return '<section class="panel-block today-panel">' +
      '<div class="today-head">' +
      '<div><div class="today-date">' + fmtDate(now) + ' (' + DOW[now.dow] + ')</div>' +
      '<div class="today-iljin">오늘은 <b>' + p.day.hanja + '일</b> · ' + p.year.hanja + '년 ' + p.month.hanja + '월</div></div>' +
      '<div class="today-score"><b>' + total + '</b><span>점</span></div>' +
      '</div>' +
      '<div class="today-advice"><span class="ta-k">오늘의 한 줄</span><p>' + esc(advice) + '</p></div>' +
      '<p class="today-title">' + god + ' · ' + T.title + '</p>' +
      '<p class="today-lead">' + pp(T.total) + '</p>' +
      '<div class="today-cats">' + cats.map(function (c) {
        return '<div class="cat"><span class="cat-name">' + c.name + '</span>' +
          '<span class="cat-bar"><i style="width:' + c.v + '%"></i></span><span class="cat-num">' + c.v + '</span></div>';
      }).join('') + '</div>' +
      '<div class="time-pair">' +
      '<div class="time-card good"><span class="tc-k">길한 시간</span><b>' + E.BRANCHES[goodBranch] + '시 ' + BRANCH_HOURS[goodBranch] + '</b>' +
      '<span class="tc-d">일지와 육합(六合)하는 시진입니다. 중요한 연락·약속은 이때가 좋습니다.</span></div>' +
      '<div class="time-card bad"><span class="tc-k">피할 시간</span><b>' + E.BRANCHES[badBranch] + '시 ' + BRANCH_HOURS[badBranch] + '</b>' +
      '<span class="tc-d">일지와 충(沖)하는 시진입니다. 큰 결정·계약·지출은 미루세요.</span></div>' +
      '</div>' +
      '<div class="today-detail">' +
      '<p><b>재물</b> ' + pp(T.money) + '</p>' +
      '<p><b>관계</b> ' + pp(T.love) + '</p>' +
      '<p><b>일</b> ' + pp(T.work) + '</p>' +
      '</div>' +
      '<div class="luck-grid">' +
      '<div class="luck"><span>행운의 색</span><b>' + luck.color + '</b></div>' +
      '<div class="luck"><span>행운의 숫자</span><b>' + luck.number + '</b></div>' +
      '<div class="luck"><span>행운의 음식</span><b>' + M.FOOD[r.yongsin.elem] + '</b></div>' +
      '<div class="luck"><span>행운의 방향</span><b>' + luck.dir + '</b></div>' +
      '</div>' +
      dayCardBlock(r, now, p) +
      '<p class="small muted">오늘의 일진은 <b>' + p.day.hanja + '</b>로, 내 일간 <b>' + E.STEMS[r.dayStem] + '</b>과 ' + god + '의 관계를 이룹니다. ' +
      '운세는 같은 날이라도 명식에 따라 다르게 읽히므로, 참고와 즐거움으로 봐 주세요.</p>' +
      '</section>' + adSlot('wide', '오늘의 운세 하단 광고');
  }

  /* ------------------------------------------- 오늘의 일진 점괘 카드 + 스트릭 */
  function cardIndexFor(seed) { return seeded(seed, 0, M.DECK.length - 1); }

  function dayCardBlock(r, now, p) {
    var key = LS_DAY + dayKey(now);
    var saved = lsJSON(key, null);
    var seed = dayKey(now) + '|' + r.dayStem + '|' + p.day.branch;
    var idx = saved && typeof saved.i === 'number' ? saved.i : cardIndexFor(seed);
    var streak = lsJSON(LS_STREAK, { last: '', count: 0 }) || { last: '', count: 0 };
    var streakHTML = streak.count > 1
      ? '<span class="streak">🔥 ' + streak.count + '일 연속</span>'
      : '';

    if (saved) {
      var c = M.DECK[idx] || M.DECK[0];
      return '<div class="dcard-wrap">' +
        '<div class="dcard-head"><span class="dcard-k">오늘의 일진 점괘</span>' + streakHTML + '</div>' +
        '<div class="dcard is-drawn">' +
        '<div class="dcard-face">' +
        '<span class="dcard-hanja hanja">' + c.hanja + '</span>' +
        '<span class="dcard-ko">' + c.ko + ' · ' + c.kw + '</span>' +
        '<p class="dcard-msg">' + c.msg + '</p>' +
        '<span class="dcard-todo">오늘 이렇게: ' + c.todo + '</span>' +
        '</div></div>' +
        '<p class="dcard-note">내일 자정에 새 카드를 뽑을 수 있습니다. 매일 들르면 연속 기록이 쌓입니다.</p>' +
        '</div>';
    }
    return '<div class="dcard-wrap">' +
      '<div class="dcard-head"><span class="dcard-k">오늘의 일진 점괘</span>' + streakHTML + '</div>' +
      '<button type="button" class="dcard is-back" id="drawCard" aria-label="오늘의 점괘 카드 뽑기">' +
      '<span class="dcard-back-mark hanja">卜</span>' +
      '<span class="dcard-back-title">오늘의 카드 뽑기</span>' +
      '<span class="dcard-back-sub">하루에 한 장 · 열두 장의 점괘</span>' +
      '</button>' +
      '<p class="dcard-note">탭하면 오늘의 점괘 카드가 열립니다. 뽑은 카드는 내일까지 그대로 남습니다.</p>' +
      '</div>';
  }

  function drawDayCard() {
    if (!state.chart) { toast('먼저 명식을 만들어 주세요.'); return; }
    var now = kstNow();
    var p = E.pillarsAt(now.y, now.m, now.d, now.h, now.mi);
    var key = LS_DAY + dayKey(now);
    if (lsJSON(key, null)) return;
    var seed = dayKey(now) + '|' + state.chart.dayStem + '|' + p.day.branch;
    var idx = cardIndexFor(seed);
    lsSet(key, JSON.stringify({ i: idx, at: Date.now() }));

    var yest = dayKey(shiftDay(now, -1));
    var st = lsJSON(LS_STREAK, { last: '', count: 0 }) || { last: '', count: 0 };
    var count = st.last === yest ? (st.count || 0) + 1 : (st.last === dayKey(now) ? (st.count || 1) : 1);
    lsSet(LS_STREAK, JSON.stringify({ last: dayKey(now), count: count }));

    /* 오래된 카드 기록 정리 (30일) */
    try {
      var cutoff = shiftDay(now, -30);
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i);
        if (k && k.indexOf(LS_DAY) === 0) {
          var d = k.slice(LS_DAY.length);
          if (d < dayKey(cutoff)) localStorage.removeItem(k);
        }
      }
    } catch (e) {}

    $('#todayResult').innerHTML = todayFortune(state.chart);
    bindDynamic();
    var el = $('.dcard');
    if (el) el.classList.add('flip');
    toast('오늘의 점괘 카드를 뽑았습니다. ' + (count > 1 ? count + '일 연속!' : ''));
  }

  /* ------------------------------------------------------- 2027 신년운세 */
  var MONTH_LINE = {
    '비견': '내 힘으로 밀고 나가기 좋은 달. 혼자 결정할 일이 늘어납니다.',
    '겁재': '사람과 돈이 함께 오가는 달. 약속과 지출을 문서로 남기세요.',
    '식신': '여유와 표현이 살아나는 달. 시작한 일이 술술 풀립니다.',
    '상관': '재능이 드러나는 달. 말이 날카로워지지 않게 주의하세요.',
    '편재': '활동범위가 넓어지는 달. 큰 지출은 한 번 더 확인하세요.',
    '정재': '재물이 안정되는 달. 저축과 정산에 좋습니다.',
    '편관': '압박과 성취가 함께 오는 달. 목표를 하나로 좁히세요.',
    '정관': '평판과 자리가 오르는 달. 격식 있는 자리에서 좋은 인상.',
    '편인': '생각이 깊어지는 달. 공부와 정리에 유리합니다.',
    '정인': '도움과 배움이 따르는 달. 윗사람의 조언이 힘이 됩니다.'
  };

  function monthGanzhiList(gz) {
    var out = [];
    for (var i = 0; i < 12; i++) {
      var stem = ((gz.stem % 5) * 2 + 2 + i) % 10;
      var branch = (2 + i) % 12;
      out.push({ stem: stem, branch: branch, hanja: E.STEMS[stem] + E.BRANCHES[branch] });
    }
    return out;
  }

  function renderNewYear(r) {
    var y = 2027, gz = E.yearGanzhi(y);
    var godStem = E.tenGod(r.dayStem, gz.stem);
    var godBranch = E.tenGod(r.dayStem, E.BRANCH_MAIN_STEM[gz.branch]);
    var txt = R.Y2027[r.dayStem];
    var deep = hasUnlock('y2027');
    var names = ['2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월', '1월(이듬해)'];
    var mg = monthGanzhiList(gz);

    var months = mg.map(function (m, i) {
      var g = E.tenGod(r.dayStem, m.stem);
      return '<tr><td class="small">' + names[i] + '</td><td class="gz ' + EL_CLASS[E.STEM_ELEM[m.stem]] + '">' + m.hanja + '</td>' +
        '<td class="small"><b>' + g + '</b> · ' + MONTH_LINE[g] + '</td></tr>';
    }).join('');

    return '<section class="panel-block newyear">' +
      '<div class="ny-head"><div class="ny-year">' + y + '</div>' +
      '<div><div class="ny-gz"><span class="hanja">' + gz.hanja + '</span> 정미년(丁未年)</div>' +
      '<div class="ny-sub">천간 <b>정(丁) 화</b> · 지지 <b>미(未) 토</b> · 띠 ' + E.ANIMALS[gz.branch] + '</div></div></div>' +
      '<p class="lead">' + txt.head + '</p>' +
      '<p>' + txt.body + '</p>' +
      '<div class="ny-god">내 일간 <b>' + E.STEMS[r.dayStem] + '</b> 기준으로, 2027년은 <b>' + godStem + '·' + godBranch + '</b>의 해입니다.</div>' +
      '<ul class="dots big">' + txt.keys.map(function (k) { return '<li>' + k + '</li>'; }).join('') + '</ul>' +
      adSlot('wide', '신년운세 본문 광고') +
      (deep
        ? '<h4 class="minor">월별 흐름</h4><table class="tbl"><thead><tr><th>월</th><th>월건</th><th>흐름</th></tr></thead><tbody>' + months + '</tbody></table>' +
        '<h4 class="minor">분야별</h4>' + newYearFields(r, gz) +
        '<h4 class="minor">2027년을 보내는 법</h4>' + newYearAdvice(r, gz)
        : lockCard('y2027', 2900, '2027 신년운세 전체 보기',
          '한 해의 흐름은 세운(歲運)과 월건(月建)이 만나는 지점에서 갈립니다. 12개월 흐름과 분야별 대응을 담았습니다.',
          ['2027년 12개월 월별 흐름 표', '재물·일·관계·건강 분야별 전망', '조심해야 할 시기와 밀어붙일 시기', '올해의 실천 조언'],
          '<table class="tbl"><thead><tr><th>월</th><th>월건</th><th>흐름</th></tr></thead><tbody>' +
          mg.slice(0, 4).map(function (m, i) {
            return '<tr><td>' + names[i] + '</td><td>' + m.hanja + '</td><td>' + MONTH_LINE[E.tenGod(r.dayStem, m.stem)] + '</td></tr>';
          }).join('') + '</tbody></table>')) +
      packBanner() +
      '</section>';
  }

  function newYearFields(r, gz) {
    var god = E.tenGod(r.dayStem, gz.stem);
    var group = R.TEN_GOD[god].group;
    var line = {
      '자아': '올해는 내 이름으로 무언가를 시작하기 좋은 해입니다. 다만 사람을 가려 사귀지 않으면 에너지가 흩어집니다.',
      '표현': '올해는 재능을 밖으로 꺼내는 해입니다. 결과물을 남기는 습관이 1년의 성과를 만듭니다.',
      '재물': '올해는 돈과 사람이 직접 움직입니다. 버는 힘보다 지키는 규칙이 성과를 좌우합니다.',
      '사회': '올해는 자리와 책임이 주어집니다. 평가받는 자리에서 실력을 증명하기 좋습니다.',
      '학습': '올해는 배움과 준비의 해입니다. 자격과 공부에 투자한 시간이 오래 남습니다.'
    }[group];
    return '<p>' + line + '</p>' +
      '<p><b>재물</b> — ' + (group === '재물' ? '수입의 길이 여러 갈래로 열립니다. 다만 지출도 함께 커지므로 비율을 정해 두세요.' : '큰 변화보다 안정적인 흐름입니다. 고정 지출을 정리하면 여유가 생깁니다.') + '</p>' +
      '<p><b>일·관계</b> — ' + (group === '사회' ? '책임이 늘지만 그만큼 인정받습니다. 상사·동료와의 약속을 지키는 것이 가장 큰 무기입니다.' : '새로운 인연보다 기존의 관계를 깊게 하는 해입니다. 소개와 협업에서 기회가 옵니다.') + '</p>' +
      '<p><b>건강</b> — ' + (gz.branch === 7 ? '미(未)토의 기운으로 소화기와 체력 관리가 관건입니다. 식사 시간을 규칙적으로 두세요.' : '무리한 일정이 반복되면 체력이 먼저 신호를 보냅니다. 수면을 최우선으로 두세요.') + '</p>';
  }

  function newYearAdvice(r, gz) {
    var items = [
      '2027년 상반기(2~7월)에 시작한 일은 하반기에 결실이 옵니다. 미루지 말고 봄에 씨앗을 심으세요.',
      '세운 ' + gz.hanja + '의 기운과 내 용신 ' + r.yongsin.elemName + '이 만나는 5~7월이 가장 힘을 쓰기 좋은 구간입니다.',
      '충(沖)의 달에는 큰 계약이나 이사를 피하고, 확인과 정리에 시간을 쓰세요.'
    ];
    return '<ul class="dots">' + items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
  }

  /* ------------------------------------------------------------- 궁합 */
  function branchRelation(a, b) {
    var sets = {
      '육합': [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]],
      '충': [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]],
      '형': [[2, 5], [2, 8], [5, 8], [1, 10], [4, 4], [0, 3], [6, 6], [9, 9], [11, 11], [1, 1], [10, 10], [7, 7]],
      '파': [[0, 9], [1, 4], [2, 11], [3, 6], [5, 8], [7, 10]]
    };
    var triples = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
    for (var t = 0; t < triples.length; t++) {
      if (triples[t].indexOf(a) >= 0 && triples[t].indexOf(b) >= 0) return '삼합';
    }
    var order = ['육합', '충', '형', '파'];
    for (var i = 0; i < order.length; i++) {
      var pair = sets[order[i]];
      for (var j = 0; j < pair.length; j++) {
        if ((pair[j][0] === a && pair[j][1] === b) || (pair[j][0] === b && pair[j][1] === a)) return order[i];
      }
    }
    if (a === b) return '형';
    return '무관';
  }

  function elementRelation(a, b) {
    if (a === b) return 'same';
    if ((a + 1) % 5 === b) return 'give';
    if ((b + 1) % 5 === a) return 'take';
    if ((a + 2) % 5 === b) return 'control';
    return 'controlled';
  }

  function gunghapData(A, B) {
    var rel = elementRelation(A.dayElem, B.dayElem);
    var br = branchRelation(A.dayBranch, B.dayBranch);
    var g1 = R.GUNGHAP.dayElem[rel], g2 = R.GUNGHAP.branch[br];
    var fill = 0;
    for (var i = 0; i < 5; i++) {
      if (A.counts[i] === 0 && B.counts[i] > 0) fill += 4;
      if (B.counts[i] === 0 && A.counts[i] > 0) fill += 4;
    }
    fill = Math.min(fill, 20);
    var raw = (g1.score * 0.45 + g2.score * 0.45 + (fill / 20) * 10);
    var score = clamp(Math.round(raw), 20, 97);
    return { rel: rel, br: br, fill: fill, score: score, dayElem: g1, branch: g2 };
  }

  function miniMyeong(r, tag) {
    return '<div class="mini-me"><span class="mini-tag">' + tag + '</span>' +
      '<b>' + (r.input.name ? esc(r.input.name) : '이름 없음') + '</b>' +
      '<span class="mini-gz">' + r.pillars.year.hanja + ' · ' + r.pillars.month.hanja + ' · ' + r.pillars.day.hanja +
      (r.pillars.hour ? ' · ' + r.pillars.hour.hanja : '') + '</span>' +
      '<span class="small muted">' + E.ELEM[r.dayElem] + ' 일간 · ' + (r.input.gender === 'female' ? '여' : '남') + '</span></div>';
  }

  function renderGunghap(A, B) {
    if (!A || !B) {
      return '<section class="panel-block empty-state"><p>두 사람의 생년월일시를 입력하면 궁합을 봅니다.</p>' +
        '<p class="small muted">내 명식을 먼저 만들면 ‘궁합 초대 링크’를 복사해 상대에게 보낼 수 있습니다.</p>' +
        '<button class="btn btn-ghost switch-tab" data-tab="saju">내 명식 만들기</button></section>';
    }
    var d = gunghapData(A, B);
    var deep = hasUnlock('gunghap');
    var who = function (r, i) { return (r.input.name ? esc(r.input.name) : (i === 0 ? '첫 번째 사람' : '두 번째 사람')); };
    var summary = who(A, 0) + ' · ' + who(B, 1) + ' — ' + d.score + '점, ' + d.dayElem.label;
    return '<section class="panel-block gunghap">' +
      '<div class="gh-score">' +
      '<svg viewBox="0 0 120 120" class="gh-ring" role="img" aria-label="궁합 점수 ' + d.score + '점"><circle cx="60" cy="60" r="52" class="ring-bg"/>' +
      '<circle cx="60" cy="60" r="52" class="ring-fg" stroke-dasharray="' + (2 * Math.PI * 52).toFixed(1) + '" stroke-dashoffset="' +
      (2 * Math.PI * 52 * (1 - d.score / 100)).toFixed(1) + '"/></svg>' +
      '<div class="gh-num"><b>' + d.score + '</b><span>점</span></div></div>' +
      '<div class="gh-sum"><p class="lead">' + d.dayElem.label + ' · ' + d.branch.label + '</p>' +
      '<p>' + d.dayElem.text + '</p><p>' + d.branch.text + '</p></div>' +
      '<div class="gh-pair">' + miniMyeong(A, 'A') + miniMyeong(B, 'B') + '</div>' +
      '<div class="gh-bars">' +
      bar('일간의 관계', d.dayElem.score) + bar('일지의 관계', d.branch.score) + bar('오행 보완', 60 + d.fill) +
      '</div>' +
      '<div class="gh-share">' +
      '<button type="button" class="btn btn-line sm" id="copyGhSummary">결과 요약 복사</button>' +
      '<button type="button" class="btn btn-line sm" id="copyInvite2">친구에게 궁합 초대</button>' +
      '</div>' +
      adSlot('wide', '궁합 결과 광고') +
      (deep ? gunghapDeep(A, B, d) : lockCard('gunghap', 4900, '궁합 심화 — 오래 가는 관계의 조건',
        '점수 뒤에 있는 실제 생활의 문제를 다룹니다. 두 사람의 십성과 대운을 겹쳐 읽었습니다.',
        ['두 사람의 십성으로 본 관계의 역할 구조', '생활 리듬·재물·갈등 해소법', '앞으로 3년, 두 사람의 시기별 흐름', '이 관계를 오래 가게 하는 구체적 약속'],
        '<p>' + d.dayElem.text.slice(0, 80) + '…</p><p>' + d.branch.text.slice(0, 80) + '…</p>')) +
      packBanner() +
      '</section>';
  }

  function bar(label, v) {
    return '<div class="cat"><span class="cat-name">' + label + '</span><span class="cat-bar"><i style="width:' + clamp(v, 0, 100) + '%"></i></span><span class="cat-num">' + Math.round(v) + '</span></div>';
  }

  function gunghapDeep(A, B, d) {
    var aGod = R.DAY_STEM[A.dayStem], bGod = R.DAY_STEM[B.dayStem];
    var conflict = d.br === '충' || d.br === '형' || d.br === '파';
    return '<h3 class="block-title" style="margin-top:22px">궁합 심화</h3>' +
      '<h4 class="minor">역할 구조</h4>' +
      '<p>A는 <b>' + aGod.ko + '</b>, B는 <b>' + bGod.ko + '</b>입니다. ' +
      (d.rel === 'give' || d.rel === 'take' ? '한쪽이 다른 쪽의 기운을 채워 주는 구조로, 받는 쪽이 편안함을 느끼는 대신 주는 쪽의 피로가 쌓이기 쉽습니다. 주는 쪽이 자기 시간을 확보하는 것이 관계 유지의 핵심입니다.'
        : d.rel === 'same' ? '같은 기운끼리 만나 이해가 빠르지만, 둘 다 물러서지 않으면 정체됩니다. 결정권을 미리 나누어 두면 훨씬 편해집니다.'
          : '서로 다른 기운이 부딪히며 균형을 잡는 구조입니다. 한쪽이 리드하고 다른 쪽이 조율하는 역할이 자연스럽게 정해집니다.') + '</p>' +
      '<h4 class="minor">생활 리듬</h4>' +
      '<p>' + (conflict ? '두 사람은 생활 속도가 다릅니다. 한쪽은 빠르게 결정하고 다른 쪽은 확인을 원합니다. 주중과 주말의 역할을 미리 정해 두면 마찰이 크게 줄어듭니다.'
        : '생활 리듬이 잘 맞는 편입니다. 함께 있는 시간이 길어도 피로가 적고, 취향이 겹치는 부분이 많습니다.') + '</p>' +
      '<h4 class="minor">재물과 가계</h4>' +
      '<p>두 사람의 오행을 겹쳐 보면 ' +
      (d.fill === 0 ? '서로에게 없는 기운이 거의 없어, 오행이 겹치는 배합입니다. ' +
        '취향이 비슷한 대신 부족한 부분도 닮아 있으니, 생활의 빈 곳을 함께 채우는 노력이 필요합니다.'
        : d.fill >= 12 ? '서로에게 없는 기운을 ' + d.fill + '만큼 채워 주는 배합입니다. 함께 살면 생활이 안정되는 편입니다.'
          : '서로에게 없는 기운이 조금씩(' + d.fill + ') 채워집니다. 돈을 쓰는 방식이 닮아 있으니 공동 지출의 한도를 정해 두는 것이 좋습니다.') + '</p>' +
      '<h4 class="minor">앞으로 3년</h4>' +
      '<p>2027년은 두 사람 모두에게 ' + E.yearGanzhi(2027).hanja + ' 세운이 들어옵니다. ' +
      'A에게는 ' + E.tenGod(A.dayStem, E.yearGanzhi(2027).stem) + ', B에게는 ' + E.tenGod(B.dayStem, E.yearGanzhi(2027).stem) +
      '의 기운이 오므로, ' + (conflict ? '서로의 속도를 맞추는 대화가 특히 중요한 해입니다.' : '함께 무언가를 시작하기 좋은 해입니다.') + '</p>' +
      '<h4 class="minor">오래 가는 약속</h4>' +
      '<ul class="dots"><li>감정이 올라올 때 30분 뒤에 다시 이야기하기로 정해 두세요.</li>' +
      '<li>각자의 혼자만의 시간을 주 1회는 반드시 확보하세요.</li>' +
      '<li>돈에 관한 이야기는 월 1회, 정해진 날에 짧게 하세요.</li></ul>';
  }

  /* ======================================================== 이름풀이 */
  var EL_HANJA = ['木', '火', '土', '金', '水'];

  function nameSyllableBoxes(nr) {
    return nr.syllables.map(function (s, i) {
      var isSur = i < nr.surCount;
      return '<div class="nb-syl' + (isSur ? ' is-sur' : '') + '">' +
        '<span class="nb-char">' + s.char + '</span>' +
        '<span class="nb-jamo hanja">' + s.cho + s.jung + (s.jong || '') + '</span>' +
        '<span class="nb-el">' +
        '<i class="' + EL_CLASS[s.eCho] + '">' + E.ELEM[s.eCho] + '</i>' +
        (s.eJong != null ? '<i class="' + EL_CLASS[s.eJong] + '">' + E.ELEM[s.eJong] + '</i>' : '<i class="nb-none">—</i>') +
        '</span>' +
        '<span class="nb-stroke">' + s.stroke + '획</span>' +
        '</div>';
    }).join('');
  }

  function nameFlowBlock(nr) {
    if (!nr.flow.length) return '';
    var scoreTxt = nr.flowScore >= nr.flow.length ? '발음의 흐름이 기운을 살리는 쪽으로 이어집니다.'
      : nr.flowScore >= nr.flow.length * 0.3 ? '흐름이 대체로 무난합니다.'
        : '발음 사이에 누르는 관계가 있어, 흐름을 부드럽게 만드는 이름이 더 좋습니다.';
    var rows = nr.flow.map(function (f) {
      var cls = f.rel.good > 0 ? 'good' : f.rel.good < 0 ? 'bad' : 'mid';
      return '<li class="nf-row">' +
        '<span class="nf-pair hanja">' + f.from.char + ' → ' + f.to.char + '</span>' +
        '<span class="nf-el ' + EL_CLASS[f.from.eCho] + '">' + E.ELEM[f.from.eCho] + '</span>' +
        '<span class="nf-arrow">' + (f.rel.good > 0 ? '→' : f.rel.good < 0 ? '⤳' : '·') + '</span>' +
        '<span class="nf-el ' + EL_CLASS[f.to.eCho] + '">' + E.ELEM[f.to.eCho] + '</span>' +
        '<span class="nf-label ' + cls + '">' + f.rel.label + '</span></li>';
    }).join('');
    return '<div class="name-flow"><ul class="nf-list">' + rows + '</ul>' +
      '<p class="nf-sum">' + scoreTxt + '</p></div>';
  }

  function nameFitBlock(nr) {
    if (!nr.fit) {
      return '<section class="panel-block"><h3 class="block-title">사주와의 조화</h3>' +
        '<p class="small muted">사주 명식을 먼저 만들면, 이 이름이 부족한 기운을 채워 주는지까지 함께 볼 수 있습니다.</p>' +
        '<button type="button" class="btn btn-ghost sm switch-tab" data-tab="saju">사주 먼저 보기</button></section>';
    }
    var f = nr.fit;
    var verdict = f.score >= 74 ? '이름이 사주를 잘 받쳐 줍니다'
      : f.score >= 55 ? '무난하게 어울리지만 한 가지 기운이 아쉽습니다'
        : '사주가 필요로 하는 기운을 이름이 채우지 못합니다';
    var lines = [];
    lines.push('이 사주의 용신은 <b>' + f.yongName + '(' + EL_HANJA[f.yong] + ')</b>입니다. 이름에는 ' + f.yongName + '의 소리가 ' + f.yongCount + '개 들어 있습니다.');
    if (f.stillLacks.length) {
      lines.push('사주에서 아예 비어 있는 기운은 <b>' + f.stillLacks.map(function (e) { return E.ELEM[e]; }).join('·') + '</b>인데, 이름으로는 채워지지 않았습니다.');
    }
    if (f.fills.length) {
      lines.push('사주에 없던 <b>' + f.fills.map(function (e) { return E.ELEM[e]; }).join('·') + '</b>의 기운을 이름이 보태 주고 있습니다. 이 부분은 이름의 장점입니다.');
    }
    if (f.giCount >= 2) lines.push('기신인 ' + f.giName + '의 소리가 ' + f.giCount + '개로 조금 많습니다. 지나치면 같은 자리에서 반복해 막힐 수 있습니다.');
    return '<section class="panel-block"><h3 class="block-title">사주와의 조화</h3>' +
      '<div class="name-fit"><div class="gh-score sm">' +
      '<svg viewBox="0 0 120 120" class="gh-ring" role="img" aria-label="이름과 사주의 조화 ' + f.score + '점"><circle cx="60" cy="60" r="52" class="ring-bg"/>' +
      '<circle cx="60" cy="60" r="52" class="ring-fg" stroke-dasharray="' + (2 * Math.PI * 52).toFixed(1) + '" stroke-dashoffset="' +
      (2 * Math.PI * 52 * (1 - f.score / 100)).toFixed(1) + '"/></svg>' +
      '<div class="gh-num"><b>' + f.score + '</b><span>점</span></div></div>' +
      '<div class="name-fit-txt"><p class="lead">' + verdict + '</p>' +
      lines.map(function (t) { return '<p class="small">' + t + '</p>'; }).join('') + '</div></div></section>';
  }

  function nameGridTable(nr) {
    return '<table class="tbl name-grid"><thead><tr><th>격</th><th>운</th><th>획수</th><th>수리</th><th>판정</th></tr></thead><tbody>' +
      nr.grids.map(function (g) {
        return '<tr><td>' + g.key + '</td><td class="small">' + g.label + '</td>' +
          '<td class="age">' + g.sum + '</td>' +
          '<td class="small"><b>' + g.su.n + ' ' + g.su.name + '</b> — ' + g.su.note + '</td>' +
          '<td><span class="su-badge ' + (g.su.g === '길' ? 'is-good' : 'is-bad') + '">' + g.su.g + '</span></td></tr>';
      }).join('') + '</tbody></table>';
  }

  function nameLock(nr) {
    if (hasUnlock('name')) return nameDeep(nr);
    return lockCard('name', 3900, '심층 개명·네이밍 리포트',
      '지금 이름의 어느 소리가 부족한지, 어떤 획수 배합이 네 격을 모두 길수로 만드는지 구체적으로 계산해 드립니다. 상호·브랜드 이름에도 같은 기준을 적용합니다.',
      ['사주 용신에 맞춘 자원오행 처방', '음절별 진단과 소리 골격 후보', '네 격을 모두 길수로 만드는 획수 조합', '상호·브랜드 네이밍 원칙과 예시', '개명 시 확인해야 할 행정 절차 안내'],
      '<table class="tbl"><tbody><tr><td>원격</td><td>' + nr.grids[0].sum + '획</td><td>' + nr.grids[0].su.name + '</td></tr>' +
      '<tr><td>형격</td><td>' + nr.grids[1].sum + '획</td><td>' + nr.grids[1].su.name + '</td></tr>' +
      '<tr><td>이격</td><td>' + nr.grids[2].sum + '획</td><td>' + nr.grids[2].su.name + '</td></tr>' +
      '<tr><td>정격</td><td>' + nr.grids[3].sum + '획</td><td>' + nr.grids[3].su.name + '</td></tr></tbody></table>');
  }

  function nameDeep(nr) {
    var surSum = 0;
    nr.syllables.slice(0, nr.surCount).forEach(function (s) { surSum += s.stroke; });
    var combos = NAMING.prescribedStrokes(surSum);
    var needElem = nr.fit ? nr.fit.yong : nr.dom;
    var cands = NAMING.soundCandidates(needElem, 8);

    var prescribe = nr.fit
      ? '<p>이 사주는 <b>' + nr.fit.yongName + '(' + EL_HANJA[nr.fit.yong] + ')</b>의 기운이 용신입니다. 이름의 소리에서 ' + nr.fit.yongName + ' 계열(초성 ' +
        ['ㄱ·ㅋ', 'ㄴ·ㄷ·ㄹ·ㅌ', 'ㅁ·ㅂ·ㅍ', 'ㅅ·ㅈ·ㅊ', 'ㅇ·ㅎ'][nr.fit.yong] + ')을 한 곳 더 두면 부족한 기운이 채워집니다. ' +
        '반대로 기신인 ' + nr.fit.giName + ' 계열은 두 곳을 넘기지 않는 것이 좋습니다.</p>'
      : '<p>사주 명식을 함께 보면 용신에 맞춘 처방을 드릴 수 있습니다. 지금은 이름 자체의 균형을 기준으로 조언합니다.</p>';

    var sylDiag = '<ul class="dots">' + nr.syllables.map(function (s, i) {
      var role = i < nr.surCount ? '성(姓)' : '이름 ' + (i - nr.surCount + 1) + '번째 글자';
      return '<li><b>' + s.char + '</b> (' + role + ') — 초성 ' + s.cho + '은 ' + E.ELEM[s.eCho] + ', ' +
        (s.jong ? '받침 ' + s.jong + '은 ' + E.ELEM[s.eJong] : '받침 없음') + ', ' + s.stroke + '획. ' +
        (s.yinyang === 'yang' ? '양성모음이라 밖으로 뻗는 소리입니다.' : s.yinyang === 'eum' ? '음성모음이라 안으로 모으는 소리입니다.' : '중성모음이라 중심을 잡는 소리입니다.') + '</li>';
    }).join('') + '</ul>';

    var strokeAdvice = combos.length
      ? '<p>성 ' + surSum + '획을 그대로 두고 이름 두 글자의 획수를 아래처럼 맞추면, 원·형·이·정 네 격이 모두 길수가 됩니다.</p>' +
        '<table class="tbl"><thead><tr><th>이름 획수</th><th>원격</th><th>형격</th><th>이격</th><th>정격</th></tr></thead><tbody>' +
        combos.slice(0, 6).map(function (c) {
          return '<tr><td class="age">' + c.a + ' + ' + c.b + '</td>' +
            c.grids.map(function (g) { return '<td class="small">' + g.n + ' ' + g.name + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>' +
        '<p class="small muted">획수만 맞추는 것이 아니라, 소리의 오행과 뜻이 함께 맞아야 좋은 이름입니다. 획수는 기준 중 하나로 보세요.</p>'
      : '<p>현재 성 획수로는 네 격을 모두 길수로 맞추기 어렵습니다. 성을 그대로 두고 이름 첫 글자 획수를 조정하거나, 두 글자 이름 대신 한 글자 이름도 검토해 보세요.</p>';

    return '<section class="panel-block deep">' +
      '<h3 class="block-title">심층 개명·네이밍 리포트</h3>' +
      '<h4 class="minor">1. 자원오행 처방</h4>' + prescribe +
      '<h4 class="minor">2. 음절별 진단</h4>' + sylDiag +
      '<h4 class="minor">3. 네 격을 길수로 만드는 획수</h4>' + strokeAdvice +
      '<h4 class="minor">4. 소리 골격 후보 (' + E.ELEM[needElem] + ' 계열)</h4>' +
      '<p>용신 ' + E.ELEM[needElem] + '의 초성으로 시작하는 음절 예시입니다. 실제 이름은 한자 뜻과 가족의 뜻을 함께 놓고 정하세요.</p>' +
      '<div class="name-cands">' + cands.map(function (c) { return '<span class="cand hanja">' + c + '</span>'; }).join('') + '</div>' +
      '<h4 class="minor">5. 상호·브랜드 네이밍 원칙</h4>' +
      '<ul class="dots">' +
      '<li>상호는 <b>두 글자</b>로 두고, 첫 글자의 초성은 용신 계열, 둘째는 기신을 피하는 소리로 잡으세요.</li>' +
      '<li>부르기 쉬운 소리(받침이 무겁지 않은 소리)가 검색과 입소문에 유리합니다.</li>' +
      '<li>상호의 총 획수가 위 표의 길수 중 하나에 들어오면 수리상으로도 무리가 없습니다.</li>' +
      '<li>한자로 쓸 경우 뜻이 겹치지 않게, 같은 부수가 두 번 들어가지 않도록 고르세요.</li>' +
      '</ul>' +
      '<h4 class="minor">6. 개명 절차 안내</h4>' +
      '<p>이름을 바꾸려면 가정법원에 개명허가 신청을 하고(성년 기준), 허가 후 주민등록 정정을 거쳐야 합니다. 학교·직장·금융기관 등에 변경 사실을 따로 알려야 하므로, 개명 전에 사용 중인 이름의 범위를 먼저 정리해 두세요.</p>' +
      '<h4 class="minor">7. 요약</h4>' +
      '<p>이 이름의 중심 기운은 <b>' + E.ELEM[nr.dom] + '</b>이고 조화 점수는 ' + nr.score + '점입니다. ' +
      (nr.score >= 70 ? '지금 이름을 그대로 쓰셔도 좋습니다. 아래 처방은 더 다듬고 싶을 때 참고하세요.'
        : '지금 이름을 급히 바꿀 필요는 없습니다. 다만 위의 소리·획수 기준을 알아 두면 상호나 아이 이름을 정할 때 도움이 됩니다.') + '</p>' +
      '</section>';
  }

  function renderNameResult() {
    var box = $('#nameResult');
    if (!box) return;
    if (!state.name) {
      box.innerHTML = '<section class="panel-block empty-state"><p>이름을 입력하면 소리의 오행과 수리를 풀어 드립니다.</p></section>';
      return;
    }
    var nr = NAMING.analyze(state.name, state.chart && state.chart.ok ? state.chart : null);
    if (!nr.ok) {
      showMsg(nr.error, true, '#name-msg');
      box.innerHTML = '';
      return;
    }
    showMsg('', false, '#name-msg');
    var bars = '';
    for (var i = 0; i < 5; i++) {
      bars += '<li class="el-row"><span class="el-name ' + EL_CLASS[i] + '">' + E.ELEM[i] + '</span>' +
        '<span class="el-bar"><i class="' + EL_CLASS[i] + '" style="width:' + Math.round((nr.counts[i] / Math.max(nr.total, 1)) * 100) + '%"></i></span>' +
        '<span class="el-num">' + nr.counts[i] + '</span></li>';
    }
    var missingTxt = nr.missing.length
      ? '이름에 <b>' + nr.missing.map(function (e) { return E.ELEM[e]; }).join('·') + '</b>의 소리가 없습니다.'
      : '다섯 오행의 소리가 모두 들어 있습니다.';
    var yy = nr.yinyang;
    var yyTxt = (yy.yang && yy.eum) ? '양성과 음성 모음이 함께 있어 소리의 균형이 잡혀 있습니다.'
      : yy.yang ? '양성모음이 많아 밖으로 뻗는 힘이 강한 이름입니다.'
        : yy.eum ? '음성모음이 많아 안으로 모으는 힘이 강한 이름입니다.'
          : '중성모음 중심이라 중심을 잡는 소리입니다.';

    box.innerHTML = '<section class="mcard namecard" id="nameCard">' +
      '<div class="namecard-head"><p class="mcard-kicker">이름풀이 · 姓名</p>' +
      '<h2 class="namecard-name">' + esc(nr.name) + '</h2>' +
      '<div class="nb-row">' + nameSyllableBoxes(nr) + '</div></div>' +
      '<div class="mcard-facts">' +
      '<span><b>조화 점수</b>' + nr.score + '점</span>' +
      '<span><b>중심 기운</b>' + E.ELEM[nr.dom] + '</span>' +
      '<span><b>획수 합</b>' + nr.grids[3].sum + '획</span>' +
      '<span><b>수리</b>' + nr.grids.filter(function (g) { return g.su.g === '길'; }).length + '/4 길</span>' +
      '</div>' +
      '<div class="mcard-foot"><div class="mcard-actions">' +
      '<button type="button" class="btn btn-gold sm" id="copyName">요약 복사</button>' +
      '<button type="button" class="btn btn-line sm" id="shareName">이름풀이 링크</button>' +
      '</div><span class="mcard-brand">새벽잡화점</span></div></section>' +

      '<section class="panel-block"><h3 class="block-title">음령오행 분포</h3>' +
      '<div class="ohaeng"><div class="ohaeng-side" style="flex:1"><ul class="el-list">' + bars + '</ul>' +
      '<p class="el-note">' + missingTxt + ' ' + yyTxt + '</p></div></div>' +
      '<div class="el-readings"><p><b>' + nr.elemText.kw.join(' · ') + '</b></p><p>' + nr.elemText.text + '</p></div>' +
      '</section>' +

      '<section class="panel-block"><h3 class="block-title">발음 오행의 흐름</h3>' + nameFlowBlock(nr) + '</section>' +
      nameFitBlock(nr) +
      '<section class="panel-block"><h3 class="block-title">수리 사격(四格)</h3>' + nameGridTable(nr) +
      '<p class="small muted">한글 자모 획수로 계산한 수리성명학 기준입니다. 수리 이름은 유파에 따라 표가 다르며, 참고용으로 보시길 권합니다.</p></section>' +
      adSlot('box', '이름풀이 중간 광고') +
      nameLock(nr) +
      packBanner() +
      adSlot('wide', '이름풀이 하단 광고');

    var cp = $('#copyName');
    if (cp) cp.addEventListener('click', function () {
      shareText(nr.name + ' — ' + E.ELEM[nr.dom] + ' 중심 · 조화 ' + nr.score + '점 · 수리 ' +
        nr.grids.filter(function (g) { return g.su.g === '길'; }).length + '/4 길 (새벽잡화점 이름풀이)', '이름풀이 요약을 복사했습니다.');
    });
    var sn = $('#shareName');
    if (sn) sn.addEventListener('click', function () { shareText(SITE_URL + '?t=name', '이름풀이 링크를 복사했습니다.'); });
  }

  function calculateName() {
    var v = $('#fullName') ? $('#fullName').value.trim() : '';
    var nr = NAMING.analyze(v, state.chart && state.chart.ok ? state.chart : null);
    if (!nr.ok) { showMsg(nr.error, true, '#name-msg'); return; }
    state.name = v;
    lsSet('cheongwoldang.name.v1', v);
    renderNameResult();
    var el = $('#nameResult');
    if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - 72));
  }

  /* ====================================================== 심리테스트 */
  var testState = { i: 0, answers: [] };

  function renderTest() {
    var box = $('#testResult');
    if (!box) return;
    var Q = SOULTEST.QUESTIONS;
    if (testState.i < Q.length) {
      var q = Q[testState.i];
      var pct = Math.round((testState.i / Q.length) * 100);
      box.innerHTML = '<section class="panel-block quiz">' +
        '<div class="quiz-progress"><div class="qp-bar"><i style="width:' + pct + '%"></i></div>' +
        '<span class="qp-num">' + (testState.i + 1) + ' / ' + Q.length + '</span></div>' +
        '<h3 class="quiz-q">' + q.q + '</h3>' +
        '<div class="quiz-opts">' + q.opts.map(function (o, k) {
          return '<button type="button" class="quiz-opt" data-k="' + k + '">' +
            '<span class="qo-mark">' + '①②③④⑤'.charAt(k) + '</span><span class="qo-t">' + o.t + '</span></button>';
        }).join('') + '</div>' +
        (testState.i > 0 ? '<button type="button" class="quiz-back" id="quizBack">← 이전 질문</button>' : '') +
        '<p class="small muted center">정답은 없습니다. 끌리는 쪽을 고르세요.</p>' +
        '</section>';
      $$('.quiz-opt', box).forEach(function (b) {
        b.addEventListener('click', function () {
          testState.answers[testState.i] = Number(b.dataset.k);
          testState.i += 1;
          renderTest();
          var el = $('#testResult');
          if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - 80));
        });
      });
      var back = $('#quizBack');
      if (back) back.addEventListener('click', function () { testState.i = Math.max(0, testState.i - 1); renderTest(); });
      return;
    }

    var res = SOULTEST.score(testState.answers);
    var t = res.type;
    var bars = '';
    var mx = Math.max.apply(null, res.counts) || 1;
    for (var i = 0; i < 5; i++) {
      bars += '<li class="el-row"><span class="el-name ' + EL_CLASS[i] + '">' + E.ELEM[i] + '</span>' +
        '<span class="el-bar"><i class="' + EL_CLASS[i] + '" style="width:' + Math.round((res.counts[i] / mx) * 100) + '%"></i></span>' +
        '<span class="el-num">' + res.counts[i] + '</span></li>';
    }
    box.innerHTML = '<section class="mcard testcard">' +
      '<div class="testcard-top"><p class="mcard-kicker">나의 타고난 기운 · 五行 氣質</p>' +
      '<span class="testcard-hanja hanja">' + t.hanja + '</span>' +
      '<h2 class="mcard-name">' + t.name + '</h2>' +
      '<p class="mcard-line">' + t.line + '</p></div>' +
      '<div class="testcard-kw">' + t.kw.map(function (k) { return '<span>' + k + '</span>'; }).join('') + '</div>' +
      '</section>' +
      '<section class="panel-block"><h3 class="block-title">' + t.name + ' — 어떤 사람인가</h3>' +
      '<p class="lead">' + t.desc + '</p>' +
      '<div class="cols2"><div><h4 class="minor">연애</h4><p class="small">' + t.love + '</p></div>' +
      '<div><h4 class="minor">재물</h4><p class="small">' + t.money + '</p></div></div>' +
      '<h4 class="minor">일</h4><p class="small">' + t.work + '</p>' +
      '<div class="match-pair">' +
      '<div class="match good"><span>찰떡 궁합</span><b>' + t.match + '</b></div>' +
      '<div class="match bad"><span>부딪히기 쉬운 유형</span><b>' + t.avoid + '</b></div></div>' +
      '<h4 class="minor">나의 오행 분포</h4><ul class="el-list">' + bars + '</ul>' +
      '<div class="test-actions">' +
      '<button type="button" class="btn btn-gold" id="saveTestCard">결과 카드 저장</button>' +
      '<button type="button" class="btn btn-line" id="copyTestSummary">한 줄 요약 복사</button>' +
      '<button type="button" class="btn btn-line" id="shareTest">친구에게 테스트 보내기</button>' +
      '<button type="button" class="btn btn-ghost" id="retest">다시 하기</button>' +
      '</div></section>' +
      adSlot('wide', '심리테스트 결과 광고') +
      '<section class="panel-block test-cta"><h3 class="block-title">같은 방식으로 내 사주도 볼까요</h3>' +
      '<p class="small muted">이 테스트는 기질만 봅니다. 태어난 여덟 글자로 오행의 세기와 시기의 흐름까지 보려면 만세력을 확인해 보세요.</p>' +
      '<button type="button" class="btn btn-ghost sm switch-tab" data-tab="saju">사주팔자 보기</button></section>';

    var save = $('#saveTestCard');
    if (save) save.addEventListener('click', function () { saveTestImage(t); });
    var cp = $('#copyTestSummary');
    if (cp) cp.addEventListener('click', function () {
      shareText('나의 타고난 기운은 「' + t.name + '」 — ' + t.line + ' · 새벽잡화점 심리테스트', '한 줄 요약을 복사했습니다.');
    });
    var sh = $('#shareTest');
    if (sh) sh.addEventListener('click', function () {
      shareText(SITE_URL + '?t=test', '테스트 링크를 복사했습니다.');
    });
    var rt = $('#retest');
    if (rt) rt.addEventListener('click', function () { testState = { i: 0, answers: [] }; renderTest(); });
    $$('.switch-tab', box).forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.dataset.tab); });
    });
  }

  function drawTestCard(canvas, t) {
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var x = canvas.getContext('2d');
    if (!x) return false;
    x.fillStyle = '#14120f'; x.fillRect(0, 0, W, H);
    var g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1e1a13'); g.addColorStop(1, '#0d0b09');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W / 2, 380, 40, W / 2, 380, 560);
    rg.addColorStop(0, 'rgba(195,164,104,.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = .5; x.fillStyle = rg; x.fillRect(0, 0, W, 1000); x.globalAlpha = 1;

    x.strokeStyle = 'rgba(195,164,104,.75)'; x.lineWidth = 3; x.strokeRect(46, 46, W - 92, H - 92);
    x.strokeStyle = 'rgba(195,164,104,.28)'; x.lineWidth = 1.5; x.strokeRect(62, 62, W - 124, H - 124);

    var SERIF = '"Hahmlet", "AppleMyungjo", "Nanum Myeongjo", Batang, serif';
    var SANS = '"Pretendard", -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    x.textAlign = 'center';
    x.fillStyle = 'rgba(242,236,224,.9)'; x.font = '500 38px ' + SERIF;
    x.fillText('새 벽 잡 화 점', W / 2, 150);
    x.fillStyle = 'rgba(195,164,104,.9)'; x.font = '500 20px ' + SANS;
    x.fillText('五 行 氣 質 測 試', W / 2, 190);

    x.fillStyle = 'rgba(246,241,231,.95)'; x.font = '500 42px ' + SERIF;
    x.fillText(t.hanja, W / 2, 320);
    x.fillStyle = '#f6f1e7'; x.font = '600 78px ' + SERIF;
    x.fillText(t.name, W / 2, 440);
    x.fillStyle = 'rgba(242,236,224,.72)'; x.font = '400 30px ' + SANS;
    wrapText(x, t.line, W / 2, 506, W - 240, 44, 2);

    x.strokeStyle = 'rgba(195,164,104,.35)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(W / 2 - 120, 588); x.lineTo(W / 2 + 120, 588); x.stroke();

    x.fillStyle = 'rgba(195,164,104,.9)'; x.font = '500 26px ' + SANS;
    x.fillText('KEYWORD', W / 2, 644);
    x.fillStyle = '#f6f1e7'; x.font = '500 34px ' + SERIF;
    t.kw.forEach(function (k, i) { x.fillText(k, W / 2, 700 + i * 52); });

    x.fillStyle = 'rgba(242,236,224,.8)'; x.font = '400 28px ' + SANS;
    x.fillText('찰떡 궁합 · ' + t.match, W / 2, 900);
    x.fillStyle = 'rgba(242,236,224,.55)'; x.font = '400 26px ' + SANS;
    x.fillText('부딪히기 쉬운 유형 · ' + t.avoid, W / 2, 946);

    x.fillStyle = 'rgba(195,164,104,.85)'; x.font = '500 24px ' + SERIF;
    x.fillText('dawnselect.com · 나의 타고난 기운 찾기', W / 2, 1230);
    x.fillStyle = 'rgba(242,236,224,.35)'; x.font = '400 20px ' + SANS;
    x.fillText('오락·자기성찰 목적의 콘텐츠', W / 2, 1272);
    return true;
  }

  function saveTestImage(t) {
    var canvas = document.createElement('canvas');
    try {
      if (!drawTestCard(canvas, t)) throw new Error('canvas');
      var url = canvas.toDataURL('image/png');
      var a = document.createElement('a');
      a.href = url; a.download = 'dawnselect-test-' + t.key + '.png';
      document.body.appendChild(a); a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      toast('결과 카드를 저장했습니다.');
    } catch (e) {
      toast('이 브라우저에서는 이미지 저장이 막혀 있습니다. 화면을 캡처해 주세요.');
    }
  }

  /* ------------------------------------------------------------ 결제 모달 */
  var PAY_METHODS = [
    { id: 'toss', name: '토스페이', desc: '간편결제' },
    { id: 'kakao', name: '카카오페이', desc: '간편결제' },
    { id: 'card', name: '신용·체크카드', desc: '국내 모든 카드' }
  ];
  var PAY_INCLUDES = {
    deep: ['십성 8글자 개별 해석', '신살·합충·원진 맞춤 해석', '대운 타임라인·현재 대운 분석', '2027 세운과 향후 10년 흐름', '용신 개운 전략·실천 조언'],
    y2027: ['2027년 12개월 월별 흐름', '분야별 전망', '조심할 시기·밀어붙일 시기', '올해의 실천 조언'],
    gunghap: ['역할 구조 분석', '생활 리듬·갈등 해소', '앞으로 3년 흐름', '오래 가는 약속'],
    name: ['자원오행 처방', '음절별 진단', '네 격을 길수로 만드는 획수', '소리 골격 후보', '상호·브랜드 네이밍 원칙'],
    pass: ['심화 사주 풀이 (3,900원)', '2027 신년운세 (2,900원)', '궁합 심화 (4,900원)', '심층 개명·네이밍 (3,900원)', '정가 15,600원 → 6,900원']
  };

  function openPay(product, price, title) {
    var modal = $('#payModal');
    if (!modal) return;
    $('#payTitle').textContent = title;
    $('#payPrice').textContent = comma(price) + '원';
    var kicker = $('#payKicker');
    if (kicker) kicker.textContent = product === 'pass' ? '올인원 패스 · 정가 15,600원' : '심화 리포트';
    var inc = $('#payIncludes');
    if (inc) {
      var list = PAY_INCLUDES[product] || [];
      inc.innerHTML = list.length ? '<ul class="pi">' + list.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' : '';
    }
    $('#payBody').innerHTML = PAY_METHODS.map(function (m, i) {
      return '<label class="pay-method"><input type="radio" name="paymethod" value="' + m.id + '"' + (i === 0 ? ' checked' : '') + '>' +
        '<span class="pm-name">' + m.name + '</span><span class="pm-desc">' + m.desc + '</span></label>';
    }).join('');
    modal.dataset.product = product;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    var btn = $('#payTest');
    if (btn) btn.focus();
  }

  function closePay() {
    var modal = $('#payModal');
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function completePay() {
    var modal = $('#payModal');
    if (!modal) return;
    var product = modal.dataset.product;
    if (product === 'pass') {
      state.unlocks.pass = true;
      state.unlocks.deep = true;
      state.unlocks.y2027 = true;
      state.unlocks.gunghap = true;
      state.unlocks.name = true;
    } else {
      state.unlocks[product] = true;
    }
    saveUnlocks();
    closePay();
    renderAll();
    var target = { deep: 'saju', y2027: 'newyear', gunghap: 'gunghap', name: 'name', pass: 'saju' }[product];
    if (target) switchTab(target);
    toast(product === 'pass'
      ? '테스트 결제 완료 — 네 리포트가 모두 열렸습니다.'
      : '테스트 결제가 완료되었습니다. 리포트가 열렸습니다.');
  }

  /* ------------------------------------------------------------- 렌더링 */
  function renderAll() {
    var ht = $('#heroToday');
    if (ht) {
      var now0 = kstNow(), p0 = E.pillarsAt(now0.y, now0.m, now0.d, now0.h, now0.mi);
      ht.textContent = '오늘 ' + fmtDate(now0) + ' · ' + p0.day.hanja + '일 · ' + p0.year.hanja + '년 ' + p0.month.hanja + '월';
    }
    if (state.chart) {
      $('#sajuResult').innerHTML = renderSaju(state.chart);
      $('#todayResult').innerHTML = todayFortune(state.chart);
    } else {
      $('#sajuResult').innerHTML = '<section class="panel-block empty-state">' +
        '<p>생년월일시를 입력하면 명식·물상 카드·풀이가 여기에 나타납니다.</p></section>';
      $('#todayResult').innerHTML = todayPreview();
    }
    $('#newyearResult').innerHTML = state.chart
      ? renderNewYear(state.chart)
      : '<section class="panel-block empty-state"><p>먼저 사주팔자 탭에서 명식을 만든 뒤 신년운세를 볼 수 있습니다.</p></section>';
    $('#gunghapResult').innerHTML = (state.ghA && state.ghB) ? renderGunghap(state.ghA, state.ghB) : renderGunghap(null, null);
    if ($('#nameResult')) renderNameResult();
    if ($('#testResult')) renderTest();
    bindDynamic();
    updateSticky();
  }

  function todayPreview() {
    var now = kstNow();
    var p = E.pillarsAt(now.y, now.m, now.d, now.h, now.mi);
    return '<section class="panel-block empty-state"><p class="today-date">' + fmtDate(now) + ' (' + DOW[now.dow] + ') · ' + p.day.hanja + '일</p>' +
      '<p>내 명식을 만들면 오늘의 일진과 내 일간이 만나는 자리를 풀어 드리고, 하루 한 장의 점괘 카드도 뽑을 수 있습니다.</p>' +
      '<button class="btn btn-ghost switch-tab" data-tab="saju">내 명식 만들기</button></section>';
  }

  var toastEl = null, toastTimer = null;
  function toast(text) {
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    if (toastTimer) clearTimeout(toastTimer);
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    document.body.appendChild(t);
    toastEl = t;
    toastTimer = setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 600);
    }, 2400);
  }

  function clearSaved() {
    lsDel(LS_INPUT);
    lsDel(LS_GH_A);
    lsDel(LS_GH_B);
    state.chart = null;
    state.inputA = null;
    ['name', 'birth', 'exactTime'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = '';
    });
    var lp = document.getElementById('leap');
    if (lp) lp.checked = false;
    renderAll();
    toast('이 기기에 저장된 입력을 지웠습니다.');
  }

  function bindDynamic() {
    var cs = $('#clearSaved');
    if (cs) cs.addEventListener('click', clearSaved);

    $$('.btn-buy, [data-product]').forEach(function (b) {
      if (b.classList.contains('lock-pass')) return;
      if (!b.dataset || !b.dataset.price) return;
      b.addEventListener('click', function () {
        openPay(b.dataset.product, Number(b.dataset.price), b.dataset.title || '심화 리포트');
      });
    });
    $$('.lock-pass').forEach(function (b) {
      b.addEventListener('click', function () { openPay('pass', 6900, '올인원 종합 패키지'); });
    });
    $$('.switch-tab').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.dataset.tab); });
    });
    $$('.theme-more').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = '#lock-' + b.dataset.target;
        var el = $(id) || $('#pricing');
        if (b.dataset.target === 'gunghap') { switchTab('gunghap'); el = $('#lock-gunghap') || $('#gunghapResult'); }
        if (el) {
          window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - 70));
          el.classList.add('pulse');
          setTimeout(function () { el.classList.remove('pulse'); }, 1400);
        }
      });
    });

    var sc = $('#saveCard');
    if (sc) sc.addEventListener('click', saveCardImage);
    var sc2 = $('#saveCard2');
    if (sc2) sc2.addEventListener('click', saveCardImage);
    var cf = $('#copyFact');
    if (cf) cf.addEventListener('click', function () {
      if (!state.chart) return;
      var il = iljuOf(state.chart);
      if (!il) return;
      shareText(state.chart.pillars.day.hanja + ' 일주 — ' + il.hook + ' (새벽잡화점 사주)', '한 줄 팩트를 복사했습니다.');
    });
    var cp = $('#copySummary');
    if (cp) cp.addEventListener('click', function () {
      if (!state.chart) return;
      shareText(shareLine(state.chart), '한 줄 요약을 복사했습니다.');
    });
    var inv = $('#copyInvite');
    if (inv) inv.addEventListener('click', inviteLink);
    var inv2 = $('#copyInvite2');
    if (inv2) inv2.addEventListener('click', inviteLink);
    var dc = $('#drawCard');
    if (dc) dc.addEventListener('click', drawDayCard);
    var ghSum = $('#copyGhSummary');
    if (ghSum) ghSum.addEventListener('click', function () {
      if (!state.ghA || !state.ghB) return;
      var d = gunghapData(state.ghA, state.ghB);
      shareText('궁합 ' + d.score + '점 — ' + d.dayElem.label + ' · ' + d.branch.label + ' (새벽잡화점 사주)', '결과 요약을 복사했습니다.');
    });
    var stc = $('#stickyClose');
    if (stc) stc.addEventListener('click', function () {
      state.stickyClosed = true;
      updateSticky();
    });
  }

  /* --------------------------------------------------------- 하단 고정 CTA */
  function updateSticky() {
    var el = $('#stickyCta');
    if (!el) return;
    var show = !!state.chart && state.tab === 'saju' && !hasUnlock('pass') && !state.stickyClosed && !state.unlocks.deep;
    if (show) {
      var mc = $('#mcard');
      var passed = mc ? (window.pageYOffset > mc.getBoundingClientRect().bottom + window.pageYOffset - 200) : true;
      show = passed;
    }
    var was = !el.hidden;
    el.hidden = !show;
    document.body.classList.toggle('has-sticky', !!show && !was ? true : (!!show));
  }

  /* ------------------------------------------------------------- 탭 전환 */
  function switchTab(name) {
    state.tab = name;
    $$('.tab').forEach(function (t) {
      var on = t.dataset.tab === name;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.panel').forEach(function (p) {
      p.hidden = p.id !== 'panel-' + name;
    });
    try { sessionStorage.setItem('cheongwoldang.tab', name); } catch (e) {}
    /* 새벽잡화점 껍데기(dawn.js)에 알린다 — 바깥 투탭 전환·코너 머리 이동·신규 기능 렌더 */
    if (window.DawnUI && window.DawnUI.onFeatureTab) window.DawnUI.onFeatureTab(name);
    updateSticky();
  }

  /* --------------------------------------------------------- 입력 처리 */
  function readInput(prefix) {
    prefix = prefix || '';
    var name = $('#name' + prefix).value.trim();
    var gender = $('#gender' + prefix).value;
    var calendar = $('#calendar' + prefix).value;
    var dateVal = $('#birth' + prefix).value;
    if (!dateVal) return { error: '생년월일을 입력해 주세요.' };
    var parts = dateVal.split('-');
    var y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
    var hourSel = $('#hour' + prefix).value;
    var exact = $('#exactTime' + prefix).value;
    var timeUnknown = hourSel === 'unknown' && !exact;
    var hour = 12, minute = 0;
    if (exact) {
      var t = exact.split(':');
      hour = Number(t[0]); minute = Number(t[1]);
      timeUnknown = false;
    } else if (hourSel !== 'unknown') {
      var b = Number(hourSel);
      var mins = (b * 120 + 30) % 1440;
      hour = Math.floor(mins / 60); minute = mins % 60;
    }
    return {
      name: name, gender: gender, calendar: calendar,
      leap: $('#leap' + prefix) ? $('#leap' + prefix).checked : false,
      year: y, month: m, day: d,
      hour: hour, minute: minute, timeUnknown: timeUnknown,
      dayBoundary: ($('#dayBoundary') && $('#dayBoundary').value) || 'midnight',
      hourBoundary: ($('#hourBoundary') && $('#hourBoundary').value) || '30'
    };
  }

  function fillForm(prefix, obj) {
    if (!obj) return;
    prefix = prefix || '';
    if ($('#name' + prefix)) $('#name' + prefix).value = obj.name || '';
    if ($('#gender' + prefix)) $('#gender' + prefix).value = obj.gender || 'male';
    if ($('#calendar' + prefix)) $('#calendar' + prefix).value = obj.calendar || 'solar';
    if ($('#birth' + prefix)) $('#birth' + prefix).value = obj.year + '-' + pad(obj.month) + '-' + pad(obj.day);
    if ($('#hour' + prefix)) {
      if (obj.timeUnknown) $('#hour' + prefix).value = 'unknown';
      else {
        var b = Math.floor(((obj.hour * 60 + (obj.minute || 0)) + 30) % 1440 / 120);
        $('#hour' + prefix).value = String(b);
      }
    }
    if ($('#exactTime' + prefix) && !obj.timeUnknown) $('#exactTime' + prefix).value = pad(obj.hour) + ':' + pad(obj.minute);
    if ($('#leap' + prefix)) $('#leap' + prefix).checked = !!obj.leap;
    syncCalendarUI(prefix);
  }

  function syncCalendarUI(prefix) {
    var cal = $('#calendar' + prefix);
    var leapWrap = $('#leapWrap' + prefix);
    if (cal && leapWrap) leapWrap.style.display = cal.value === 'lunar' ? '' : 'none';
  }

  function showMsg(text, isError, target) {
    var box = $(target || '#form-msg');
    if (!box) return;
    box.textContent = text || '';
    box.classList.toggle('is-error', !!isError);
    box.hidden = !text;
  }

  function calculate() {
    var input = readInput('');
    if (input.error) { showMsg(input.error, true); return; }
    var r = E.compute(input);
    if (!r.ok) { showMsg(r.error, true); return; }
    if (r.lunar === null) { showMsg('이 날짜는 음력 데이터 범위를 벗어났습니다.', true); return; }
    showMsg('');
    state.chart = r;
    state.inputA = input;
    saveInput(input);
    state.stickyClosed = false;
    renderAll();
    var target = $('#sajuResult');
    if (target) window.scrollTo(0, Math.max(0, target.getBoundingClientRect().top + window.pageYOffset - 72));
  }

  function calculateGunghap() {
    var a = readInput('A'), b = readInput('B');
    if (a.error) { showMsg('첫 번째 사람의 ' + a.error, true, '#gh-msg'); return; }
    if (b.error) { showMsg('두 번째 사람의 ' + b.error, true, '#gh-msg'); return; }
    var ra = E.compute(a), rb = E.compute(b);
    if (!ra.ok) { showMsg('첫 번째 사람: ' + ra.error, true, '#gh-msg'); return; }
    if (!rb.ok) { showMsg('두 번째 사람: ' + rb.error, true, '#gh-msg'); return; }
    showMsg('', false, '#gh-msg');
    state.ghA = ra;
    state.ghB = rb;
    state.inputB = b;
    lsSet(LS_GH_A, JSON.stringify(a));
    lsSet(LS_GH_B, JSON.stringify(b));
    $('#gunghapResult').innerHTML = renderGunghap(ra, rb);
    bindDynamic();
    var t = $('#gunghapResult');
    if (t) window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + window.pageYOffset - 72));
  }

  /* ------------------------------------------------------- 테마(밝기) 전환 */
  /* 기본은 밝은 테마. 사용자가 토글을 눌러 'dark'를 고른 적이 있을 때만 어둡게. */
  var THEMES = ['light', 'dark'];
  function currentTheme() {
    return lsGet(LS_THEME, 'light') === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(v) {
    var mode = v === 'dark' ? 'dark' : 'light';
    var root = document.documentElement;
    root.setAttribute('data-theme', mode);
    root.style.colorScheme = mode;
    var meta = $('meta[name="theme-color"]');
    if (meta) {
      /* 새벽잡화점 히어로가 있으면 브라우저 상단도 파스텔 새벽 하늘색으로 */
      var dawn = document.getElementById('dawnHero');
      meta.setAttribute('content', dawn ? (mode === 'dark' ? '#1D1930' : '#FFE9C4') : (mode === 'dark' ? '#14120f' : '#fbf7ef'));
    }
    var btn = $('#themeToggle');
    if (btn) {
      btn.dataset.theme = mode;
      btn.title = mode === 'light' ? '밝게' : '어둡게';
      btn.setAttribute('aria-label', '화면 밝기: ' + btn.title + ' (누르면 바뀝니다)');
    }
    lsSet(LS_THEME, mode);
  }
  function cycleTheme() {
    var next = currentTheme() === 'light' ? 'dark' : 'light';
    applyTheme(next);
    toast('화면 밝기: ' + (next === 'light' ? '밝게' : '어둡게'));
  }

  /* ------------------------------------------------- 공유 링크로 들어온 경우 */
  function handleShareParams() {
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var kind = q.get('t');
    if (!kind) return;
    if (kind === 'test') {
      testState = { i: 0, answers: [] };
      switchTab('test');
      renderTest();
      showBanner('친구가 보낸 기질 테스트입니다. 아홉 문항을 고르면 내 유형이 나옵니다.');
      return;
    }
    if (kind === 'name') {
      switchTab('name');
      showBanner('이름풀기 링크로 열렸습니다. 내 이름을 입력해 보세요.');
      return;
    }
    var input = {
      name: q.get('n') || '',
      gender: q.get('g') === 'f' ? 'female' : 'male',
      calendar: q.get('c') === 'l' ? 'lunar' : 'solar',
      leap: q.get('lp') === '1',
      year: Number(q.get('y')),
      month: Number(q.get('m')),
      day: Number(q.get('d')),
      hour: q.get('h') === 'x' ? 12 : Number(q.get('h') || 12),
      minute: Number(q.get('mi') || 0),
      timeUnknown: q.get('h') === 'x',
      dayBoundary: 'midnight',
      hourBoundary: '30'
    };
    if (!input.year || !input.month || !input.day) return;
    var banner = $('#shareBanner');
    var r = E.compute(input);
    if (kind === 'gh') {
      fillForm('A', input);
      if (r.ok) { state.ghA = r; }
      showBanner((input.name ? esc(input.name) + ' 님의 ' : '') + '사주로 열린 궁합 초대입니다. 두 번째 사람의 생년월일시를 넣고 ‘궁합 보기’를 눌러 주세요.');
      switchTab('gunghap');
      var b = $('#birthB');
      if (b) setTimeout(function () { try { b.focus(); } catch (e) {} }, 260);
    } else {
      fillForm('', input);
      if (r.ok) {
        state.chart = r;
        state.inputA = input;
        renderAll();
        showBanner((input.name ? esc(input.name) + ' 님의 ' : '') + '물상 카드를 공유 링크로 열었습니다. 내 사주도 보려면 생년월일을 바꿔 다시 계산하세요.');
      }
      switchTab('saju');
    }
  }
  function showBanner(html) {
    var b = $('#shareBanner');
    if (!b) return;
    b.innerHTML = '<span>' + html + '</span><button type="button" class="sb-close" aria-label="닫기">✕</button>';
    b.hidden = false;
    var x = $('.sb-close', b);
    if (x) x.addEventListener('click', function () { b.hidden = true; });
  }

  /* --------------------------------------------------------------- init */
  function init() {
    loadStored();
    applyTheme(lsGet(LS_THEME, 'light'));

    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () { switchTab(t.dataset.tab); });
    });
    var tt = $('#themeToggle');
    if (tt) tt.addEventListener('click', cycleTheme);

    var form = $('#form-saju');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); calculate(); });
    ['calendar', 'calendarA', 'calendarB'].forEach(function (id) {
      var el = $('#' + id);
      if (el) el.addEventListener('change', function () { syncCalendarUI(id.replace('calendar', '')); });
    });
    var gform = $('#form-gunghap');
    if (gform) gform.addEventListener('submit', function (e) { e.preventDefault(); calculateGunghap(); });

    var pay = $('#payModal');
    if (pay) {
      pay.addEventListener('click', function (e) {
        if (e.target.classList.contains('modal-back') || e.target.classList.contains('modal-close')) closePay();
      });
      var test = $('#payTest');
      if (test) test.addEventListener('click', completePay);
    }
    /* 배포본(웹)에서만 약관·방침 페이지 링크를 노출한다. 앱 안에서는 위의 팝업 버튼을 쓴다. */
    var web = location.protocol === 'http:' || location.protocol === 'https:';
    $$('[data-web-only]').forEach(function (a) { a.hidden = !web; });
    if (web) {
      $$('.foot-links .link[data-terms]').forEach(function (b) { b.hidden = true; });
    }

    var nform = $('#form-name');
    if (nform) nform.addEventListener('submit', function (e) { e.preventDefault(); calculateName(); });
    var terms = $('#termsModal');
    if (terms) {
      terms.addEventListener('click', function (e) {
        if (e.target.classList.contains('modal-back') || e.target.classList.contains('modal-close')) {
          terms.hidden = true; document.body.classList.remove('modal-open');
        }
      });
    }
    var copyM = $('#copyModal');
    if (copyM) {
      copyM.addEventListener('click', function (e) {
        if (e.target.classList.contains('modal-back') || e.target.classList.contains('modal-close')) {
          copyM.hidden = true; document.body.classList.remove('modal-open');
        }
      });
      var ca = $('#copyAgain');
      if (ca) ca.addEventListener('click', function () {
        var t = $('#copyText');
        if (!t) return;
        t.focus(); t.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(t.value).then(function () { toast('복사했습니다.'); }, function () { toast('길게 눌러 직접 복사해 주세요.'); });
        } else toast('길게 눌러 직접 복사해 주세요.');
      });
    }
    $$('[data-terms]').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.dataset.terms;
        var tpl = document.getElementById('tpl-' + key);
        var title = key === 'privacy' ? '개인정보처리방침' : '이용약관';
        $('#termsTitle').textContent = title;
        $('#termsBody').innerHTML = tpl ? tpl.innerHTML : '';
        if (terms) { terms.hidden = false; document.body.classList.add('modal-open'); }
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closePay();
        if (terms) { terms.hidden = true; document.body.classList.remove('modal-open'); }
        if (copyM) { copyM.hidden = true; document.body.classList.remove('modal-open'); }
      }
    });

    window.addEventListener('scroll', function () { updateSticky(); }, { passive: true });

    /* 저장된 입력 복원 */
    if (state.inputA) {
      fillForm('', state.inputA);
      var r = E.compute(state.inputA);
      if (r.ok) state.chart = r;
    }
    var savedName = lsGet('cheongwoldang.name.v1', '');
    if (savedName && $('#fullName')) { state.name = savedName; $('#fullName').value = savedName; }
    var ghA = lsJSON(LS_GH_A, null), ghB = lsJSON(LS_GH_B, null);
    if (ghA && ghB) {
      fillForm('A', ghA); fillForm('B', ghB);
      var ra = E.compute(ghA), rb = E.compute(ghB);
      if (ra.ok && rb.ok) { state.ghA = ra; state.ghB = rb; }
    }

    renderAll();

    var lastTab = null;
    try { lastTab = sessionStorage.getItem('cheongwoldang.tab'); } catch (e) {}
    switchTab(lastTab || 'saju');
    handleShareParams();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.Cheongwoldang = {
    state: state, renderAll: renderAll, calculate: calculate, calculateGunghap: calculateGunghap,
    mulsangOf: mulsangOf, drawShareCard: drawShareCard, themeData: themeData,
    saveCardImage: saveCardImage, drawDayCard: drawDayCard, switchTab: switchTab
  };
})();

/* ============================================================================
   히어로 연출 — 새벽 성좌(시안 B) × 홀로그램 명식 카드(시안 C)
   · 별·달빛 입자 생성, 카드 기울기, CTA 스크롤/포커스
   · 스크롤에 따른 시차(parallax)와 머리 배색 전환
   · 스크롤 등장(reveal) — IntersectionObserver + 안전 장치
   ============================================================================ */
(function () {
  'use strict';

  var RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(RM && RM.matches); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* 결정적인 난수 — 새로 고침해도 별자리 배치가 같도록 */
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* ---------------------------------------------------------- 1. 별 · 입자 */
  function buildStars() {
    var box = $('#heroStars');
    if (!box || box.childNodes.length) return;
    var r = rng(20261218);
    var html = '';
    for (var i = 0; i < 92; i++) {
      var big = r() < 0.13;
      var size = big ? 2.4 : (1 + r() * 1.2);
      html += '<i class="star' + (big ? ' big' : '') + '" style="left:' + (r() * 100).toFixed(2) + '%;top:' +
        (r() * 100).toFixed(2) + '%;width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) + 'px;' +
        'animation-duration:' + (2.8 + r() * 4.5).toFixed(1) + 's;animation-delay:-' + (r() * 7).toFixed(1) + 's"></i>';
    }
    box.innerHTML = html;
  }

  function buildDust() {
    var box = $('#heroDust');
    if (!box || box.childNodes.length) return;
    var r = rng(36910);
    var html = '';
    for (var i = 0; i < 24; i++) {
      var size = 1.6 + r() * 3.4;
      html += '<i class="d" style="left:' + (4 + r() * 92).toFixed(1) + '%;top:' + (45 + r() * 55).toFixed(1) + '%;' +
        'width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) + 'px;--dx:' + (r() * 40 - 20).toFixed(0) + 'px;' +
        'animation-duration:' + (7 + r() * 7).toFixed(1) + 's;animation-delay:-' + (r() * 14).toFixed(1) + 's"></i>';
    }
    box.innerHTML = html;
  }

  /* ---------------------------------------------------------------- 2. 기울기 */
  function initTilt() {
    var stage = $('#heroStage'), holo = $('#heroHolo');
    if (!stage || !holo || reduced()) return;
    var raf = 0, nx = 0, ny = 0;
    function apply() {
      raf = 0;
      holo.style.setProperty('--ry', (-7 + nx * 16).toFixed(2) + 'deg');
      holo.style.setProperty('--rx', (5 - ny * 14).toFixed(2) + 'deg');
    }
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      nx = (e.clientX - r.left) / r.width - .5;
      ny = (e.clientY - r.top) / r.height - .5;
      if (!raf) raf = window.requestAnimationFrame(apply);
    }, { passive: true });
    function reset() {
      nx = 0; ny = 0;
      if (!raf) raf = window.requestAnimationFrame(apply);
    }
    stage.addEventListener('pointerleave', reset);
    stage.addEventListener('pointercancel', reset);
  }

  /* ----------------------------------------------------------- 3. CTA 이동 */
  function initCta() {
    var cta = $('#heroCta'), form = $('#form-saju');
    if (!cta || !form) return;
    function syncHead() {
      var top = $('.top');
      if (top && top.offsetHeight) document.documentElement.style.setProperty('--head-h', top.offsetHeight + 'px');
    }
    syncHead();
    window.addEventListener('resize', syncHead, { passive: true });
    cta.addEventListener('click', function () {
      syncHead();
      /* 등장 애니메이션 중이면 먼저 제자리에 놓는다 — 이동 위치가 18px 어긋나지 않게 */
      if (form.classList.contains('rv') && !form.classList.contains('rv-in')) {
        form.style.transition = 'none';
        form.classList.add('rv-in');
        void form.offsetHeight;
      }
      window.requestAnimationFrame(function () {
        form.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
      });
      /* 데스크톱은 바로 입력할 수 있게 커서를 이름 칸에 (모바일은 키보드가 화면을 가려 생략) */
      var fine = window.matchMedia ? window.matchMedia('(pointer: fine)').matches : false;
      if (!fine) return;
      var nameInput = $('#name');
      if (!nameInput) return;
      window.setTimeout(function () { try { nameInput.focus({ preventScroll: true }); } catch (err) { nameInput.focus(); } }, reduced() ? 60 : 520);
    });
  }

  /* ------------------------------------------- 4. 스크롤 시차 + 머리 배색 */
  function initScrollFx() {
    var hero = $('#heroSky'), top = $('.top'), saju = $('#panel-saju');
    if (!hero) return;
    var stars = $('.hs-stars', hero), deco = $('.hs-deco', hero), fog = $('.hs-fogbox', hero);
    var ticking = false;

    function frame() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var rect = hero.getBoundingClientRect();
      var headH = top ? top.offsetHeight : 0;
      if (top && !headH) { window.setTimeout(onScroll, 120); return; }   /* 아직 레이아웃 전이면 다시 잰다 */
      if (headH) document.documentElement.style.setProperty('--head-h', headH + 'px');
      if (top) top.classList.toggle('is-hero', !!saju && !saju.hidden && rect.bottom > headH && rect.top < headH + 4);
      if (reduced()) return;
      var visible = rect.bottom > -40 && rect.top < window.innerHeight + 40;
      if (!visible) return;
      var d = Math.max(0, -rect.top);            /* 히어로가 위로 밀린 거리 */
      var k = Math.min(d, 460);
      if (stars) stars.style.transform = 'translate3d(0,' + (k * .30).toFixed(1) + 'px,0)';
      if (deco) deco.style.transform = 'translate3d(0,' + (k * .16).toFixed(1) + 'px,0)';
      if (fog) fog.style.transform = 'translate3d(0,' + (k * .07).toFixed(1) + 'px,0)';
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(frame);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    /* 탭을 바꾸면 스크롤이 없어도 머리 배색을 다시 판단한다 */
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('.tab') || t.closest('#heroCta')) window.setTimeout(onScroll, 30);
    });
    if (saju && 'MutationObserver' in window) {
      new MutationObserver(function () { onScroll(); }).observe(saju, { attributes: true, attributeFilter: ['hidden'] });
    }
    onScroll();
    window.addEventListener('load', onScroll);
    window.setTimeout(onScroll, 60);
    window.setTimeout(onScroll, 500);
  }

  /* ------------------------------------------------------- 5. 스크롤 등장 */
  var REVEAL_SEL = [
    '.card.form', '.sec-head', '.result > *',
    '.pricing', '.reviews',
    '.guide-body > details', '.guide-body > aside', '.guide-body > .about-box',
    '.foot-top'
  ].join(',');

  function initReveal() {
    var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
      var n = 0;
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        if (!e.isIntersecting) continue;
        show(e.target, n++);
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -2% 0px', threshold: 0.01 }) : null;

    function show(el, i) {
      if (!el || el.classList.contains('rv-in')) return;
      el.style.transitionDelay = Math.min(i * 70, 250) + 'ms';
      el.classList.add('rv-in');
    }

    function inView(el) {
      var r = el.getBoundingClientRect();
      if (!r.width && !r.height) return false;
      return r.top < window.innerHeight - 6 && r.bottom > -10;
    }

    function tag(el) {
      if (!el || el.classList.contains('rv') || el.classList.contains('rv-in')) return;
      el.classList.add('rv');
      if (inView(el)) { show(el, 0); return; }
      if (io) io.observe(el);
    }

    function scan() {
      if (!io) return;                     /* 관찰자를 못 쓰면 아무것도 숨기지 않는다 */
      var list = $$(REVEAL_SEL);
      for (var i = 0; i < list.length; i++) tag(list[i]);
    }

    /* 안전 장치 1 — 화면 안에 들어온 것은 무조건 보이게 (관찰자·탭 전환·되돌리기 모두 대비) */
    function sweep() {
      if (!io) return;
      var rest = $$('.rv:not(.rv-in)');
      for (var i = 0; i < rest.length; i++) if (inView(rest[i])) show(rest[i], 0);
    }

    var last = 0, trail = 0;
    function onScroll() {
      var now = Date.now();
      if (now - last >= 120) { last = now; sweep(); }
      /* 스크롤이 멈춘 뒤 한 번 더 — 마지막 스크롤 이벤트 이후에 화면에 들어온 요소까지 확실히 */
      if (trail) window.clearTimeout(trail);
      trail = window.setTimeout(function () { trail = 0; last = Date.now(); sweep(); }, 200);
    }

    scan();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('load', function () { scan(); sweep(); });

    /* 안전 장치 2 — 결과가 새로 그려지면 다시 훑는다 */
    if ('MutationObserver' in window) {
      var timer = 0;
      var mo = new MutationObserver(function () {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(function () { timer = 0; scan(); sweep(); }, 120);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
    /* 안전 장치 3 — 탭이 바뀌면(패널 hidden 변경) 그 탭 화면도 훑는다 */
    if ('MutationObserver' in window) {
      var mo2 = new MutationObserver(function () { window.setTimeout(sweep, 60); });
      $$('.panel').forEach(function (p) {
        mo2.observe(p, { attributes: true, attributeFilter: ['hidden'] });
      });
    }
  }

  function boot() {
    buildStars();
    buildDust();
    initTilt();
    initCta();
    initScrollFx();
    initReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
