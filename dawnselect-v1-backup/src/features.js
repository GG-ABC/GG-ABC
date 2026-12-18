/* ============================================================================
   새벽잡화점 새 기능 — 타로 · 꿈해몽 사전 · 이달의 길일 · MBTI × 사주 궁합
   · 모든 계산은 이 기기에서 (서버 요청 없음)
   · 타로: 22장 메이저 아르카나, 주제별(연애·직장·금전·오늘) 리딩, 1장/3장
   · 꿈해몽: 40가지 꿈 사전, 실시간 검색·인기 태그·길몽/흉몽/재물운 필터
   · 길일: 그날의 일진(日辰)과 월건으로 建除十二神을 계산해 길일·조심일 표시
   · MBTI: MBTI 4축 + 일간 오행 상생·상극으로 케미 점수
   ============================================================================ */
(function (root) {
  'use strict';

  var E = window.SajuEngine;

  /* ------------------------------------------------------------- 유틸 */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var s = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
    return val;
  }
  function kstNow() {
    var t = new Date(Date.now() + 9 * 3600 * 1000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), dow: t.getUTCDay() };
  }
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  /* =========================================================== 타로 데이터
     22장 메이저 아르카나. 주제(연애·직장·금전)별 한 문장 + 기본 문장 + 조언 + 역방향. */
  var TAROT = [
    { no: '00', name: '바보', hanja: '愚', kw: '새 출발',
      base: '아직 아무것도 정해지지 않은 백지 위에 서 있어요.',
      love: '설렘은 있지만 확신은 아직이에요. 가볍게 한 걸음만.',
      work: '새 일을 벌이기 좋아요. 완벽한 준비보다 첫걸음이 먼저예요.',
      money: '작은 지출은 괜찮지만 계획 없는 큰 결제는 하루 미루세요.',
      advice: '한 걸음 내딛는 그 자체가 오늘의 답이에요.',
      rev: '준비 없이 뛰어들기보다 신발 끈부터 다시 묶어 보세요.' },
    { no: '01', name: '마법사', hanja: '術', kw: '의지와 시작',
      base: '필요한 도구는 이미 손안에 다 있어요.',
      love: '먼저 말을 꺼내는 쪽이 오늘의 흐름을 잡아요.',
      work: '기획과 제안이 잘 먹히는 날이에요. 준비한 걸 꺼내 보세요.',
      money: '작은 부수입 아이디어가 통할 수 있어요.',
      advice: '고민만 하던 일을 오늘 한 줄로 적어 보세요.',
      rev: '말이 앞서면 신뢰를 잃어요. 하나만 골라 확실히 하세요.' },
    { no: '02', name: '여사제', hanja: '女', kw: '직관',
      base: '말보다 느낌이 먼저 정답을 알고 있어요.',
      love: '상대의 침묵을 재촉하지 마세요. 곧 드러나요.',
      work: '확인되지 않은 소문은 흘려보내세요.',
      money: '지름신이 와도 하루만 참으면 판단이 서요.',
      advice: '조용히 관찰하는 것이 오늘의 실력이에요.',
      rev: '혼자만의 해석이 깊어지면 오해가 돼요. 한 번 물어보세요.' },
    { no: '03', name: '여황제', hanja: '后', kw: '풍요',
      base: '돌보고 키우는 일이 결실로 돌아와요.',
      love: '애정 표현이 넘치는 날. 같이 먹고 쉬는 시간이 약이에요.',
      work: '후배·동료를 챙기면 그게 곧 성과가 돼요.',
      money: '먹고 쓰는 데 돈이 나가지만 기분 좋은 소비예요.',
      advice: '나부터 잘 먹고 잘 자는 게 오늘의 운을 키워요.',
      rev: '과한 베풂은 나를 비워요. 손이 아니라 말로 챙겨 주세요.' },
    { no: '04', name: '황제', hanja: '帝', kw: '질서',
      base: '기준을 세우면 흔들리지 않아요.',
      love: '관계의 선을 분명히 하면 오히려 편해져요.',
      work: '책임을 맡기 좋은 날. 보고와 마감을 확실히 하세요.',
      money: '고정비를 정리하면 여유가 보여요.',
      advice: '오늘 할 일 세 가지만 정해 순서대로 하세요.',
      rev: '고집이 세지면 사람이 떠나요. 한 번 더 들어보세요.' },
    { no: '05', name: '교황', hanja: '敎', kw: '배움',
      base: '오래된 방식이 오늘은 힘이 돼요.',
      love: '소개나 모임 자리에서 좋은 인연이 보여요.',
      work: '멘토나 선배의 조언을 구해 보세요.',
      money: '검증된 곳에 두는 게 안전한 날이에요.',
      advice: '혼자 결론 내지 말고 한 사람에게 물어보세요.',
      rev: '형식에 매이면 답답해져요. 규칙보다 사람을 보세요.' },
    { no: '06', name: '연인', hanja: '戀', kw: '선택',
      base: '마음이 가는 쪽을 고르면 돼요.',
      love: '솔직한 한마디가 관계를 한 칸 앞으로 옮겨요.',
      work: '협업에서 좋은 파트너가 보이는 날이에요.',
      money: '함께 쓰는 돈은 기준을 먼저 맞추세요.',
      advice: '두 갈래 길에서 마음이 오래 머문 쪽이 답이에요.',
      rev: '우유부단이 더 큰 비용이 돼요. 오늘 안에 정하세요.' },
    { no: '07', name: '전차', hanja: '車', kw: '전진',
      base: '멈춰 있던 일이 다시 굴러가요.',
      love: '먼저 연락하면 관계가 빠르게 풀려요.',
      work: '속도를 내도 되는 날. 대신 방향 확인은 필수예요.',
      money: '들어오는 돈이 있으니 회수에 나서 보세요.',
      advice: '오늘은 미루지 말고 한 번에 밀고 나가세요.',
      rev: '속도만 앞서면 사고가 나요. 한 번 쉬어 가세요.' },
    { no: '08', name: '힘', hanja: '力', kw: '인내',
      base: '부드러운 힘이 이기는 날이에요.',
      love: '화내지 않고 한 번 더 말해 보세요.',
      work: '까다로운 상대도 차분하게 대하면 넘어가요.',
      money: '지출을 조여도 스트레스 받지 마세요.',
      advice: '소리보다 호흡이에요. 오늘은 낮게 말하세요.',
      rev: '참는 것과 무시하는 것은 달라요. 선은 지키세요.' },
    { no: '09', name: '은둔자', hanja: '隱', kw: '성찰',
      base: '잠깐 물러나 정리할 시간이 필요해요.',
      love: '혼자만의 시간이 관계를 오히려 건강하게 만들어요.',
      work: '집중이 잘 되는 날. 회의보다 몰입이 답이에요.',
      money: '새 투자보다 지금 가진 것 점검이 이득이에요.',
      advice: '오늘 밤 30분, 아무것도 안 해도 괜찮아요.',
      rev: '너무 오래 숨으면 기회도 지나가요. 문을 조금 열어 두세요.' },
    { no: '10', name: '운명의 수레바퀴', hanja: '輪', kw: '전환',
      base: '흐름이 바뀌는 지점에 서 있어요.',
      love: '오래된 인연이 다시 이어질 수 있어요.',
      work: '타이밍이 좋아요. 미뤄둔 제안을 꺼내세요.',
      money: '정산이나 환급처럼 돌아오는 돈이 있어요.',
      advice: '바뀌는 흐름에 저항하지 말고 올라타세요.',
      rev: '같은 자리에서 도는 느낌이면 습관 하나를 바꿔 보세요.' },
    { no: '11', name: '정의', hanja: '正', kw: '균형',
      base: '공정하게 따져 보면 답이 나와요.',
      love: '감정보다 사실로 이야기해 보세요.',
      work: '계약·서류를 꼼꼼히 보세요. 작은 글씨가 핵심이에요.',
      money: '숫자를 맞춰 보면 새는 곳이 보여요.',
      advice: '오늘은 기록이 나를 지켜 줘요. 메모하세요.',
      rev: '한쪽으로 기운 판단이 오해를 불러요. 반대편도 들어보세요.' },
    { no: '12', name: '매달린 사람', hanja: '懸', kw: '멈춤',
      base: '지금은 매달려 있는 시간이 필요해요.',
      love: '관계를 급히 정하지 마세요. 시간이 답이에요.',
      work: '결정을 미루는 게 전략이 되는 날이에요.',
      money: '큰 지출은 보류하고 조건을 다시 보세요.',
      advice: '다르게 보면 같은 상황이 다른 그림이 돼요.',
      rev: '미루는 데도 끝이 있어요. 마감을 정해 두세요.' },
    { no: '13', name: '죽음', hanja: '死', kw: '마침',
      base: '끝이 있어야 새것이 들어와요.',
      love: '정리할 감정은 정리해야 다음이 열려요.',
      work: '묵은 업무를 끝내면 흐름이 트여요.',
      money: '구독·자동결제를 정리하기 좋은 날이에요.',
      advice: '버리는 결단이 오늘 가장 큰 이득이에요.',
      rev: '끝을 미루면 같은 아픔이 반복돼요. 작게라도 정리하세요.' },
    { no: '14', name: '절제', hanja: '節', kw: '조율',
      base: '양쪽을 섞으면 딱 좋은 지점이 보여요.',
      love: '속도가 다르면 중간에서 만나세요.',
      work: '두 의견을 합치는 역할이 어울리는 날이에요.',
      money: '수입과 지출의 비율을 조정해 보세요.',
      advice: '한 번에 하나씩, 온도 조절하듯 하루를 쓰세요.',
      rev: '과하거나 모자란 쪽으로 기울었어요. 중간으로 돌아오세요.' },
    { no: '15', name: '악마', hanja: '魔', kw: '집착',
      base: '놓고 싶은데 손이 안 떨어지는 게 있어요.',
      love: '집착과 애정을 구분해 보세요.',
      work: '성과에 대한 압박이 몸을 먼저 지치게 해요.',
      money: '충동구매의 유혹이 강한 날이에요. 장바구니에만 담아 두세요.',
      advice: '오늘 하나만 끊어 보세요. 그게 자유의 시작이에요.',
      rev: '묶여 있던 것이 풀려요. 미련을 내려놓기 좋은 날이에요.' },
    { no: '16', name: '탑', hanja: '塔', kw: '흔들림',
      base: '예상 밖의 변수로 판이 흔들려요.',
      love: '갑작스러운 말에 상처받지 마세요. 뒤에 진심이 있어요.',
      work: '변수 대비책을 미리 만들어 두세요.',
      money: '예상 못 한 지출에 대비해 여유를 두세요.',
      advice: '무너진 자리에서 다시 쌓으면 더 단단해져요.',
      rev: '큰 붕괴는 피했지만 균열은 남아 있어요. 작은 보수를 미루지 마세요.' },
    { no: '17', name: '별', hanja: '星', kw: '희망',
      base: '기다리던 소식이 별빛처럼 와요.',
      love: '오래 바라던 마음에 작은 신호가 와요.',
      work: '장기 계획에 좋은 신호예요. 기록해 두세요.',
      money: '작지만 꾸준한 수입이 자리를 잡아요.',
      advice: '오늘 밤, 소원 하나를 적어 두세요.',
      rev: '기대가 커지면 실망도 커요. 기대치를 조금 낮추세요.' },
    { no: '18', name: '달', hanja: '月', kw: '안개',
      base: '보이는 것과 실제가 달라요.',
      love: '오해가 생기기 쉬워요. 추측 대신 질문하세요.',
      work: '확인되지 않은 정보로 움직이지 마세요.',
      money: '조건이 흐릿한 제안은 피하세요.',
      advice: '오늘은 결정보다 확인이 먼저예요.',
      rev: '안개가 걷히고 있어요. 조금만 더 기다리면 보여요.' },
    { no: '19', name: '태양', hanja: '日', kw: '환함',
      base: '숨기지 않을 때 모든 게 환해져요.',
      love: '좋아하는 마음을 표현하기 좋은 날이에요.',
      work: '발표·면접에 강한 날. 자신 있게 나가세요.',
      money: '들어오는 돈이 기대보다 좋아요.',
      advice: '웃는 얼굴이 오늘의 가장 좋은 무기예요.',
      rev: '기운이 조금 흐려도 방향은 맞아요. 무리만 하지 마세요.' },
    { no: '20', name: '심판', hanja: '審', kw: '소환',
      base: '지난 일이 다시 불려 나와 정리돼요.',
      love: '오래된 인연에서 답이 와요. 연락해 보세요.',
      work: '재도전·재응시에 좋은 흐름이에요.',
      money: '잊고 있던 돈이 돌아올 수 있어요.',
      advice: '미뤄둔 사과나 정산을 오늘 처리해 보세요.',
      rev: '지난 일에 매달리면 앞이 안 보여요. 한 번만 돌아보고 닫으세요.' },
    { no: '21', name: '세계', hanja: '世', kw: '완성',
      base: '하나가 끝나고 다음 문이 열려요.',
      love: '관계가 한 단계 깊어지는 시점이에요.',
      work: '오래 준비한 일이 마무리에 닿아요.',
      money: '목표한 금액에 가까워져요. 축하해도 좋아요.',
      advice: '끝을 축하하고 다음을 천천히 그려 보세요.',
      rev: '마무리가 조금 미뤄져요. 마지막 한 끗만 더 챙기세요.' }
  ];
  var THEMES = ['연애', '직장', '금전', '오늘'];
  var TAROT_POS3 = ['과거', '현재', '앞으로'];
  var tarotState = { theme: '오늘', count: 3, round: 0, cards: [], revealed: [] };

  function themeText(card, theme) {
    if (theme === '연애') return card.love;
    if (theme === '직장') return card.work;
    if (theme === '금전') return card.money;
    return card.base;
  }
  function userSeed() {
    var s = store('cheongwoldang.tarot.seed.v1');
    if (!s) {
      s = String(Math.floor(Math.random() * 1e9));
      store('cheongwoldang.tarot.seed.v1', s);
    }
    return s;
  }
  function dayKey() { var n = kstNow(); return iso(n.y, n.m, n.d); }

  /* 오늘의 한 장 — 날짜·기기 시드로 고정 */
  function todayCard() {
    var r = rng('taro|' + userSeed() + '|' + dayKey());
    var i = Math.floor(r() * TAROT.length);
    return { card: TAROT[i], rev: r() < 0.26, no: i };
  }

  function drawSpread(n) {
    var r = rng('taro|' + userSeed() + '|' + dayKey() + '|' + tarotState.theme + '|' + n + '|' + tarotState.round);
    var pool = TAROT.map(function (c, i) { return { c: c, k: r() }; });
    pool.sort(function (a, b) { return a.k - b.k; });
    var out = [];
    for (var i = 0; i < n; i++) out.push({ card: pool[i].c, rev: r() < 0.26 });
    tarotState.cards = out;
    tarotState.revealed = out.map(function () { return false; });
  }

  function cardFaceHTML(slot, idx, label) {
    var c = slot.card;
    return '<div class="taro-slot">' +
      '<small>' + esc(label) + '</small>' +
      '<button class="t-card" type="button" data-taro-card="' + idx + '" aria-label="' + esc(label) + ' 카드 뒤집기" aria-pressed="false">' +
        '<span class="t-inner">' +
          '<span class="t-face t-back"><span class="tm" aria-hidden="true">月</span><span class="ts">새벽잡화점</span></span>' +
          '<span class="t-face t-front">' +
            '<span class="tn">NO. ' + esc(c.no) + '</span>' +
            '<span class="tg" aria-hidden="true">' + esc(c.hanja) + '</span>' +
            '<span class="tname">' + esc(c.name) + '</span>' +
            '<span class="tkw">' + esc(c.kw) + '</span>' +
            (slot.rev ? '<span class="trev">역방향</span>' : '') +
          '</span>' +
        '</span>' +
      '</button>' +
    '</div>';
  }

  function tarotSummaryHTML() {
    if (!tarotState.revealed.length || !tarotState.revealed.every(Boolean)) return '';
    var cards = tarotState.cards, theme = tarotState.theme;
    if (tarotState.count === 1) {
      var s0 = cards[0];
      return '<div class="taro-summary" role="status">' +
        '<small>ONE CARD · ' + esc(theme) + '</small>' +
        '<h3>「' + esc(s0.card.name) + '」 — ' + esc(s0.card.kw) + (s0.rev ? ' (역방향)' : '') + '</h3>' +
        '<p>' + esc(themeText(s0.card, theme)) + ' ' + (s0.rev ? esc(s0.card.rev) : '') + '</p>' +
        '<span class="taro-advice">점장 냥이의 한마디 · ' + esc(s0.card.advice) + '</span>' +
      '</div>';
    }
    var lines = cards.map(function (s, i) {
      return '<li><b>' + TAROT_POS3[i] + ' · ' + esc(s.card.name) + (s.rev ? ' ↔' : '') + '</b>' +
        '<span>' + esc(themeText(s.card, theme)) + ' ' + (s.rev ? esc(s.card.rev) : '') + '</span></li>';
    }).join('');
    return '<div class="taro-summary" role="status">' +
      '<small>3 CARD READING · ' + esc(theme) + '</small>' +
      '<h3>' + esc(cards[0].card.name) + ' → ' + esc(cards[1].card.name) + ' → ' + esc(cards[2].card.name) + '</h3>' +
      '<ul class="taro-lines">' + lines + '</ul>' +
      '<p>지금은 「' + esc(cards[1].card.name) + '」 — ' + esc(cards[1].card.base) + ' 그 흐름이 ' + esc(cards[2].card.kw) + ' 쪽으로 움직이고 있어요.</p>' +
      '<span class="taro-advice">점장 냥이의 한마디 · ' + esc(cards[2].card.advice) + '</span>' +
    '</div>';
  }

  function renderTarotThemes() {
    var box = $('#taroThemes');
    if (!box) return;
    box.innerHTML = THEMES.map(function (t) {
      return '<button type="button" class="cw-chip' + (tarotState.theme === t ? ' is-on' : '') + '" data-taro-theme="' + t + '" aria-pressed="' + (tarotState.theme === t) + '">' + t + '</button>';
    }).join('');
    $$('[data-taro-theme]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        tarotState.theme = b.getAttribute('data-taro-theme');
        renderTarotThemes();
        newRound();
      });
    });
    var seg = $('#taroModes');
    $$('[data-taro-mode]', seg).forEach(function (b) {
      var on = Number(b.getAttribute('data-taro-mode')) === tarotState.count;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function newRound() {
    drawSpread(tarotState.count);
    renderTarotPanel();
  }

  function renderTarotPanel() {
    renderTarotThemes();
    var stage = $('#taroStage');
    if (!stage) return;
    stage.className = 'taro-stage' + (tarotState.count === 1 ? ' one' : '');
    stage.innerHTML = tarotState.cards.map(function (s, i) {
      return cardFaceHTML(s, i, tarotState.count === 1 ? '오늘의 한 장' : TAROT_POS3[i]);
    }).join('');
    var hint = $('#taroHint');
    if (hint) hint.textContent = tarotState.count === 1
      ? '카드를 눌러 오늘의 한 장을 뒤집어 보세요.'
      : '카드를 하나씩 눌러 세 장을 모두 뒤집어 보세요.';
    var sum = $('#taroSummary');
    if (sum) sum.innerHTML = tarotSummaryHTML();

    $$('[data-taro-card]', stage).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = Number(btn.getAttribute('data-taro-card'));
        tarotState.revealed[i] = !tarotState.revealed[i];
        btn.classList.toggle('is-flipped', tarotState.revealed[i]);
        btn.setAttribute('aria-pressed', String(tarotState.revealed[i]));
        var all = tarotState.revealed.every(Boolean);
        var h = $('#taroHint');
        if (h) h.textContent = all
          ? '카드가 모두 열렸어요. 아래에서 풀이를 확인해 보세요.'
          : (tarotState.count === 1 ? '카드를 눌러 오늘의 한 장을 뒤집어 보세요.' : '카드를 하나씩 눌러 세 장을 모두 뒤집어 보세요.');
        var s2 = $('#taroSummary');
        if (s2) s2.innerHTML = tarotSummaryHTML();
      });
    });
  }

  /* ------------------------------------------------------ 미니 타로 카드 (3장 팬) */
  function miniSpread() {
    var r = rng('minitaro|' + userSeed() + '|' + dayKey());
    var pool = TAROT.map(function (c) { return { c: c, k: r() }; });
    pool.sort(function (a, b) { return a.k - b.k; });
    var out = [];
    for (var i = 0; i < 3; i++) out.push({ card: pool[i].c, rev: r() < 0.26 });
    return out;
  }
  function renderMiniTarot() {
    var fan = $('#miniTaroFan');
    if (!fan) return;
    var picks = miniSpread();
    fan.innerHTML = picks.map(function (s, i) {
      var c = s.card;
      var line = c.base.length > 24 ? c.base.slice(0, 23) + '…' : c.base;
      return '<button class="tcard-btn" type="button" data-i="' + i + '" data-no="' + esc(c.no) +
        '" data-glyph="' + esc(c.hanja) + '" data-name="' + esc(c.name) + '" data-kw="' + esc(c.kw) +
        '" aria-label="오늘의 타로 카드 ' + (i + 1) + ' 뒤집기" aria-pressed="false">' +
        '<span class="flip-in">' +
          '<span class="face front"><span class="f-moon" aria-hidden="true">☾</span>' +
            '<span class="f-stars" aria-hidden="true">✦ ✧ ✦</span><span class="f-num">NO. ' + esc(c.no) + '</span></span>' +
          '<span class="face back"><span class="b-glyph" aria-hidden="true">' + esc(c.hanja) + '</span>' +
            '<b class="b-name">' + esc(c.name) + '</b><span class="b-line">' + esc(line) + '</span></span>' +
        '</span>' +
      '</button>';
    }).join('');
    var res = $('#miniTaroResult'), hint = $('#miniTaroHint');
    var HINT = '🐾 마음에 끌리는 카드를 한 장 골라봐!';
    $$('.tcard-btn', fan).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var was = btn.classList.contains('flipped');
        $$('.tcard-btn', fan).forEach(function (x) {
          x.classList.remove('flipped');
          x.setAttribute('aria-pressed', 'false');
        });
        if (was) {
          if (res) { res.textContent = HINT; res.classList.remove('hit'); }
          if (hint) hint.textContent = '탭해서 뒤집기 ↻';
          return;
        }
        btn.classList.add('flipped');
        btn.setAttribute('aria-pressed', 'true');
        if (res) {
          res.innerHTML = esc(btn.getAttribute('data-glyph')) + ' 오늘의 카드는 <b>' +
            esc(btn.getAttribute('data-name')) + '</b> · ' + esc(btn.getAttribute('data-kw'));
          res.classList.add('hit');
          res.classList.remove('pop');
          void res.offsetWidth;
          res.classList.add('pop');
        }
        if (hint) hint.textContent = '다시 탭하면 원래대로 ↻';
        if (window.DawnUI && window.DawnUI.burst) window.DawnUI.burst(btn, 9);
      });
    });
  }

  /* ========================================================= 꿈해몽 데이터 */
  var DREAMS = [
    { id: 'pig', keyword: '돼지', hanja: '豚', tone: 'gold', badges: ['길몽', '재물운'], tags: ['돼지', '복돈', '재물', '횡재'],
      summary: '돼지를 보거나 안는 꿈은 재물과 복이 들어오는 대길몽이에요.',
      lead: '돼지는 예로부터 복과 풍요의 상징이에요. 막혀 있던 재물의 흐름이 열릴 신호로 읽습니다.',
      scene: '돼지가 집 안으로 들어오거나 안고 있는 꿈은 특히 좋은 재물운을 뜻해요. 누군가 돼지를 건네주는 꿈이라면 귀인의 도움으로 소득이 생길 수 있어요.',
      advice: '오늘은 받을 돈이나 미뤄둔 정산이 있다면 먼저 연락해 보세요. 작은 부수입의 씨앗도 놓치지 마세요.',
      lucky: ['숫자 8', '금색', '오전 기회'] },
    { id: 'teeth', keyword: '이빨', hanja: '齒', tone: 'seal', badges: ['흉몽'], tags: ['이빨', '치아', '이가 빠지는 꿈', '건강'],
      summary: '이가 빠지거나 부러지는 꿈은 건강과 관계의 작은 균열을 알려요.',
      lead: '이가 빠지는 꿈은 불안과 상실감이 크게 다가오는 밤에 자주 나타나요. 나쁜 일이 생긴다는 뜻이 아니라, 지금 신경 쓰이는 부분을 알려주는 신호예요.',
      scene: '이가 저절로 빠지거나 피가 나는 꿈은 지나친 긴장과 피로의 표현일 때가 많아요. 다투던 중 이가 부러졌다면 말로 인한 오해를 조심해 보세요.',
      advice: '중요한 말은 문자보다 직접 만나서 하는 게 좋아요. 물도 평소보다 한 잔 더 챙겨 마시고요.',
      lucky: ['숫자 2', '흰색', '저녁 휴식'] },
    { id: 'snake', keyword: '뱀', hanja: '蛇', tone: 'gold', badges: ['길몽', '재물운'], tags: ['뱀', '구렁이', '재물', '귀인'],
      summary: '뱀이 몸을 감거나 따라오는 꿈은 재물과 귀인의 도움을 뜻해요.',
      lead: '뱀은 무섭게 느껴지지만 꿈에서는 재물과 변화, 숨은 귀인의 상징으로 자주 등장해요.',
      scene: '뱀이 몸에 감기거나 물지 않고 따라오는 꿈은 주변의 도움으로 이득을 보는 길몽이에요. 뱀을 잡는 꿈이라면 경쟁에서 유리해지거나 계획을 장악하게 돼요.',
      advice: '누군가의 제안을 무작정 거절하지 말고 한 번 더 들어보세요. 오늘의 귀인은 가까운 곳에 있어요.',
      lucky: ['숫자 6', '초록색', '오후 연락'] },
    { id: 'water', keyword: '물', hanja: '水', tone: 'jade', badges: ['길몽', '재물운'], tags: ['물', '맑은 물', '강', '바다', '재물'],
      summary: '맑은 물이 넘쳐흐르는 꿈은 재물과 기회가 밀려오는 길몽이에요.',
      lead: '물은 감정과 재물의 흐름을 상징해요. 맑고 넘치는 물일수록 좋은 기운이 차오르고 있다는 뜻이에요.',
      scene: '맑은 물에서 헤엄치거나 물이 집 안까지 차오르는 꿈은 재물운이 크게 들어오는 신호예요. 반대로 흙탕물이라면 감정 소모를 줄이는 게 먼저예요.',
      advice: '새로운 일을 시작하거나 작은 투자를 검토하기 좋아요. 감정이 흔들릴 땐 결정을 조금 미뤄도 괜찮아요.',
      lucky: ['숫자 1', '파란색', '물가 산책'] },
    { id: 'exam', keyword: '시험', hanja: '試', tone: 'seal', badges: ['흉몽'], tags: ['시험', '수능', '문제', '긴장'],
      summary: '시험을 망치거나 문제를 못 푸는 꿈은 긴장과 책임감의 표현이에요.',
      lead: '시험 꿈은 실제 시험보다 "잘 해내야 한다"는 압박이 클 때 자주 나타나요. 평소 얼마나 책임감이 강한지 보여주는 꿈이기도 해요.',
      scene: '시험지를 받았는데 백지이거나 시간이 부족한 꿈은 준비보다 긴장이 앞선 상태예요. 이미 본 시험을 다시 보는 꿈이라면 지난 일에 대한 미련이 남아 있다는 신호일 수 있어요.',
      advice: '모든 걸 한 번에 해내려 하지 말고, 가장 중요한 한 가지부터 체크리스트에 적어 보세요.',
      lucky: ['숫자 4', '하늘색', '오전 집중'] },
    { id: 'poop', keyword: '똥', hanja: '福', tone: 'gold', badges: ['길몽', '재물운'], tags: ['똥', '오물', '횡재', '재물'],
      summary: '똥을 밟거나 더러워지는 꿈은 뜻밖의 횡재를 부르는 길몽이에요.',
      lead: '꿈속의 똥은 더러운 것이 아니라 재물과 복이 쌓이는 상징으로 풀이해요. 보기에 불쾌할수록 재물운이 크다는 말도 있답니다.',
      scene: '똥을 밟거나 옷에 묻는 꿈은 예상치 못한 이득이 생기는 길몽이에요. 똥을 치우는 꿈이라면 정리한 만큼 성과가 따라와요.',
      advice: '평소 눈여겨보던 기회에 작은 행동으로 참여해 보세요. 생각지 못한 보너스가 올 수 있어요.',
      lucky: ['숫자 9', '노란색', '즉흥 행동'] },
    { id: 'fire', keyword: '불', hanja: '火', tone: 'gold', badges: ['길몽', '재물운'], tags: ['불', '화재', '불이 나는 꿈', '열정'],
      summary: '활활 타는 불을 바라보는 꿈은 열정과 재물운이 타오르는 길몽이에요.',
      lead: '불은 강한 에너지와 변화, 성공을 상징해요. 불이 밝게 타오를수록 막혀 있던 일이 풀릴 기운이 강해요.',
      scene: '집이나 산이 환하게 타오르는 꿈은 큰 성취나 갑작스러운 좋은 소식을 뜻해요. 불을 끄는 꿈이라면 감정을 가라앉히고 상황을 안정시키는 게 좋아요.',
      advice: '미뤄둔 발표나 연락을 과감하게 꺼내 보세요. 열정이 그대로 전달되는 날이에요.',
      lucky: ['숫자 3', '붉은색', '정오 전후'] },
    { id: 'sky', keyword: '하늘', hanja: '天', tone: 'jade', badges: ['길몽'], tags: ['하늘', '구름', '날다', '성취'],
      summary: '높은 하늘로 올라가는 꿈은 승진과 성취의 기회가 열리는 길몽이에요.',
      lead: '하늘은 한계와 가능성, 사회적 성취를 상징해요. 맑고 높은 하늘을 보는 꿈은 앞길이 트인다는 신호예요.',
      scene: '하늘을 날거나 구름 위로 올라가는 꿈은 승진이나 합격, 새로운 무대로의 도약을 뜻해요. 하늘에서 별을 따는 꿈은 명예와 인정운이 따라요.',
      advice: '평소보다 조금 더 큰 목표를 말해 보세요. 주변에서 예상보다 반가운 지지를 받을 수 있어요.',
      lucky: ['숫자 5', '남색', '높은 곳'] },
    { id: 'rain', keyword: '비', hanja: '雨', tone: 'jade', badges: ['길몽', '재물운'], tags: ['비', '소나기', '우산', '청소'],
      summary: '단비가 촉촉이 내리는 꿈은 감정의 정화와 재물운을 함께 불러요.',
      lead: '비는 하늘에서 내려오는 복과 정화의 상징이에요. 답답했던 마음이 씻겨 내려가고 새 흐름이 시작될 수 있어요.',
      scene: '비를 맞으며 기분이 좋아지는 꿈은 오해가 풀리거나 마음이 정리되는 길몽이에요. 비가 그친 뒤 무지개가 떴다면 노력의 결실이 곧 보인답니다.',
      advice: '묵혀둔 서운함을 조용히 정리해 보세요. 집 안 구석을 정리하면 생각보다 기분이 맑아져요.',
      lucky: ['숫자 7', '연한 파랑', '비 그친 뒤'] },
    { id: 'dog', keyword: '개', hanja: '犬', tone: 'jade', badges: ['길몽'], tags: ['개', '강아지', '충성', '친구'],
      summary: '개가 반갑게 꼬리를 치며 다가오는 꿈은 든든한 조력자를 뜻해요.',
      lead: '개는 신뢰와 우정, 나를 지켜주는 존재를 상징해요. 꿈에서 개가 해치지 않으면 좋은 관계와 도움을 암시해요.',
      scene: '강아지가 따라오거나 품에 안기는 꿈은 가까운 사람에게서 힘이 되는 소식을 듣는다는 뜻이에요. 개가 짖으면 충고를 귀담아들여 보세요.',
      advice: '연락이 뜸한 친구에게 안부를 보내 보세요. 기분 좋은 연결이 생겨요.',
      lucky: ['숫자 8', '베이지색', '저녁 산책'] },
    { id: 'fall', keyword: '추락', hanja: '落', tone: 'seal', badges: ['흉몽'], tags: ['추락', '떨어지는 꿈', '높은 곳', '불안'],
      summary: '높은 곳에서 떨어지는 꿈은 통제감을 잃고 불안이 커진 상태를 보여줘요.',
      lead: '추락하는 꿈은 무언가를 놓치고 싶지 않은 마음, 통제하지 못하는 상황에 대한 불안이 클 때 나타나요.',
      scene: '높은 곳에서 아래로 떨어지는 꿈은 일이나 관계에서 버티고 있다는 신호예요. 떨어지다 멈추거나 날아오르는 꿈이라면 위기를 지혜롭게 넘길 수 있어요.',
      advice: '혼자 감당하지 말고 도움을 요청해 보세요. 잠들기 전 스트레칭과 호흡이 도움이 돼요.',
      lucky: ['숫자 2', '따뜻한 차', '일찍 휴식'] },
    { id: 'cat', keyword: '고양이', hanja: '貓', tone: 'seal', badges: ['흉몽'], tags: ['고양이', '야옹', '거리감', '예민'],
      summary: '고양이가 할퀴거나 도망가는 꿈은 예민해진 마음과 관계의 거리감을 알려줘요.',
      lead: '고양이는 독립성과 직관의 상징이지만, 꿈에서는 가까운 관계에서 느끼는 미묘한 서운함으로 나타나기도 해요.',
      scene: '고양이가 할퀴는 꿈은 가까운 사람의 말에 상처받을 수 있으니 감정을 바로 쏟아내지 않는 게 좋아요. 고양이가 품에 안기는 꿈이라면 직관이 잘 맞는 하루예요.',
      advice: '상대의 말을 곧이곧대로 받아들이기 전에 한 템포 쉬어가세요. 나만의 시간 10분이 큰 힘이 됩니다.',
      lucky: ['숫자 6', '보랏빛', '조용한 티타임'] },
    { id: 'ancestor', keyword: '조상', hanja: '祖', tone: 'jade', badges: ['길몽'], tags: ['조상', '돌아가신 분', '제사', '보호'],
      summary: '돌아가신 조상님이 웃으며 무언가를 건네는 꿈은 보호와 귀인운을 뜻해요.',
      lead: '조상님이나 돌아가신 어른이 꿈에 나타나는 것은 보이지 않는 곳에서 나를 지켜보고 있다는 위로의 신호로 풀이해요.',
      scene: '웃는 얼굴로 음식을 주거나 고개를 끄덕이는 꿈은 좋은 귀인과 도움을 뜻해요. 무서운 표정이라면 조급함을 내려놓고 휴식을 챙기라는 메시지예요.',
      advice: '가족에게 짧게라도 안부를 전해 보세요. 마음이 놓이고 행운이 이어집니다.',
      lucky: ['숫자 3', '아이보리', '가족 연락'] },
    { id: 'fish', keyword: '물고기', hanja: '魚', tone: 'gold', badges: ['길몽', '재물운'], tags: ['물고기', '잉어', '낚시', '재물'],
      summary: '물고기가 손에 잡히거나 뛰어오르는 꿈은 재물과 성과가 눈앞에 온 신호예요.',
      lead: '물고기는 재물과 생명력, 잡히는 기회를 상징해요. 물속 물고기가 맑고 활발할수록 흐름이 좋아요.',
      scene: '물고기를 잡거나 안는 꿈은 노력한 만큼 소득이 생긴다는 뜻이에요. 물고기가 죽어 떠오르면 건강과 체력을 먼저 챙기세요.',
      advice: '오늘은 미뤄둔 지원이나 제안에 답을 주기 좋아요. 손에서 놓치기 전에 잡으세요.',
      lucky: ['숫자 6', '물빛 파랑', '오전 물가'] },
    { id: 'dragon', keyword: '용', hanja: '龍', tone: 'gold', badges: ['길몽'], tags: ['용', '구름', '승천', '출세'],
      summary: '용이 하늘로 오르는 꿈은 큰 기회와 출세의 조짐을 뜻해요.',
      lead: '용은 권위와 큰 변화, 비상을 상징해요. 꿈에서 용이 해를 향해 오르면 큰일을 이루는 흐름이에요.',
      scene: '용을 보거나 타는 꿈은 승진·합격·큰 계약처럼 판이 커지는 일을 암시해요. 용이 물속에 있으면 아직 때를 기다리는 중이라는 뜻이에요.',
      advice: '큰 결정을 미루지 마세요. 오늘의 배짱이 다음 몇 달을 바꿔요.',
      lucky: ['숫자 9', '황금색', '정오'] },
    { id: 'tiger', keyword: '호랑이', hanja: '虎', tone: 'gold', badges: ['길몽'], tags: ['호랑이', '맹수', '용기', '권력'],
      summary: '호랑이가 다가오거나 함께 걷는 꿈은 강한 힘과 권위를 얻는 길몽이에요.',
      lead: '호랑이는 용기와 권위, 사람을 이끄는 힘을 상징해요. 두렵더라도 물리지 않으면 좋은 신호예요.',
      scene: '호랑이를 타거나 앞에서 길을 여는 꿈은 큰 책임을 맡게 된다는 뜻이에요. 호랑이가 집에 들어오면 귀한 손님이나 큰 소식이 와요.',
      advice: '오늘은 먼저 나서서 결정하세요. 미루면 주도권을 놓칩니다.',
      lucky: ['숫자 3', '주황색', '오전 회의'] },
    { id: 'turtle', keyword: '거북이', hanja: '龜', tone: 'jade', badges: ['길몽'], tags: ['거북이', '장수', '느림', '안정'],
      summary: '거북이가 물가에 앉아 있는 꿈은 오래가는 재물과 무병장수를 뜻해요.',
      lead: '거북이는 장수와 안정, 꾸준함의 상징이에요. 느려 보여도 끝까지 가는 힘을 뜻해요.',
      scene: '거북이를 잡거나 등에 태우는 꿈은 오래 준비한 일이 안정적으로 결실을 맺는다는 뜻이에요. 거북이가 물로 돌아가면 건강이 회복되는 신호예요.',
      advice: '오늘은 서두르지 마세요. 천천히 한 걸음이 오래 갑니다.',
      lucky: ['숫자 5', '청록색', '저녁 산책'] },
    { id: 'bird', keyword: '새', hanja: '鳥', tone: 'jade', badges: ['길몽'], tags: ['새', '까치', '날개', '소식'],
      summary: '새가 날아와 지저귀는 꿈은 반가운 소식과 자유를 뜻해요.',
      lead: '새는 소식과 자유, 새로운 시작을 상징해요. 까치가 울면 반가운 손님이 온다는 옛말도 있어요.',
      scene: '새가 손에 앉거나 어깨에 내려오는 꿈은 좋은 소식이 직접 찾아온다는 뜻이에요. 새가 날아가 버리면 미뤄둔 연락을 서두르세요.',
      advice: '오늘 온 연락은 반드시 답하세요. 그 안에 기회가 숨어 있어요.',
      lucky: ['숫자 4', '하늘색', '아침'] },
    { id: 'butterfly', keyword: '나비', hanja: '蝶', tone: 'jade', badges: ['길몽'], tags: ['나비', '변화', '꽃밭', '설렘'],
      summary: '나비가 손끝에 앉는 꿈은 변화와 설렘이 시작되는 길몽이에요.',
      lead: '나비는 변화와 아름다움, 짧지만 강한 설렘을 상징해요. 애벌레가 나비가 되듯 지금의 변화는 성장의 과정이에요.',
      scene: '나비를 잡거나 따라가는 꿈은 새로운 인연이나 일의 전환을 뜻해요. 나비가 사라지면 아직 때가 아니라는 신호이니 조급해하지 마세요.',
      advice: '오늘은 평소와 다른 길로 가 보세요. 작은 변화가 운을 부릅니다.',
      lucky: ['숫자 7', '연보라', '오후'] },
    { id: 'flower', keyword: '꽃', hanja: '花', tone: 'jade', badges: ['길몽'], tags: ['꽃', '꽃밭', '선물', '기쁨'],
      summary: '꽃이 활짝 피어 있는 꿈은 기쁜 일과 인연이 만개하는 길몽이에요.',
      lead: '꽃은 기쁨과 사랑, 결실의 상징이에요. 꽃이 활짝 필수록 좋은 일이 무르익고 있다는 뜻이에요.',
      scene: '꽃을 받거나 꽃밭을 걷는 꿈은 애정과 인정을 받는다는 뜻이에요. 시든 꽃을 보면 컨디션을 먼저 챙기세요.',
      advice: '오늘은 고마운 사람에게 마음을 표현해 보세요. 관계가 한 뼘 자랍니다.',
      lucky: ['숫자 2', '분홍색', '낮 시간'] },
    { id: 'mountain', keyword: '산', hanja: '山', tone: 'jade', badges: ['길몽'], tags: ['산', '등산', '정상', '목표'],
      summary: '산에 오르거나 정상에 서는 꿈은 목표 달성과 성취를 뜻해요.',
      lead: '산은 목표와 인내, 높은 자리를 상징해요. 오르는 과정이 힘들어도 정상에 서면 시야가 열려요.',
      scene: '산을 힘들게 올라 정상에 서는 꿈은 큰일을 해낸다는 뜻이에요. 산에서 길을 잃으면 방향을 다시 점검하라는 신호예요.',
      advice: '오늘은 목표를 한 줄로 적어 보세요. 그 문장이 오늘의 지도가 됩니다.',
      lucky: ['숫자 8', '짙은 초록', '아침'] },
    { id: 'sea', keyword: '바다', hanja: '海', tone: 'jade', badges: ['길몽', '재물운'], tags: ['바다', '파도', '수평선', '재물'],
      summary: '넓은 바다를 바라보는 꿈은 마음이 트이고 큰 기회가 열리는 길몽이에요.',
      lead: '바다는 감정의 깊이와 무한한 가능성을 상징해요. 잔잔한 바다일수록 마음이 편안해지고 운이 고르게 흐릅니다.',
      scene: '바다에서 수영하거나 배를 타는 꿈은 큰 흐름에 몸을 맡긴다는 뜻이에요. 거센 파도에 휩쓸리면 감정 기복을 조심하세요.',
      advice: '오늘은 큰 그림을 생각해 보세요. 작은 걱정이 줄어듭니다.',
      lucky: ['숫자 1', '바다색', '저녁'] },
    { id: 'snow', keyword: '눈', hanja: '雪', tone: 'jade', badges: ['길몽'], tags: ['눈', '첫눈', '하얀', '정리'],
      summary: '눈이 소복이 쌓이는 꿈은 나쁜 일이 덮이고 새출발이 시작되는 길몽이에요.',
      lead: '눈은 정화와 새로움, 고요함을 상징해요. 하얗게 덮인 풍경은 지난 일이 정리되고 있다는 뜻이에요.',
      scene: '눈을 맞으며 걸어가는 꿈은 조용히 좋은 일이 익어간다는 뜻이에요. 눈을 치우는 꿈이라면 미뤄둔 정리를 시작하라는 신호예요.',
      advice: '오늘은 책상 한 칸만 정리해 보세요. 머리도 같이 맑아집니다.',
      lucky: ['숫자 1', '흰색', '이른 아침'] },
    { id: 'wind', keyword: '바람', hanja: '風', tone: 'seal', badges: ['흉몽'], tags: ['바람', '강풍', '소문', '변화'],
      summary: '거센 바람에 흔들리는 꿈은 주변의 소문과 변화를 조심하라는 신호예요.',
      lead: '바람은 변화와 소문, 흔들리는 마음을 상징해요. 산들바람이면 좋은 변화, 돌풍이면 주의가 필요해요.',
      scene: '강한 바람에 물건이 날아가는 꿈은 예상치 못한 변수로 계획이 흔들린다는 뜻이에요. 바람이 문을 열고 들어오면 새 소식이 옵니다.',
      advice: '오늘은 말을 아끼세요. 한마디가 바람을 키울 수 있어요.',
      lucky: ['숫자 6', '회색', '실내에서'] },
    { id: 'house', keyword: '집', hanja: '家', tone: 'jade', badges: ['길몽'], tags: ['집', '이사', '방', '가족'],
      summary: '새 집으로 이사하거나 집을 고치는 꿈은 생활의 흐름이 좋아지는 길몽이에요.',
      lead: '집은 나의 몸과 마음, 생활의 기반을 상징해요. 집이 밝고 넓을수록 마음의 여유가 커지고 있어요.',
      scene: '새 집에 들어가는 꿈은 환경이 바뀌고 운이 새로 시작된다는 뜻이에요. 집이 무너지거나 비가 새면 생활 리듬을 먼저 손보세요.',
      advice: '오늘은 집 안에서 가장 신경 쓰이는 곳 하나를 고쳐 보세요. 운도 같이 정돈됩니다.',
      lucky: ['숫자 4', '아이보리', '오후'] },
    { id: 'road', keyword: '길', hanja: '路', tone: 'jade', badges: ['길몽'], tags: ['길', '도로', '갈림길', '방향'],
      summary: '곧게 뻗은 길을 걷는 꿈은 앞길이 열리고 방향이 잡히는 길몽이에요.',
      lead: '길은 인생의 방향과 선택을 상징해요. 길이 밝고 곧을수록 흐름이 맑아요.',
      scene: '갈림길에서 한쪽을 고르는 꿈은 지금 결정해야 할 일이 있다는 뜻이에요. 길을 잃으면 누군가에게 물어보라는 신호예요.',
      advice: '오늘 결정할 일은 종이에 두 갈래로 적어 보세요. 답이 보입니다.',
      lucky: ['숫자 3', '노란색', '오전'] },
    { id: 'bridge', keyword: '다리', hanja: '橋', tone: 'jade', badges: ['길몽'], tags: ['다리', '건너기', '연결', '기회'],
      summary: '다리를 건너는 꿈은 관계나 일의 연결이 이뤄지는 길몽이에요.',
      lead: '다리는 이어짐과 통과, 기회를 상징해요. 다리를 무사히 건너면 막힌 일이 풀린다는 뜻이에요.',
      scene: '긴 다리를 건너는 꿈은 힘든 과정을 지나 새 국면으로 간다는 뜻이에요. 다리가 끊어져 있으면 무리한 확장을 잠시 멈추세요.',
      advice: '오늘은 연락이 끊긴 사람에게 먼저 다리를 놓아 보세요.',
      lucky: ['숫자 5', '하늘색', '낮'] },
    { id: 'door', keyword: '문', hanja: '門', tone: 'jade', badges: ['길몽'], tags: ['문', '열쇠', '들어가다', '기회'],
      summary: '문이 저절로 열리는 꿈은 막혀 있던 기회가 열린다는 길몽이에요.',
      lead: '문은 기회와 경계, 새로운 국면을 상징해요. 문이 활짝 열리면 들어갈 준비가 된 상태예요.',
      scene: '문을 열고 들어가는 꿈은 새 일에 뛰어들게 된다는 뜻이에요. 문이 잠겨 있으면 아직 때가 아니니 준비를 더 하세요.',
      advice: '오늘은 미뤄둔 지원이나 문의를 하나 보내 보세요.',
      lucky: ['숫자 9', '금색', '오후'] },
    { id: 'money', keyword: '돈', hanja: '錢', tone: 'gold', badges: ['길몽', '재물운'], tags: ['돈', '지폐', '동전', '재물'],
      summary: '돈을 줍거나 받는 꿈은 재물운이 들어오는 대표적인 길몽이에요.',
      lead: '꿈속의 돈은 실제 재물과 자신감, 가치를 인정받는 일을 상징해요. 줍는 꿈은 들어오는 운, 주는 꿈은 관계에 쓰는 돈이에요.',
      scene: '길에서 돈을 줍는 꿈은 뜻밖의 이득이 생긴다는 뜻이에요. 돈을 잃어버리는 꿈은 씀씀이를 점검하라는 신호예요.',
      advice: '오늘은 가계부를 한 번 열어 보세요. 새는 곳 하나만 막아도 달라집니다.',
      lucky: ['숫자 8', '금색', '오전'] },
    { id: 'ring', keyword: '반지', hanja: '環', tone: 'gold', badges: ['길몽'], tags: ['반지', '선물', '약속', '결혼'],
      summary: '반지를 받거나 끼는 꿈은 약속과 인연이 맺어지는 길몽이에요.',
      lead: '반지는 약속과 결합, 소중한 관계를 상징해요. 손가락에 맞게 끼워지면 관계가 안정된다는 뜻이에요.',
      scene: '반지를 선물받는 꿈은 애정이나 인정을 받는다는 뜻이에요. 반지를 잃어버리면 약속을 다시 확인하세요.',
      advice: '오늘은 소중한 사람과 약속 하나를 정해 보세요.',
      lucky: ['숫자 2', '로즈골드', '저녁'] },
    { id: 'wedding', keyword: '결혼', hanja: '婚', tone: 'gold', badges: ['길몽'], tags: ['결혼', '웨딩', '신부', '인연'],
      summary: '결혼식 장면을 보는 꿈은 인연과 관계의 새 국면을 뜻해요.',
      lead: '결혼 꿈은 결합과 책임, 새로운 시작을 상징해요. 상대가 누구였는지보다 그 자리의 기분이 중요해요.',
      scene: '내 결혼식이 즐거웠다면 관계가 깊어지는 신호예요. 결혼식이 어수선했다면 주변의 기대에 지쳐 있다는 뜻일 수 있어요.',
      advice: '오늘은 관계에서 원하는 걸 솔직하게 한 번 말해 보세요.',
      lucky: ['숫자 4', '흰색·금색', '낮'] },
    { id: 'baby', keyword: '아기', hanja: '兒', tone: 'gold', badges: ['길몽'], tags: ['아기', '임신', '출산', '새 시작'],
      summary: '아기를 안거나 웃는 아기를 보는 꿈은 새 시작과 기쁨을 뜻해요.',
      lead: '아기는 새로운 일과 순수한 시작, 돌봄받고 싶은 마음을 상징해요. 실제 임신과 무관하게 새 프로젝트의 탄생으로도 읽어요.',
      scene: '건강한 아기를 안는 꿈은 좋은 일이 자라난다는 뜻이에요. 우는 아기를 달래는 꿈은 아직 손이 필요한 일이 있다는 신호예요.',
      advice: '오늘은 새로 시작한 일에 물과 시간을 주세요. 급히 키우면 지칩니다.',
      lucky: ['숫자 1', '연분홍', '아침'] },
    { id: 'death', keyword: '죽음', hanja: '死', tone: 'seal', badges: ['흉몽'], tags: ['죽음', '장례', '끝', '재생'],
      summary: '죽음이나 장면을 보는 꿈은 끝과 재생, 큰 전환을 뜻해요.',
      lead: '꿈속의 죽음은 실제 죽음이 아니라 한 국면의 끝과 새 시작을 상징해요. 오래된 습관이나 관계가 정리되는 과정이에요.',
      scene: '누군가의 장례에 가는 꿈은 그 사람과의 관계가 정리되거나 오히려 깊어진다는 뜻이에요. 내가 죽는 꿈은 지금의 내가 달라지고 있다는 신호예요.',
      advice: '오늘은 놓아줄 것을 하나 정해 보세요. 그 자리에 새것이 들어옵니다.',
      lucky: ['숫자 4', '검정·흰색', '해 질 무렵'] },
    { id: 'blood', keyword: '피', hanja: '血', tone: 'seal', badges: ['흉몽'], tags: ['피', '상처', '다치다', '에너지'],
      summary: '피가 나는 꿈은 체력과 감정의 소모를 알려주는 신호예요.',
      lead: '피는 생명력과 감정의 에너지를 상징해요. 꿈에서 피를 흘리면 지금 에너지가 새고 있다는 뜻으로 읽어요.',
      scene: '다쳐서 피가 나는 꿈은 무리하고 있다는 신호예요. 다른 사람의 피를 보는 꿈은 그 사람의 사정을 걱정하고 있다는 뜻이에요.',
      advice: '오늘은 일정 하나를 비워 두세요. 쉬는 것도 실력입니다.',
      lucky: ['숫자 2', '붉은색', '일찍 잠자리'] },
    { id: 'chase', keyword: '쫓기는 꿈', hanja: '追', tone: 'seal', badges: ['흉몽'], tags: ['쫓기다', '도망', '숨다', '압박'],
      summary: '누군가에게 쫓기는 꿈은 피하고 싶은 일이 있다는 신호예요.',
      lead: '쫓기는 꿈은 현실의 압박과 회피하고 싶은 마음이 클 때 나타나요. 도망치는 대상보다 왜 도망치는지가 중요해요.',
      scene: '숨거나 도망치다 멈추는 꿈은 그 문제를 곧 마주하게 된다는 뜻이에요. 쫓던 사람이 사라지면 부담이 줄어드는 신호예요.',
      advice: '오늘 미루고 있는 일 하나에 10분만 써 보세요. 쫓기던 느낌이 줄어요.',
      lucky: ['숫자 6', '남색', '짧은 산책'] },
    { id: 'fly', keyword: '날다', hanja: '飛', tone: 'jade', badges: ['길몽'], tags: ['날다', '하늘', '자유', '도약'],
      summary: '하늘을 나는 꿈은 자유와 도약, 자신감이 커지는 길몽이에요.',
      lead: '나는 꿈은 현실의 제약에서 벗어나고 싶은 마음과 성취 욕구를 상징해요. 높이 날수록 자신감이 큽니다.',
      scene: '하늘을 자유롭게 나는 꿈은 일이 술술 풀린다는 뜻이에요. 날다가 떨어질 뻔하면 무리한 계획을 점검하세요.',
      advice: '오늘은 평소보다 한 단계 큰 제안을 해 보세요. 잘 먹힙니다.',
      lucky: ['숫자 5', '하늘색', '맑은 날'] },
    { id: 'shoes', keyword: '신발', hanja: '履', tone: 'jade', badges: ['길몽'], tags: ['신발', '운동화', '구두', '길'],
      summary: '새 신발을 신는 꿈은 새 길을 걷게 된다는 길몽이에요.',
      lead: '신발은 걸어가는 길과 나를 지탱하는 기반을 상징해요. 발에 맞는 신발은 지금 길이 맞는다는 뜻이에요.',
      scene: '새 신발을 신고 걷는 꿈은 새로운 일이나 이동을 뜻해요. 신발을 잃어버리면 기반을 다시 점검하라는 신호예요.',
      advice: '오늘은 오래 미룬 이동이나 방문을 실행해 보세요.',
      lucky: ['숫자 3', '갈색', '오전'] },
    { id: 'umbrella', keyword: '우산', hanja: '傘', tone: 'jade', badges: ['길몽'], tags: ['우산', '비', '보호', '준비'],
      summary: '우산을 챙기는 꿈은 위기를 미리 막는 준비성을 뜻해요.',
      lead: '우산은 보호와 준비, 나를 지키는 수단을 상징해요. 미리 챙겼다면 지금 준비가 잘 되고 있다는 뜻이에요.',
      scene: '비를 막아 주는 우산을 받는 꿈은 귀인의 도움을 뜻해요. 우산이 없는 비를 맞으면 감정 소모를 조심하세요.',
      advice: '오늘은 작은 대비 하나를 해 두세요. 그게 하루를 지켜 줍니다.',
      lucky: ['숫자 7', '파란색', '비 오는 날'] },
    { id: 'food', keyword: '음식', hanja: '食', tone: 'gold', badges: ['길몽', '재물운'], tags: ['음식', '밥', '식탁', '풍요'],
      summary: '맛있는 음식을 먹는 꿈은 풍요와 건강, 좋은 인연을 뜻해요.',
      lead: '음식은 재물과 건강, 나눔을 상징해요. 맛있게 먹는 꿈은 지금 삶이 채워지고 있다는 뜻이에요.',
      scene: '여러 사람과 식탁에 앉는 꿈은 좋은 인연과 협력이 생긴다는 뜻이에요. 음식이 상해 있으면 건강과 일정을 점검하세요.',
      advice: '오늘은 누군가와 밥을 같이 먹어 보세요. 운이 사람을 통해 들어옵니다.',
      lucky: ['숫자 8', '따뜻한 색', '점심'] },
    { id: 'celebrity', keyword: '연예인', hanja: '星', tone: 'gold', badges: ['길몽'], tags: ['연예인', '아이돌', '유명인', '인정'],
      summary: '연예인을 만나는 꿈은 인정받고 싶은 마음과 좋은 소식을 뜻해요.',
      lead: '연예인 꿈은 인정 욕구와 사회적 성취, 반가운 소식을 상징해요. 함께 웃었다면 기분 좋은 일이 가까워요.',
      scene: '연예인과 사진을 찍거나 대화하는 꿈은 사람들 앞에서 인정받는 일이 생긴다는 뜻이에요. 멀리서만 보면 아직 준비가 필요하다는 신호예요.',
      advice: '오늘은 내가 잘하는 걸 한 번 보여 주세요. 인정은 그때 따라옵니다.',
      lucky: ['숫자 9', '보랏빛', '저녁'] }
  ];

  var DREAM_FILTERS = ['전체', '길몽', '흉몽', '재물운'];
  var DREAM_POPULAR = ['돼지', '이빨', '뱀', '물', '시험', '돈', '불', '하늘'];
  var dreamState = { q: '', filter: '전체' };

  function badgeCls(b) { return b === '길몽' ? 'good' : (b === '흉몽' ? 'bad' : 'money'); }
  function dreamMatch(d, q) {
    if (!q) return true;
    var hay = [d.keyword, d.summary, d.lead, d.scene, d.advice].concat(d.tags, d.badges).join(' ').toLowerCase();
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return words.some(function (w) { return hay.indexOf(w) > -1; });
  }
  function dreamList() {
    return DREAMS.filter(function (d) {
      return (dreamState.filter === '전체' || d.badges.indexOf(dreamState.filter) > -1) && dreamMatch(d, dreamState.q);
    });
  }
  function dreamGridHTML() {
    var list = dreamList();
    if (!list.length) {
      return '<div class="dream-empty"><b>아직 사전에 없는 꿈이에요</b>' +
        '"' + esc(dreamState.q) + '"에 맞는 꿈을 찾지 못했어요.<br>다른 키워드로 찾아보거나 인기 꿈부터 둘러보세요.' +
        '<br><button type="button" data-dream-reset>인기 꿈 보기</button></div>';
    }
    return list.map(function (d) {
      return '<button type="button" class="dream-card" data-dream-id="' + esc(d.id) + '">' +
        '<span class="dream-card-top">' +
          '<span class="dream-glyph ' + esc(d.tone) + '" aria-hidden="true">' + esc(d.hanja) + '</span>' +
          '<span class="dream-badges">' + d.badges.map(function (b) {
            return '<span class="dream-badge ' + badgeCls(b) + '">' + esc(b) + '</span>';
          }).join('') + '</span>' +
        '</span>' +
        '<h3>' + esc(d.keyword) + ' 꿈</h3>' +
        '<p>' + esc(d.summary) + '</p>' +
      '</button>';
    }).join('');
  }
  function updateDreamUI() {
    var grid = $('#dreamGrid');
    if (grid) grid.innerHTML = dreamGridHTML();
    var cnt = $('#dreamCount');
    if (cnt) cnt.textContent = String(dreamList().length);
    var form = $('#dreamSearch');
    if (form) form.classList.toggle('has-value', !!dreamState.q);
    $$('#dreamFilters [data-dream-filter]').forEach(function (b) {
      var on = b.getAttribute('data-dream-filter') === dreamState.filter;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function openDreamDetail(id) {
    var d = null;
    for (var i = 0; i < DREAMS.length; i++) if (DREAMS[i].id === id) d = DREAMS[i];
    if (!d) return;
    var host = $('#dreamDetail');
    var list = $('#dreamList');
    if (!host) return;
    host.innerHTML = '<div class="dream-detail">' +
      '<button type="button" class="back" data-dream-back>‹ 꿈 목록으로</button>' +
      '<article class="dream-detail-card">' +
        '<div class="dream-detail-top">' +
          '<span class="dream-glyph ' + esc(d.tone) + '" aria-hidden="true">' + esc(d.hanja) + '</span>' +
          '<div><div class="dream-badges">' + d.badges.map(function (b) {
            return '<span class="dream-badge ' + badgeCls(b) + '">' + esc(b) + '</span>';
          }).join('') + '</div><h3>' + esc(d.keyword) + ' 꿈</h3></div>' +
        '</div>' +
        '<p class="dream-detail-lead">' + esc(d.summary) + ' ' + esc(d.lead) + '</p>' +
        '<div class="dream-sec"><h4>꿈속 장면 읽기</h4><p>' + esc(d.scene) + '</p></div>' +
        '<div class="dream-sec"><h4>오늘의 한마디</h4><p>' + esc(d.advice) + '</p></div>' +
        '<div class="dream-lucky">' + d.lucky.map(function (x, i) {
          var cap = ['행운 숫자', '행운 색', '좋은 타이밍'][i] || '포인트';
          return '<div><small>' + cap + '</small><b>' + esc(x) + '</b></div>';
        }).join('') + '</div>' +
        '<div class="dream-related">' + d.tags.slice(0, 4).map(function (t) {
          return '<button type="button" data-dream-related="' + esc(t) + '">' + esc(t) + '</button>';
        }).join('') + '</div>' +
      '</article>' +
    '</div>';
    host.hidden = false;
    if (list) list.hidden = true;
    var back = $('[data-dream-back]', host);
    if (back) back.addEventListener('click', closeDreamDetail);
    $$('[data-dream-related]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        dreamState.q = b.getAttribute('data-dream-related');
        dreamState.filter = '전체';
        var inp = $('#dreamInput');
        if (inp) inp.value = dreamState.q;
        closeDreamDetail();
        updateDreamUI();
      });
    });
  }
  function closeDreamDetail() {
    var host = $('#dreamDetail');
    var list = $('#dreamList');
    if (host) { host.hidden = true; host.innerHTML = ''; }
    if (list) list.hidden = false;
  }

  function bindDream() {
    var form = $('#dreamSearch');
    var input = $('#dreamInput');
    var clear = $('#dreamClear');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        dreamState.q = input.value;
        closeDreamDetail();
        updateDreamUI();
        input.blur();
      });
      input.addEventListener('input', function () {
        dreamState.q = input.value;
        updateDreamUI();
      });
      clear.addEventListener('click', function () {
        input.value = '';
        dreamState.q = '';
        updateDreamUI();
        input.focus();
      });
      var grid = $('#dreamGrid');
      grid.addEventListener('click', function (e) {
        var reset = e.target.closest('[data-dream-reset]');
        if (reset) {
          dreamState.q = ''; dreamState.filter = '전체';
          if (input) input.value = '';
          updateDreamUI();
          return;
        }
        var card = e.target.closest('[data-dream-id]');
        if (card) openDreamDetail(card.getAttribute('data-dream-id'));
      });
      $$('#dreamFilters [data-dream-filter]').forEach(function (b) {
        b.addEventListener('click', function () {
          dreamState.filter = b.getAttribute('data-dream-filter');
          updateDreamUI();
        });
      });
      $$('#dreamTags [data-dream-tag]').forEach(function (b) {
        b.addEventListener('click', function () {
          dreamState.q = b.getAttribute('data-dream-tag');
          if (input) input.value = dreamState.q;
          dreamState.filter = '전체';
          closeDreamDetail();
          updateDreamUI();
        });
      });
    }
    updateDreamUI();
  }

  /* ===================================================== 이달의 길일 (일진) */
  /* 建除十二神 — 월건(月建)과 같은 지지의 날이 建(건), 다음 날부터 除·滿·平… 순행 */
  var GODS = [
    { hanja: '建', ko: '건', title: '새로 세우는 날', desc: '무언가를 처음 세우기 좋은 날이에요. 다만 한꺼번에 벌이면 벅차니 하나씩 시작하세요.', best: '오전 9시~11시', avoid: '여러 일 동시에 벌이기' },
    { hanja: '除', ko: '제', title: '털어내고 정리하는 날', desc: '묵은 것을 쓸어내는 데 힘이 붙는 날이에요. 이사·청소·정리처럼 비우는 일이 잘 풀립니다.', best: '오전 7시~9시', avoid: '새 계약을 서두르기' },
    { hanja: '滿', ko: '만', title: '가득 차오르는 날', desc: '재물과 기쁨이 채워지는 날로 봅니다. 다만 넘치면 화가 되니 욕심은 한 걸음만 앞세우세요.', best: '오후 1시~3시', avoid: '과한 욕심·과음' },
    { hanja: '平', ko: '평', title: '고르게 흐르는 날', desc: '큰 굴곡 없이 평평한 하루예요. 무난하게 정리하고 다듬기 좋습니다.', best: '오전 10시~12시', avoid: '무리한 확장' },
    { hanja: '定', ko: '정', title: '자리를 정하는 날', desc: '정하고 약속하기 좋은 날이에요. 계약·이사·혼담처럼 자리를 잡는 일에 길합니다.', best: '오후 1시~3시', avoid: '말 바꾸기' },
    { hanja: '執', ko: '집', title: '붙잡는 날', desc: '잡은 것을 확실히 쥐는 날이에요. 협상·서류·마감에 힘이 붙습니다.', best: '오전 11시~오후 1시', avoid: '결정 미루기' },
    { hanja: '破', ko: '파', title: '깨지는 날', desc: '큰일을 새로 벌이기엔 어려운 날로 봅니다. 이미 벌인 일의 점검과 보수에 쓰세요.', best: '집안 정리', avoid: '계약·고백·큰 지출' },
    { hanja: '危', ko: '위', title: '조심하는 날', desc: '기운이 예민하게 흔들리기 쉬운 날이에요. 중요한 결정은 하루 미루면 한결 편안합니다.', best: '휴식·가벼운 산책', avoid: '무리한 일정·감정적 연락' },
    { hanja: '成', ko: '성', title: '이루는 날', desc: '준비한 일이 결실을 맺기 좋은 날이에요. 개업·계약·이사 모두 무난합니다.', best: '오전 9시~11시', avoid: '마무리 미루기' },
    { hanja: '收', ko: '수', title: '거두는 날', desc: '수금·정산·회수에 좋은 날이에요. 들어올 돈을 챙기고 창고를 정리하세요.', best: '오후 2시~4시', avoid: '새로 크게 투자하기' },
    { hanja: '開', ko: '개', title: '문을 여는 날', desc: '문을 열고 사람을 맞는 날이에요. 개업·이사·고백처럼 첫걸음을 떼기 좋습니다.', best: '오전 7시~9시', avoid: '혼자만 결정하기' },
    { hanja: '閉', ko: '폐', title: '닫는 날', desc: '새 일을 열기보다 안으로 모으는 날이에요. 정리·저축·휴식에 쓰면 좋습니다.', best: '집에서 정리', avoid: '개업·큰 계약' }
  ];
  var CAL_TYPES = {
    move: { label: '이사', cls: 'move', color: '#15805f', gods: [1, 4, 8, 10] },
    contract: { label: '계약', cls: 'contract', color: '#2b6dae', gods: [4, 5, 8, 10] },
    love: { label: '고백', cls: 'love', color: '#e8836a', gods: [2, 4, 8] },
    open: { label: '개업', cls: 'open', color: '#c4a054', gods: [2, 8, 10] }
  };
  var CAL_KEYS = ['move', 'contract', 'love', 'open'];
  var CAUTION_GODS = [6, 7, 11];
  var calState = { y: 0, m: 0, selected: '', filter: '전체' };

  function dayInfo(y, m, d) {
    var p = E.pillarsAt(y, m, d, 12, 0);
    var god = ((p.day.branch - p.month.branch) % 12 + 12) % 12;
    var types = CAL_KEYS.filter(function (k) { return CAL_TYPES[k].gods.indexOf(god) > -1; });
    return {
      y: y, m: m, d: d,
      god: god,
      caution: CAUTION_GODS.indexOf(god) > -1,
      types: types,
      dayHanja: p.day.hanja,
      dayKo: p.day.ko,
      monthHanja: p.month.hanja
    };
  }
  function monthInfo(y, m) {
    var days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    var out = [];
    for (var d = 1; d <= days; d++) out.push(dayInfo(y, m, d));
    return out;
  }

  function calTodayStr() { var n = kstNow(); return iso(n.y, n.m, n.d); }

  function renderCalGrid() {
    var grid = $('#calGrid');
    if (!grid) return;
    var label = $('#calMonth');
    if (label) label.textContent = calState.y + '년 ' + calState.m + '월';
    var first = new Date(Date.UTC(calState.y, calState.m - 1, 1)).getUTCDay();
    var days = new Date(Date.UTC(calState.y, calState.m, 0)).getUTCDate();
    var today = calTodayStr();
    var html = '';
    for (var i = 0; i < first; i++) html += '<span class="cal-blank" aria-hidden="true"></span>';
    var target = null;
    if (calState.filter !== '전체') {
      CAL_KEYS.forEach(function (k) { if (CAL_TYPES[k].label === calState.filter) target = k; });
    }
    for (var d = 1; d <= days; d++) {
      var info = dayInfo(calState.y, calState.m, d);
      var evs = info.types;
      if (target) evs = evs.filter(function (k) { return k === target; });
      var ds = iso(calState.y, calState.m, d);
      var cls = ['cal-day'];
      var dow = new Date(Date.UTC(calState.y, calState.m - 1, d)).getUTCDay();
      if (dow === 0) cls.push('is-sun');
      if (dow === 6) cls.push('is-sat');
      if (info.caution) cls.push('is-caution');
      if (info.types.length && !info.caution) cls.push('is-lucky');
      if (ds === today) cls.push('is-today');
      if (ds === calState.selected) cls.push('is-selected');
      var aria = calState.m + '월 ' + d + '일 ' + WEEK[dow] + '요일 · ' + info.dayHanja + '일 · ' + GODS[info.god].ko +
        (info.caution ? ' · 조심하는 날' : '') + (info.types.length ? ' · ' + info.types.map(function (k) { return CAL_TYPES[k].label; }).join('·') + ' 길일' : '');
      html += '<button type="button" class="' + cls.join(' ') + '" data-cal-date="' + ds + '" aria-label="' + esc(aria) + '" aria-pressed="' + (ds === calState.selected) + '">' +
        '<span class="cal-num">' + d + '</span>' +
        '<span class="cal-dots">' + evs.map(function (k) { return '<i class="cal-dot ' + CAL_TYPES[k].cls + '"></i>'; }).join('') + '</span>' +
      '</button>';
    }
    grid.innerHTML = html;
  }

  function renderCalDetail() {
    var host = $('#calDetailHost');
    if (!host) return;
    if (!calState.selected) { host.innerHTML = ''; return; }
    var parts = calState.selected.split('-').map(Number);
    var y = parts[0], m = parts[1], d = parts[2];
    var info = dayInfo(y, m, d);
    var god = GODS[info.god];
    var lunar = null;
    try { lunar = E.solarToLunar(y, m, d); } catch (e) { lunar = null; }
    var isLucky = info.types.length > 0 && !info.caution;
    var cls = info.caution ? 'is-caution' : (isLucky ? 'is-lucky' : 'is-plain');
    var status = info.caution ? '조심' : (isLucky ? '길일' : '무난');
    var title = info.caution ? '큰 결정은 하루 쉬어가는 게 좋아요' : (isLucky ? god.title : '무난하게 흐르는 날이에요');
    var desc = info.caution
      ? god.desc + ' 중요한 계약이나 감정적인 연락은 다음 날로 미루면 한결 편안해요.'
      : (isLucky ? god.desc : '특별한 격식이 필요 없는 하루예요. 미뤄둔 정리나 가벼운 약속, 작은 계획 세우기에 좋습니다.');
    var best = god.best, avoid = god.avoid;
    if (isLucky && info.types.length) {
      var firstType = info.types[0];
      if (firstType === 'move') best = '오전 9시~11시';
      else if (firstType === 'contract') best = '오후 1시~3시';
      else if (firstType === 'love') best = '저녁 7시~9시';
      else best = '오전 7시~9시';
    }
    var dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    host.innerHTML = '<div class="cal-detail ' + cls + '">' +
      '<div class="cal-detail-head">' +
        '<span class="cal-detail-date">' + m + '월 ' + d + '일 ' + WEEK[dow] + '요일</span>' +
        '<span class="cal-status">' + status + '</span>' +
      '</div>' +
      '<h3>' + esc(title) + '</h3>' +
      '<div class="cal-event-tags">' +
        (info.types.length ? info.types.map(function (k) {
          return '<span class="cal-event-tag"><i style="background:' + CAL_TYPES[k].color + '"></i>' + CAL_TYPES[k].label + ' 길일</span>';
        }).join('') : '<span class="cal-event-tag">특별 길일 없음</span>') +
        (info.caution ? '<span class="cal-event-tag" style="background:var(--seal-soft);color:var(--seal)">조심하는 날</span>' : '') +
      '</div>' +
      '<p>' + esc(desc) + '</p>' +
      '<div class="cal-detail-foot">' +
        '<div><small>좋은 시간</small><b>' + esc(best) + '</b></div>' +
        '<div><small>피하면 좋은 것</small><b>' + esc(avoid) + '</b></div>' +
      '</div>' +
      '<p class="cal-ganji">' + esc(info.dayHanja + '일 · ' + info.dayKo + ' · ' + god.hanja + '일(' + god.ko + ') · ' + info.monthHanja + '월') +
        (lunar ? ' · 음력 ' + lunar.m + '월 ' + lunar.d + '일' + (lunar.leap ? '(윤달)' : '') : '') + '</p>' +
    '</div>';
  }

  function refreshCalendar() {
    renderCalGrid();
    renderCalDetail();
  }
  function moveMonth(delta) {
    var m = calState.m + delta, y = calState.y;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    calState.y = y; calState.m = m;
    var today = calTodayStr();
    if (today.indexOf(y + '-' + pad2(m)) === 0) {
      calState.selected = today;
    } else {
      var firstLucky = null;
      for (var d = 1; d <= new Date(Date.UTC(y, m, 0)).getUTCDate(); d++) {
        var info = dayInfo(y, m, d);
        if (info.types.length && !info.caution) { firstLucky = d; break; }
      }
      calState.selected = iso(y, m, firstLucky || 1);
    }
    refreshCalendar();
  }
  function selectDate(ds, scroll) {
    calState.selected = ds;
    var parts = ds.split('-').map(Number);
    if (parts[0] !== calState.y || parts[1] !== calState.m) {
      calState.y = parts[0]; calState.m = parts[1];
    }
    refreshCalendar();
    if (scroll) {
      var host = $('#calDetailHost');
      if (host) host.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
  function bindCalendar() {
    var grid = $('#calGrid');
    if (grid && !grid.dataset.bound) {
      grid.dataset.bound = '1';
      grid.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cal-date]');
        if (b) selectDate(b.getAttribute('data-cal-date'), true);
      });
      var prev = $('#calPrev'), next = $('#calNext'), todayBtn = $('#calToday');
      if (prev) prev.addEventListener('click', function () { moveMonth(-1); });
      if (next) next.addEventListener('click', function () { moveMonth(1); });
      if (todayBtn) todayBtn.addEventListener('click', function () {
        var now = kstNow();
        calState.y = now.y; calState.m = now.m; calState.filter = '전체';
        $$('#calFilters [data-cal-filter]').forEach(function (b) {
          var on = b.getAttribute('data-cal-filter') === '전체';
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
        selectDate(calTodayStr(), false);
      });
      $$('#calFilters [data-cal-filter]').forEach(function (b) {
        b.addEventListener('click', function () {
          calState.filter = b.getAttribute('data-cal-filter');
          $$('#calFilters [data-cal-filter]').forEach(function (x) {
            var on = x === b;
            x.classList.toggle('is-on', on);
            x.setAttribute('aria-pressed', String(on));
          });
          if (calState.filter !== '전체') {
            var tgt = null;
            CAL_KEYS.forEach(function (k) { if (CAL_TYPES[k].label === calState.filter) tgt = k; });
            for (var d = 1; d <= new Date(Date.UTC(calState.y, calState.m, 0)).getUTCDate(); d++) {
              var info = dayInfo(calState.y, calState.m, d);
              if (info.types.indexOf(tgt) > -1) { calState.selected = iso(calState.y, calState.m, d); break; }
            }
          }
          refreshCalendar();
        });
      });
    }
    if (!calState.y) {
      var now2 = kstNow();
      calState.y = now2.y; calState.m = now2.m; calState.selected = calTodayStr();
    }
    refreshCalendar();
  }

  /* --------------------------------------------------- 미니 길일 3일 */
  function renderMiniCalendar() {
    var box = $('#miniCalDates');
    var label = $('#miniCalMonth');
    if (!box) return;
    var now = kstNow();
    if (label) label.textContent = now.m + '월';
    var days = new Date(Date.UTC(now.y, now.m, 0)).getUTCDate();
    var picks = [];
    var today = now.d;
    for (var d = today; d <= days && picks.length < 3; d++) {
      var info = dayInfo(now.y, now.m, d);
      if (info.types.length && !info.caution) picks.push(info);
    }
    var nextM = now.m === 12 ? 1 : now.m + 1;
    var nextY = now.m === 12 ? now.y + 1 : now.y;
    if (picks.length < 3) {
      var ndays = new Date(Date.UTC(nextY, nextM, 0)).getUTCDate();
      for (var d2 = 1; d2 <= ndays && picks.length < 3; d2++) {
        var info2 = dayInfo(nextY, nextM, d2);
        info2.next = true;
        if (info2.types.length && !info2.caution) picks.push(info2);
      }
    }
    if (!picks.length) {
      box.innerHTML = '<span class="none">이번 달은 조심할 날이 많아요. 달력을 펼쳐 확인해 보세요.</span>';
      return;
    }
    box.innerHTML = picks.map(function (p) {
      var lab = CAL_TYPES[p.types[0]].label;
      return '<button type="button" data-cal-jump="' + iso(p.y, p.m, p.d) + '">' +
        (p.next ? (p.m + '월 ') : '') + p.d + '<em>' + lab + '</em></button>';
    }).join('');
    $$('[data-cal-jump]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var ds = b.getAttribute('data-cal-jump');
        if (window.Cheongwoldang) window.Cheongwoldang.switchTab('calendar');
        bindCalendar();
        selectDate(ds, false);
      });
    });
  }

  /* ------------------------------------------------------------ MBTI × 사주 */
  var MBTI_TYPES = ['ISTJ', 'ISFJ', 'INFJ', 'INTJ', 'ISTP', 'ISFP', 'INFP', 'INTP',
    'ESTP', 'ESFP', 'ENFP', 'ENTP', 'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'];
  var STEMS = [
    { v: '갑목', e: '목', hanja: '甲' }, { v: '을목', e: '목', hanja: '乙' },
    { v: '병화', e: '화', hanja: '丙' }, { v: '정화', e: '화', hanja: '丁' },
    { v: '무토', e: '토', hanja: '戊' }, { v: '기토', e: '토', hanja: '己' },
    { v: '경금', e: '금', hanja: '庚' }, { v: '신금', e: '금', hanja: '辛' },
    { v: '임수', e: '수', hanja: '壬' }, { v: '계수', e: '수', hanja: '癸' }
  ];
  var GEN = { 목: '화', 화: '토', 토: '금', 금: '수', 수: '목' };
  var OVERCOME = { 목: '토', 토: '수', 수: '화', 화: '금', 금: '목' };
  var PUNCHLINES = [
    '먼저 연락하는 쪽이 늘 정해져 있다면, 이 관계는 한쪽만 애쓰는 중일 수 있어요.',
    '서로 좋아하면서도 표현 방식이 달라 "왜 먼저 안 와?"만 쌓이기 쉬운 조합이에요.',
    '말은 짧게, 마음은 길게. 한 번 더 안부를 물으면 관계의 온도가 확 올라가요.',
    '같은 고민을 다르게 푸는 재미가 있지만, 결정 앞에서는 한 명이 결단을 내려야 해요.',
    '둘 다 참는 타입이라 불만은 조용히 쌓여요. 서운한 건 미리 세 문장으로 말해 두세요.',
    '직진과 신중함이 만나면 밀당은 줄고 신뢰는 확실히 쌓여요.',
    '취향은 잘 맞는데 생활 리듬이 달라서 알람 시간부터 맞춰 봐야 하는 조합이에요.',
    '서로에게 과잉 해석을 하기 쉬워요. 추측 대신 질문 하나면 충분해요.',
    '편해서 좋은데 너무 익숙해지면 설렘이 줄 수 있어요. 가끔 새로운 데이트를 넣어 보세요.',
    '한쪽은 해결을 원하고 한쪽은 공감을 원해요. 결론 내기 전에 "힘들었겠다" 한마디 먼저 꺼내세요.'
  ];
  var mbtiState = { me: 'ENFP', you: 'INFJ', meStem: '임수', youStem: '갑목', touched: false };

  function stemOf(v) {
    for (var i = 0; i < STEMS.length; i++) if (STEMS[i].v === v) return STEMS[i];
    return STEMS[0];
  }
  function relation(a, b) {
    if (a === b) return { delta: 9, text: '같은 ' + a + ' 기운이라 말하지 않아도 결이 통하는 편이에요.' };
    if (GEN[a] === b) return { delta: 14, text: a + '가 ' + b + '를 키우는 흐름이라 상대가 당신을 한 뼘 더 성장시켜 줘요.' };
    if (GEN[b] === a) return { delta: 13, text: b + '가 ' + a + '를 밀어주는 흐름이라 함께 있을수록 에너지가 차올라요.' };
    if (OVERCOME[a] === b) return { delta: -5, text: a + '와 ' + b + '는 서로의 기준이 달라 대화를 조율할 틈이 필요해요.' };
    if (OVERCOME[b] === a) return { delta: -4, text: b + '가 ' + a + '를 누르는 흐름이라 서로의 속도를 존중하는 게 관건이에요.' };
    return { delta: 5, text: '서로 다른 기운이 부딪히기보다 자극이 되는 조합이에요.' };
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function computeMbti(me, you, ms, ys) {
    var a = me.split(''), b = you.split('');
    var eSame = a[0] === b[0], nSame = a[1] === b[1], tSame = a[2] === b[2], jSame = a[3] === b[3];
    var se = stemOf(ms), ye = stemOf(ys);
    var rel = relation(se.e, ye.e);
    var raw = 42 + (eSame ? 8 : 6) + (nSame ? 14 : 8) + (tSame ? 11 : 8) + (jSame ? 8 : 5);
    var score = clamp(Math.round(raw + rel.delta), 58, 98);
    var half = Math.round(rel.delta * 0.6);
    var bars = {
      talk: clamp(46 + (nSame ? 20 : 12) + (eSame ? 12 : 4) + half, 40, 99),
      express: clamp(46 + (tSame ? 10 : 20) + (eSame ? 10 : 4), 40, 99),
      pace: clamp(46 + (jSame ? 22 : 10) + half, 40, 99),
      life: clamp(48 + Math.round(rel.delta * 1.2) + (tSame ? 8 : 4) + (jSame ? 6 : 2), 40, 99)
    };
    var src = me + you + ms + ys, h = 0;
    for (var i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) % 9973;
    var punch = PUNCHLINES[h % PUNCHLINES.length];
    var title = score >= 90 ? '천생연분급 케미' : score >= 82 ? '서로를 채우는 케미' : score >= 74 ? '노력이 빛나는 케미' : '다름을 배우는 케미';
    var tip;
    if (!tSame) tip = '한쪽은 해결책을 찾고 한쪽은 공감을 원해요. 조언하기 전에 "많이 속상했겠다" 한마디를 먼저 건네 보세요.';
    else if (!jSame) tip = '계획파와 즉흥파가 만나면 날짜와 예약만 먼저 정해 두세요. 나머지는 자유롭게 두면 오래가요.';
    else if (rel.delta < 0) tip = '서로 다른 기운이 부딪힐 수 있어요. 결정을 재촉하지 말고 하루 텀을 두고 이야기하면 편안해져요.';
    else tip = '비슷한 결이라 편하지만 너무 익숙해지기 쉬워요. 이번 주에 새로운 장소나 취미를 하나 같이 해 보세요.';
    return { score: score, bars: bars, punch: punch, title: title, tip: tip, se: se, ye: ye, rel: rel };
  }
  function optionsHTML(list, selected, fmt) {
    return list.map(function (x) {
      var v = typeof x === 'string' ? x : x.v;
      return '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(fmt ? fmt(x) : v) + '</option>';
    }).join('');
  }
  function renderMbtiResult() {
    var host = $('#mbtiResult');
    if (!host) return;
    var r = computeMbti(mbtiState.me, mbtiState.you, mbtiState.meStem, mbtiState.youStem);
    var dash = (r.score / 100 * 251.33).toFixed(1);
    host.innerHTML = '<div class="mbti-card">' +
      '<div class="mbti-res-top">' +
        '<div>' +
          '<span class="mbti-res-kicker">CHEMISTRY SCORE</span>' +
          '<div class="mbti-pair">' + esc(mbtiState.me) + ' <i>×</i> ' + esc(mbtiState.you) + '</div>' +
          '<div class="mbti-elem">일간 <b>' + esc(r.se.v) + '(' + esc(r.se.e) + ')</b> × <b>' + esc(r.ye.v) + '(' + esc(r.ye.e) + ')</b></div>' +
        '</div>' +
        '<div class="mbti-ring" aria-label="케미 점수 ' + r.score + '점">' +
          '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="40"></circle>' +
          '<circle class="val" cx="50" cy="50" r="40" stroke-dasharray="' + dash + ' 251.33"></circle></svg>' +
          '<span><b>' + r.score + '</b><small>점</small></span>' +
        '</div>' +
      '</div>' +
      '<div class="mbti-title">' + esc(r.title) + '</div>' +
      '<p class="mbti-punch"><b>한 줄 팩폭 ·</b> ' + esc(r.punch) + ' ' + esc(r.rel.text) + '</p>' +
      '<div class="mbti-bars">' +
        [['대화', r.bars.talk], ['표현', r.bars.express], ['속도', r.bars.pace], ['생활', r.bars.life]].map(function (p) {
          return '<div class="mbti-bar"><span>' + p[0] + '</span><i style="--v:' + p[1] + '%"></i><b>' + p[1] + '</b></div>';
        }).join('') +
      '</div>' +
      '<div class="mbti-tip"><b>점장 냥이의 한마디</b><span>' + esc(r.tip) + '</span></div>' +
    '</div>';
  }
  function initMbti() {
    var me = $('#mbtiMe'), you = $('#mbtiYou'), ms = $('#mbtiMeStem'), ys = $('#mbtiYouStem');
    if (!me || me.dataset.bound) { renderMbtiResult(); return; }
    var saved = store('cheongwoldang.mbti.v1');
    if (saved) {
      try {
        var o = JSON.parse(saved);
        if (o.me) mbtiState.me = o.me;
        if (o.you) mbtiState.you = o.you;
        if (o.meStem) mbtiState.meStem = o.meStem;
        if (o.youStem) mbtiState.youStem = o.youStem;
      } catch (e) {}
    }
    /* 내 사주를 이미 봤다면 일간을 그 값으로 채워 준다 */
    var ch = window.Cheongwoldang && window.Cheongwoldang.state && window.Cheongwoldang.state.chart;
    if (ch && ch.dayStem != null && !mbtiState.touched && !(saved && saved.meStem)) {
      var st = STEMS[ch.dayStem];
      if (st) mbtiState.meStem = st.v;
    }
    me.innerHTML = optionsHTML(MBTI_TYPES, mbtiState.me);
    you.innerHTML = optionsHTML(MBTI_TYPES, mbtiState.you);
    ms.innerHTML = optionsHTML(STEMS, mbtiState.meStem, function (s) { return s.hanja + ' ' + s.v + ' · ' + s.e; });
    ys.innerHTML = optionsHTML(STEMS, mbtiState.youStem, function (s) { return s.hanja + ' ' + s.v + ' · ' + s.e; });
    me.dataset.bound = '1';

    function sync() {
      mbtiState.touched = true;
      store('cheongwoldang.mbti.v1', JSON.stringify({
        me: mbtiState.me, you: mbtiState.you, meStem: mbtiState.meStem, youStem: mbtiState.youStem
      }));
      renderMbtiResult();
    }
    me.addEventListener('change', function () { mbtiState.me = me.value; sync(); });
    you.addEventListener('change', function () { mbtiState.you = you.value; sync(); });
    ms.addEventListener('change', function () { mbtiState.meStem = ms.value; sync(); });
    ys.addEventListener('change', function () { mbtiState.youStem = ys.value; sync(); });
    var swap = $('#mbtiSwap');
    if (swap) swap.addEventListener('click', function () {
      var a = mbtiState.me, b = mbtiState.you, c = mbtiState.meStem, d = mbtiState.youStem;
      mbtiState.me = b; mbtiState.you = a; mbtiState.meStem = d; mbtiState.youStem = c;
      me.value = mbtiState.me; you.value = mbtiState.you; ms.value = mbtiState.meStem; ys.value = mbtiState.youStem;
      sync();
    });
    renderMbtiResult();
  }

  /* ------------------------------------------------------------ 탭 활성화 */
  var rendered = {};
  function activate(name) {
    if (name === 'tarot') {
      if (!rendered.tarot) { tarotState.cards.length || drawSpread(tarotState.count); renderTarotPanel(); rendered.tarot = 1; }
      var reset = $('#taroReset');
      var modes = $('#taroModes');
      if (modes && !modes.dataset.bound) {
        modes.dataset.bound = '1';
        $$('[data-taro-mode]', modes).forEach(function (b) {
          b.addEventListener('click', function () {
            tarotState.count = Number(b.getAttribute('data-taro-mode'));
            tarotState.round += 1;
            renderTarotThemes();
            newRound();
          });
        });
        if (reset) reset.addEventListener('click', function () {
          tarotState.round += 1;
          newRound();
        });
      }
    } else if (name === 'dream') {
      bindDream();
    } else if (name === 'calendar') {
      bindCalendar();
    } else if (name === 'mbti') {
      initMbti();
    }
  }

  /* ---------------------------------------------------------------- 홈 카드 */
  function initHome() {
    renderMiniTarot();
    renderMiniCalendar();
    var chips = $('#miniDreamChips');
    if (chips) {
      chips.innerHTML = DREAM_POPULAR.slice(0, 4).map(function (t) {
        return '<button type="button" data-mini-dream="' + esc(t) + '">#' + esc(t) + '</button>';
      }).join('');
      $$('[data-mini-dream]', chips).forEach(function (b) {
        b.addEventListener('click', function () {
          dreamState.q = b.getAttribute('data-mini-dream');
          dreamState.filter = '전체';
          if (window.Cheongwoldang) window.Cheongwoldang.switchTab('dream');
          var inp = $('#dreamInput');
          if (inp) inp.value = dreamState.q;
          updateDreamUI();
        });
      });
    }
    var form = $('#miniDreamForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = $('#miniDreamQ').value.trim();
        if (!q) { if (window.Cheongwoldang) window.Cheongwoldang.switchTab('dream'); return; }
        dreamState.q = q;
        dreamState.filter = '전체';
        if (window.Cheongwoldang) window.Cheongwoldang.switchTab('dream');
        var inp = $('#dreamInput');
        if (inp) inp.value = q;
        updateDreamUI();
      });
    }
    var cnt = $('#miniDreamCount');
    if (cnt) cnt.textContent = DREAMS.length + '가지';
    var tags = $('#dreamTags');
    if (tags && !tags.dataset.bound) {
      tags.dataset.bound = '1';
      tags.innerHTML = '<span>인기</span>' + DREAM_POPULAR.map(function (t) {
        return '<button type="button" class="dream-pop" data-dream-tag="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('');
    }
    var filters = $('#dreamFilters');
    if (filters && !filters.dataset.bound) {
      filters.dataset.bound = '1';
      filters.innerHTML = DREAM_FILTERS.map(function (f) {
        return '<button type="button" class="cw-chip' + (f === '전체' ? ' is-on' : '') + '" data-dream-filter="' + esc(f) + '" aria-pressed="' + (f === '전체') + '">' + esc(f) + '</button>';
      }).join('');
    }
    var calFilters = $('#calFilters');
    if (calFilters && !calFilters.dataset.bound) {
      calFilters.dataset.bound = '1';
      calFilters.innerHTML = ['전체'].concat(CAL_KEYS.map(function (k) { return CAL_TYPES[k].label; })).map(function (f) {
        return '<button type="button" class="cw-chip' + (f === '전체' ? ' is-on' : '') + '" data-cal-filter="' + esc(f) + '" aria-pressed="' + (f === '전체') + '">' + esc(f) + '</button>';
      }).join('');
    }
  }

  function boot() {
    initHome();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.DawnFeatures = {
    activate: activate,
    todayCard: todayCard,
    dayInfo: dayInfo,
    GODS: GODS,
    TAROT: TAROT,
    DREAMS: DREAMS,
    bindCalendar: bindCalendar,
    selectDate: selectDate,
    setDreamQuery: function (q) { dreamState.q = q || ''; dreamState.filter = '전체'; }
  };
})(window);
