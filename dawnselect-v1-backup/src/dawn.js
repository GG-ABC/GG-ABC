/* ============================================================================
   새벽잡화점 껍데기 — 잡화 진열대(기본) ↔ 조언방 전환 · 메뉴 이동
   · 히어로: 실시간 시계 · 시간대 배지 · 날짜/간지 자동 갱신
   · 점장 냥이 말풍선: 팝인/타이핑, 캐릭터·말풍선을 누르면 새 한마디
   · 스티커 칩 이동, 상단 바 스크롤 상태, 진열대 상품 톡톡 반응, 반짝이 버스트, 토스트
   · PWA 등록
   ============================================================================ */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  var TITLES = {
    saju: '사주팔자',
    today: '오늘의 운세',
    newyear: '2027 신년운세',
    gunghap: '사주 궁합',
    name: '이름풀이',
    test: '심리테스트',
    tarot: '타로 카드',
    mbti: 'MBTI × 사주',
    dream: '꿈해몽 사전',
    calendar: '이달의 길일'
  };
  var NOTES = {
    shop: '<b>새벽잡화점</b> 진열대 — 첫 입고 상품을 구경하고 오픈 알림을 받아 두세요.',
    fortune: '<b>새벽잡화점</b> — 점장 냥이의 조언방에서 오늘 필요한 조언을 골라줄게요.'
  };

  var dtabs = null, panF = null, panS = null, btnF = null, btnS = null;
  var outer = 'shop';
  var booted = false;   /* 첫 화면 자동 이동을 막기 위한 표시 */

  function scrollToEl(el, pad) {
    if (!el) return;
    var head = $('.top');
    var off = head ? head.offsetHeight : 0;
    var y = el.getBoundingClientRect().top + window.pageYOffset - off - (pad || 6);
    y = Math.max(0, y);
    if (Math.abs(window.pageYOffset - y) < 8) return;
    try { window.scrollTo({ top: y, behavior: 'smooth' }); }
    catch (e) { window.scrollTo(0, y); }
  }

  function setOuter(key, silent) {
    key = key === 'fortune' ? 'fortune' : 'shop';
    outer = key;
    if (!dtabs) return;
    dtabs.setAttribute('data-active', key);
    [[btnF, 'fortune'], [btnS, 'shop']].forEach(function (p) {
      if (!p[0]) return;
      var on = p[1] === key;
      p[0].setAttribute('aria-selected', on ? 'true' : 'false');
      p[0].tabIndex = on ? 0 : -1;
    });
    if (panF) panF.classList.toggle('is-on', key === 'fortune');
    if (panS) panS.classList.toggle('is-on', key === 'shop');
    var note = $('#tabNote');
    if (note) {
      if (silent) {
        note.innerHTML = NOTES[key];
        note.classList.remove('swap');
      } else {
        note.classList.add('swap');
        window.setTimeout(function () { note.innerHTML = NOTES[key]; note.classList.remove('swap'); }, 150);
      }
    }
    try { sessionStorage.setItem('cheongwoldang.dtab', key); } catch (e) {}
    if (!silent) scrollToEl(dtabs, 0);
  }

  function showHome() {
    if (panF) panF.classList.add('home');
    $$('.am-grid .tab').forEach(function (b) {
      b.classList.remove('is-on');
      b.setAttribute('aria-selected', 'false');
    });
    var grid = $('#amGrid');
    if (grid) {
      var head = $('.top');
      var y = grid.getBoundingClientRect().top + window.pageYOffset - (head ? head.offsetHeight : 0) - 10;
      try { window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
      catch (e) { window.scrollTo(0, Math.max(0, y)); }
    }
  }

  /* ---------------------------------------------------------- 토스트 */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#dtoast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('is-on'); }, 2200);
  }

  /* ---------------------------------------------------- 반짝이 버스트 */
  var CC = ['#FF6B5B', '#FFD23F', '#2ED3A3', '#7B5CFF', '#37B6FF', '#FF85B3'];
  var CG = ['✦', '✧', '♥', '★', '●', '♪'];
  function burst(el, n) {
    if (!el || reduced()) return;
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var count = n || 8;
    for (var i = 0; i < count; i++) {
      var s = document.createElement('span');
      s.className = 'confetti-burst';
      s.textContent = (i % 2 === 0) ? CG[i % CG.length] : '●';
      s.style.left = cx + 'px'; s.style.top = cy + 'px';
      s.style.color = CC[i % CC.length];
      s.style.fontSize = (9 + Math.random() * 7).toFixed(0) + 'px';
      var ang = (Math.PI * 2 * i) / count + Math.random() * .5;
      var dist = 34 + Math.random() * 34;
      s.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(ang) * dist - 14).toFixed(0) + 'px');
      s.style.setProperty('--dr', (Math.random() * 240 - 120).toFixed(0) + 'deg');
      document.body.appendChild(s);
      (function (node) { window.setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 800); })(s);
    }
  }

  /* -------------------------------------- 점장 냥이 한마디 (터치할 때마다) */
  var ADVICE = [
    '어서 와! 오늘 필요한 조언 하나 골라볼까?',
    '새벽 3시, 오늘의 마음은 어때?',
    '카드 한 장 뒤집어 볼래? 점장 냥이가 풀어줄게.',
    '필요한 건 진열대에 차곡차곡 채워 둘게!',
    '급한 마음은 잠깐 내려놓고, 한 잔 마시고 골라.',
    '오늘의 운세보다 중요한 건, 오늘 잘 먹고 잘 자는 거야.',
    '달빛 무드등 켜 두면 새벽이 조금 더 포근해져.',
    '꿈이 기억나? 꿈해몽 사전에 물어보면 재밌을 거야.',
    '계약·이사·고백은 좋은 날 골라서 해야지? 달력에 다 있어.',
    '틀린 답은 없어. 카드는 그냥 마음을 비춰보는 거울이야.',
    '오늘 하루도 수고했어. 새벽잡화점은 늘 불 켜 둘게.',
    '고민이 많을 땐 하나만 골라도 충분해.',
    '행운의 색은 오늘의 너를 위해 미리 준비해 뒀어.',
    '잠이 안 오면 내일의 운세라도 슬쩍 훔쳐볼까?',
    '냥이의 말은 가볍게, 결정은 네 마음대로!',
    '문 열기 전에 오늘의 타로 한 장, 어때?',
    '새벽 손님은 특별 대우! 필요한 조언 다 골라 가.',
    '오늘의 기운은 네 편이야. 자신 있게 한 걸음!'
  ];
  var adviceIdx = 0;
  var bubbleTyping = null, bubbleNext = null;

  function popBubble() {
    var b = $('#sayBubble');
    if (!b || reduced()) return;
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
  }
  function clearBubbleTimers() {
    if (bubbleTyping) { window.clearInterval(bubbleTyping); bubbleTyping = null; }
    if (bubbleNext) { window.clearTimeout(bubbleNext); bubbleNext = null; }
  }
  function typeAdvice(text, onDone) {
    var typed = $('#typed');
    if (!typed) return;
    if (reduced()) { typed.textContent = text; if (onDone) onDone(); return; }
    var k = 0;
    typed.textContent = '';
    bubbleTyping = window.setInterval(function () {
      k += 1;
      typed.textContent = text.slice(0, k);
      if (k >= text.length) {
        window.clearInterval(bubbleTyping);
        bubbleTyping = null;
        if (onDone) onDone();
      }
    }, 46);
  }
  function nextAdvice(manual) {
    var typed = $('#typed');
    if (!typed) return;
    clearBubbleTimers();
    if (ADVICE.length > 1) {
      var n = adviceIdx;
      while (n === adviceIdx) n = Math.floor(Math.random() * ADVICE.length);
      adviceIdx = n;
    }
    popBubble();
    typeAdvice(ADVICE[adviceIdx], function () {
      bubbleNext = window.setTimeout(function () { nextAdvice(false); }, 5200);
    });
    if (manual) {
      var b = $('#sayBubble');
      if (b) burst(b, 6);
    }
  }
  function initBubble() {
    var typed = $('#typed'), bubble = $('#sayBubble'), catBtn = $('#catBtn');
    if (!typed || !bubble) return;
    ADVICE[0] = typed.textContent.trim() || ADVICE[0];
    adviceIdx = 0;
    function onTap() { nextAdvice(true); }
    bubble.addEventListener('click', onTap);
    if (catBtn) catBtn.addEventListener('click', onTap);
    if (reduced()) return;
    bubbleNext = window.setTimeout(function () { nextAdvice(false); }, 4500);
  }

  /* ------------------------------- 실시간 시계 · 시간대 배지 · 날짜/간지 */
  function kstParts() {
    var t = new Date(Date.now() + 9 * 3600 * 1000);
    return {
      y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(),
      h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds()
    };
  }
  function periodOf(h) {
    if (h < 5) return { key: 'dawn', icon: '🌙', top: '새벽 영업 중', status: '새벽 영업 중 · 가장 조용한 시간' };
    if (h < 11) return { key: 'morning', icon: '🌅', top: '아침 준비 중', status: '아침 준비 중 · 오늘의 소품 고르는 중' };
    if (h < 17) return { key: 'day', icon: '☀️', top: '낮 준비 중', status: '낮 준비 중 · 오늘의 소품 고르는 중' };
    if (h < 21) return { key: 'evening', icon: '🌇', top: '저녁 영업 중', status: '저녁 영업 중 · 오늘의 조언 한 장' };
    return { key: 'night', icon: '🌃', top: '밤 마실 영업 중', status: '밤 마실 영업 중 · 새벽까지 불 켜 둘게' };
  }
  function updateHeroToday(p) {
    var el = $('#heroToday');
    if (!el || !window.SajuEngine || !window.SajuEngine.pillarsAt) return;
    var text;
    try {
      var pl = window.SajuEngine.pillarsAt(p.y, p.m, p.d, p.h, p.mi);
      text = '오늘 ' + p.y + '년 ' + p.m + '월 ' + p.d + '일 · ' + pl.day.hanja + '일 · ' +
        pl.year.hanja + '년 ' + pl.month.hanja + '월';
    } catch (e) { return; }
    if (el.textContent !== text) el.textContent = text;
  }
  function initClock() {
    var clock = $('#heroClock'), statusText = $('#heroStatusText'), topText = $('#topStatusText');
    var hero = $('#dawnHero'), app = $('.dawn-app');
    var lastKey = '', lastDay = '';
    function tick() {
      var p = kstParts();
      var per = periodOf(p.h);
      var clockText = per.icon + ' ' + pad2(p.h) + ':' + pad2(p.mi) + ':' + pad2(p.s);
      if (clock && clock.textContent !== clockText) clock.textContent = clockText;
      if (lastKey !== per.key) {
        lastKey = per.key;
        if (statusText) statusText.textContent = per.status;
        if (topText) topText.textContent = per.top;
        if (hero) hero.setAttribute('data-period', per.key);
        if (app) app.setAttribute('data-period', per.key);
      }
      var dayKey = p.y + '-' + p.m + '-' + p.d;
      if (lastDay !== dayKey) { lastDay = dayKey; updateHeroToday(p); }
    }
    tick();
    window.setInterval(tick, 1000);
  }

  /* app.js 의 switchTab 이 호출한다 */
  window.DawnUI = {
    onFeatureTab: function (name) {
      if (dtabs && outer !== 'fortune') setOuter('fortune', true);
      if (panF) panF.classList.remove('home');
      var t = $('#featTitle');
      if (t) t.textContent = TITLES[name] || '새벽잡화점';
      var guide = $('#guide');
      if (guide) guide.hidden = name !== 'saju';
      /* 사용자가 직접 고른 뒤에만 코너 머리로 이동 (첫 로드 때는 제자리) */
      var head = $('#featureHead');
      if (head && booted) scrollToEl(head, 6);
      if (window.DawnFeatures) window.DawnFeatures.activate(name);
    },
    showHome: showHome,
    setOuter: setOuter,
    toast: toast,
    burst: burst,
    popBubble: popBubble,
    nextAdvice: function () { nextAdvice(true); }
  };

  function init() {
    dtabs = $('#dtabs');
    panF = $('#dpanel-fortune');
    panS = $('#dpanel-shop');
    btnF = $('#dtab-fortune');
    btnS = $('#dtab-shop');

    if (btnF) btnF.addEventListener('click', function () { setOuter('fortune'); });
    if (btnS) btnS.addEventListener('click', function () { setOuter('shop'); });
    if (dtabs) {
      dtabs.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        var next = outer === 'fortune' ? 'shop' : 'fortune';
        setOuter(next);
        (next === 'fortune' ? btnF : btnS).focus();
      });
    }
    var back = $('#featBack');
    if (back) back.addEventListener('click', showHome);

    /* .tab 이 아닌 곳(스티커 칩·홈 미니 카드·본문 링크)에서도 코너로 이동 */
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-tab]') : null;
      if (!el || el.classList.contains('tab')) return;
      e.preventDefault();
      if (window.Cheongwoldang) window.Cheongwoldang.switchTab(el.getAttribute('data-tab'));
    });

    /* 조언방으로 가는 동선 (히어로 '점장 냥이' 칩 · 진열대 하단 배너) */
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-go-advice]') : null;
      if (!el) return;
      e.preventDefault();
      setOuter('fortune');
      popBubble();
    });

    /* 진열대 상품 톡톡 */
    $$('.shop-good').forEach(function (g) {
      g.addEventListener('click', function () {
        burst(g, 7);
        var name = g.getAttribute('data-good') || '상품';
        toast(name + ' — 곧 입고될 때 가장 먼저 알려드릴게요! 🐾');
      });
    });

    /* 상단 바 스크롤 상태 */
    var topBar = $('#topBar');
    function onScroll() { if (topBar) topBar.classList.toggle('scrolled', window.scrollY > 24); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    initBubble();
    initClock();

    /* 첫 화면: 기본은 🛍️ 잡화 진열대.
       공유 링크(?t=...)로 들어오면 해당 코너(조언방)를 바로 열고,
       같은 탭에서 새로고침한 경우에는 직전에 보던 탭을 이어서 보여 준다. */
    var q = null;
    try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
    var t = q ? q.get('t') : null;
    var saved = null;
    try { saved = sessionStorage.getItem('cheongwoldang.dtab'); } catch (e) {}
    if (t || (q && q.get('q'))) {
      setOuter('fortune', true);
      if (t === 'dream' && window.DawnFeatures && q.get('q')) {
        window.DawnFeatures.setDreamQuery(q.get('q'));
      }
      if (TITLES[t] && ['tarot', 'dream', 'calendar', 'mbti'].indexOf(t) > -1) {
        if (window.Cheongwoldang) window.Cheongwoldang.switchTab(t);
      }
    } else if (saved === 'fortune') {
      setOuter('fortune', true);
    } else {
      setOuter('shop', true);
    }

    window.setTimeout(function () { booted = true; }, 60);

    /* PWA — https/http 에서만 (앱·file:// 에서는 조용히 넘어간다) */
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
