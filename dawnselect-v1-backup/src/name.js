/* ============================================================================
   새벽잡화점 이름풀이 (name.js)
   ----------------------------------------------------------------------------
   · 음령오행(音靈五行): 초성·받침의 소리를 오행으로 나눔 — 성명학에서 널리 쓰는 표
   · 모음 음양: 양성모음 / 음성모음 / 중성모음 (훈민정음 기준)
   · 한글 수리성명학: 자모 획수로 원격·형격·이격·정격을 구해 81수리로 봄
   · 사주 용신과의 조화: 이미 계산된 명식(chart)이 있으면 비교
   유파에 따라 표가 다를 수 있어 모든 결과에 참고용임을 밝힌다.
   ============================================================================ */
var NAMING = (function () {
  'use strict';

  /* --------------------------------------------------------- 자모 목록 */
  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
  var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  /* --------------------------------------------------------- 음령오행 */
  /* 木: ㄱㅋ / 火: ㄴㄷㄹㅌ / 土: ㅁㅂㅍ / 金: ㅅㅈㅊ / 水: ㅇㅎ */
  var CHO_ELEM = {
    'ㄱ': 0, 'ㄲ': 0, 'ㅋ': 0,
    'ㄴ': 1, 'ㄷ': 1, 'ㄸ': 1, 'ㄹ': 1, 'ㅌ': 1,
    'ㅁ': 2, 'ㅂ': 2, 'ㅃ': 2, 'ㅍ': 2,
    'ㅅ': 3, 'ㅆ': 3, 'ㅈ': 3, 'ㅉ': 3, 'ㅊ': 3,
    'ㅇ': 4, 'ㅎ': 4
  };
  /* 받침은 대표 소리 기준 (겹받침은 첫 자음) */
  var JONG_MAIN = {
    '': '', 'ㄱ': 'ㄱ', 'ㄲ': 'ㄱ', 'ㄳ': 'ㄱ', 'ㄴ': 'ㄴ', 'ㄵ': 'ㄴ', 'ㄶ': 'ㄴ', 'ㄷ': 'ㄷ',
    'ㄹ': 'ㄹ', 'ㄺ': 'ㄹ', 'ㄻ': 'ㄹ', 'ㄼ': 'ㄹ', 'ㄽ': 'ㄹ', 'ㄾ': 'ㄹ', 'ㄿ': 'ㄹ', 'ㅀ': 'ㄹ',
    'ㅁ': 'ㅁ', 'ㅂ': 'ㅂ', 'ㅄ': 'ㅂ', 'ㅅ': 'ㅅ', 'ㅆ': 'ㅅ', 'ㅇ': 'ㅇ', 'ㅈ': 'ㅈ', 'ㅊ': 'ㅊ',
    'ㅋ': 'ㅋ', 'ㅌ': 'ㅌ', 'ㅍ': 'ㅍ', 'ㅎ': 'ㅎ'
  };

  /* ---------------------------------------------------- 모음 음양 분류 */
  var JUNG_YY = {
    'ㅏ': 'yang', 'ㅑ': 'yang', 'ㅗ': 'yang', 'ㅛ': 'yang', 'ㅘ': 'yang', 'ㅙ': 'yang',
    'ㅓ': 'eum', 'ㅕ': 'eum', 'ㅜ': 'eum', 'ㅠ': 'eum', 'ㅝ': 'eum', 'ㅞ': 'eum',
    'ㅐ': 'jung', 'ㅒ': 'jung', 'ㅔ': 'jung', 'ㅖ': 'jung', 'ㅚ': 'jung', 'ㅟ': 'jung',
    'ㅡ': 'jung', 'ㅢ': 'jung', 'ㅣ': 'jung'
  };

  /* ------------------------------------------------------- 한글 획수 */
  var CHO_STROKE = {
    'ㄱ': 1, 'ㄲ': 2, 'ㄴ': 2, 'ㄷ': 3, 'ㄸ': 6, 'ㄹ': 5, 'ㅁ': 4, 'ㅂ': 4, 'ㅃ': 8, 'ㅅ': 2,
    'ㅆ': 4, 'ㅇ': 1, 'ㅈ': 3, 'ㅉ': 6, 'ㅊ': 4, 'ㅋ': 2, 'ㅌ': 4, 'ㅍ': 4, 'ㅎ': 3
  };
  var JUNG_STROKE = {
    'ㅏ': 2, 'ㅐ': 3, 'ㅑ': 3, 'ㅒ': 4, 'ㅓ': 2, 'ㅔ': 3, 'ㅕ': 3, 'ㅖ': 4, 'ㅗ': 2, 'ㅘ': 4,
    'ㅙ': 5, 'ㅚ': 3, 'ㅛ': 3, 'ㅜ': 2, 'ㅝ': 4, 'ㅞ': 5, 'ㅟ': 3, 'ㅠ': 3, 'ㅡ': 1, 'ㅢ': 2, 'ㅣ': 1
  };
  var JONG_STROKE = {
    '': 0, 'ㄱ': 1, 'ㄲ': 2, 'ㄳ': 3, 'ㄴ': 2, 'ㄵ': 5, 'ㄶ': 5, 'ㄷ': 3, 'ㄹ': 5, 'ㄺ': 6,
    'ㄻ': 9, 'ㄼ': 9, 'ㄽ': 7, 'ㄾ': 9, 'ㄿ': 9, 'ㅀ': 8, 'ㅁ': 4, 'ㅂ': 4, 'ㅄ': 6, 'ㅅ': 2,
    'ㅆ': 4, 'ㅇ': 1, 'ㅈ': 3, 'ㅊ': 4, 'ㅋ': 2, 'ㅌ': 4, 'ㅍ': 4, 'ㅎ': 3
  };

  /* ---------------------------------------------------- 81수리 길흉 */
  /* [이름, 길흉, 짧은 뜻] */
  var SU = {
    1: ['태초', '길', '모든 것의 시작. 새 일을 열기에 좋은 수'],
    2: ['분리', '흉', '나뉘고 흩어지기 쉬운 수'],
    3: ['명예', '길', '이름과 명예를 얻는 수'],
    4: ['부정', '흉', '뜻을 펴기 어려운 수'],
    5: ['성공', '길', '뜻을 이루고 재물이 따르는 수'],
    6: ['계승', '길', '이어받아 크게 발전하는 수'],
    7: ['독립', '길', '홀로 서는 힘이 강한 수'],
    8: ['발전', '길', '꾸준히 자라나는 수'],
    9: ['궁박', '흉', '막히고 곤궁해지기 쉬운 수'],
    10: ['공허', '흉', '채워도 채워지지 않는 수'],
    11: ['신성', '길', '새로 이루고 다시 일어서는 수'],
    12: ['박약', '흉', '의지가 약해 흔들리는 수'],
    13: ['지모', '길', '지혜와 재치가 뛰어난 수'],
    14: ['이산', '흉', '모이고 흩어지기가 빠른 수'],
    15: ['통솔', '길', '사람을 이끄는 힘이 있는 수'],
    16: ['덕망', '길', '덕으로 이름을 얻는 수'],
    17: ['건창', '길', '굳세게 나아가는 수'],
    18: ['발전', '길', '순조롭게 성장하는 수'],
    19: ['고난', '흉', '어려움이 겹치기 쉬운 수'],
    20: ['허망', '흉', '뜻이 헛되이 흩어지는 수'],
    21: ['두령', '길', '우두머리의 자리에 서는 수'],
    22: ['중절', '흉', '중간에 꺾이기 쉬운 수'],
    23: ['융창', '길', '크게 번창하는 수'],
    24: ['입신', '길', '자리를 세우고 재물을 모으는 수'],
    25: ['건실', '길', '알차고 튼튼한 수'],
    26: ['영웅', '흉', '뛰어나지만 파란이 많은 수'],
    27: ['대인', '흉', '큰 뜻이 중도에 꺾이기 쉬운 수'],
    28: ['파란', '흉', '풍파가 잦은 수'],
    29: ['성공', '길', '뜻을 이루고 이름을 얻는 수'],
    30: ['부몽', '흉', '뜬구름 같아 붙잡기 어려운 수'],
    31: ['융창', '길', '번창과 명예가 함께 오는 수'],
    32: ['순풍', '길', '순조롭게 나아가는 수'],
    33: ['승천', '길', '크게 올라 이름을 떨치는 수'],
    34: ['파멸', '흉', '무너짐이 따르기 쉬운 수'],
    35: ['평범', '길', '무난하게 안정되는 수'],
    36: ['의협', '흉', '의로우나 몸이 고단한 수'],
    37: ['정성', '길', '성실함으로 이루는 수'],
    38: ['복덕', '길', '복과 덕이 따르는 수'],
    39: ['안강', '길', '편안하고 굳센 수'],
    40: ['무상', '흉', '변동이 많아 정하기 어려운 수'],
    41: ['대공', '길', '큰 공을 세우는 수'],
    42: ['고행', '흉', '고생이 많고 뜻이 더디는 수'],
    43: ['산재', '흉', '재물이 흩어지기 쉬운 수'],
    44: ['마장', '흉', '장애가 겹치는 수'],
    45: ['대지', '길', '큰 지혜로 길을 여는 수'],
    46: ['부패', '흉', '쇠퇴와 막힘이 따르는 수'],
    47: ['출세', '길', '세상에 이름을 내는 수'],
    48: ['유덕', '길', '덕이 있어 사람을 얻는 수'],
    49: ['변화', '흉', '변동과 불안이 많은 수'],
    50: ['불행', '흉', '뜻대로 되지 않는 수'],
    51: ['길흉', '흉', '반은 길하고 반은 흉한 수'],
    52: ['시운', '길', '때를 만나 이루는 수'],
    53: ['내허', '흉', '겉은 좋아도 속이 빈 수'],
    54: ['무공', '흉', '애써도 공이 없는 수'],
    55: ['미달', '흉', '이르지 못하는 수'],
    56: ['한탄', '흉', '한숨이 많아지는 수'],
    57: ['노력', '길', '애써 이루고 지키는 수'],
    58: ['후영', '길', '늦게 빛나는 수'],
    59: ['재화', '흉', '재앙이 따르기 쉬운 수'],
    60: ['동요', '흉', '흔들려 정하기 어려운 수'],
    61: ['영화', '길', '영화를 누리고 이름을 얻는 수'],
    62: ['고독', '흉', '외로움이 따르는 수'],
    63: ['길상', '길', '상서롭고 모든 일이 풀리는 수'],
    64: ['침체', '흉', '막히고 가라앉는 수'],
    65: ['휘양', '길', '빛나게 펼쳐지는 수'],
    66: ['우매', '흉', '어둡고 더딘 수'],
    67: ['천복', '길', '하늘의 복이 따르는 수'],
    68: ['명지', '길', '밝은 지혜로 이루는 수'],
    69: ['정지', '흉', '멈추고 나아가지 못하는 수'],
    70: ['침몰', '흉', '가라앉기 쉬운 수'],
    71: ['만달', '길', '늦게 이루나 오래가는 수'],
    72: ['상반', '흉', '길과 흉이 반반인 수'],
    73: ['평길', '길', '평탄하게 이어지는 수'],
    74: ['우매', '흉', '어둡고 더딘 수'],
    75: ['정수', '길', '지키면 길하고 나서면 흉한 수'],
    76: ['이산', '흉', '흩어지기 쉬운 수'],
    77: ['전후', '흉', '앞뒤가 달라 흔들리는 수'],
    78: ['선곤', '흉', '처음이 어려운 수'],
    79: ['종극', '흉', '끝에 다다라 힘이 빠지는 수'],
    80: ['은둔', '흉', '숨고 물러나기 쉬운 수'],
    81: ['환원', '길', '다시 시작하고 크게 이루는 수']
  };
  function suOf(n) {
    var v = n % 81;
    if (v === 0) v = 81;
    return { n: v, raw: n, name: SU[v][0], g: SU[v][1], note: SU[v][2] };
  }

  /* ------------------------------------------------- 오행별 이름 성향 */
  var ELEM_TEXT = [
    { key: '목', kw: ['새로 시작하는 힘', '사람을 잇는 재능', '뻗어 나가는 추진력'],
      text: '이름에 나무의 소리가 많습니다. 나무는 곧게 자라며 주변을 이어 주는 기운입니다. 계획을 세워 처음 한 걸음을 떼는 데 강하고, 사람들 사이를 잇는 역할을 자연스럽게 맡습니다. 다만 벌이는 일이 많아지면 마무리가 흐려질 수 있어, 하나를 끝내는 습관이 이름의 힘을 살립니다.',
      job: '기획, 교육, 출판, 창업, 인사' },
    { key: '화', kw: ['사람을 깨우는 말', '빛나는 존재감', '빠른 결단'],
      text: '이름에 불의 소리가 많습니다. 불은 어둠을 밀어내고 사람을 모으는 기운입니다. 표현과 설득이 자연스럽고, 분위기가 가라앉을 때 먼저 움직여 판을 바꿉니다. 다만 열이 쉽게 오르니, 말의 끝을 한 번 더 다듬으면 이름의 빛이 오래갑니다.',
      job: '방송·콘텐츠, 영업, 마케팅, 강의, 서비스' },
    { key: '토', kw: ['믿음을 주는 무게', '끝까지 지키는 힘', '사람을 품는 자리'],
      text: '이름에 흙의 소리가 많습니다. 흙은 만물을 받아 키우는 기운입니다. 말보다 행동으로 신뢰를 쌓고, 어려운 자리에서 중심을 잡아 줍니다. 다만 변화 앞에서 판단이 늦어지니, 작은 결정부터 빨리 해 보는 연습이 이름의 힘을 깨웁니다.',
      job: '경영, 부동산, 공공·행정, 교육, 돌봄' },
    { key: '금', kw: ['맺고 끊는 결단', '정확한 기준', '깔끔한 마무리'],
      text: '이름에 쇠의 소리가 많습니다. 쇠는 흩어진 것을 정리해 쓰임새 있게 만드는 기운입니다. 기준이 분명하고 일을 깔끔하게 끝내며, 남들이 놓친 결점을 먼저 알아봅니다. 다만 그 기준이 날카로우면 사람이 상할 수 있으니, 한 번 더 듣는 여유가 이름의 힘을 부드럽게 만듭니다.',
      job: '법·회계, 엔지니어링, 의료, 금융, 정밀 기술' },
    { key: '수', kw: ['깊이 읽는 눈', '조용한 포용', '낮은 곳으로 흐르는 지혜'],
      text: '이름에 물의 소리가 많습니다. 물은 낮은 곳으로 흐르며 모든 것을 적시는 기운입니다. 말하지 않아도 분위기를 읽고, 사람의 마음을 오래 살핍니다. 다만 생각이 많아 실행이 늦어지니, 몸을 먼저 움직이는 습관이 이름의 힘을 현실로 데려옵니다.',
      job: '연구, 상담, 무역, IT, 글·예술' }
  ];

  /* ------------------------------------------------------------- 분해 */
  function decompose(ch) {
    var code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return null;
    var cho = CHO[Math.floor(code / 588)];
    var jung = JUNG[Math.floor((code % 588) / 28)];
    var jong = JONG[code % 28];
    return { char: ch, cho: cho, jung: jung, jong: jong };
  }

  function hanjaToKo(ch) {
    var code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return null;
    var cho = CHO[Math.floor(code / 588)];
    var jung = JUNG[Math.floor((code % 588) / 28)];
    var jong = JONG[code % 28];
    var eCho = CHO_ELEM[cho];
    var mainJong = JONG_MAIN[jong];
    var eJong = mainJong ? CHO_ELEM[mainJong] : null;
    return {
      char: ch, cho: cho, jung: jung, jong: jong,
      eCho: eCho, eJong: eJong, mainJong: mainJong,
      yinyang: JUNG_YY[jung],
      stroke: (CHO_STROKE[cho] || 0) + (JUNG_STROKE[jung] || 0) + (JONG_STROKE[jong] || 0)
    };
  }

  /* --------------------------------------------------- 오행 관계 판정 */
  function rel(a, b) {
    if (a === b) return { key: 'same', label: '비화(같은 기운)', good: 1 };
    if ((a + 1) % 5 === b) return { key: 'saeng', label: '상생(서로 살림)', good: 2 };
    if ((b + 1) % 5 === a) return { key: 'seol', label: '설기(기운이 흐름)', good: 1 };
    if ((a + 2) % 5 === b) return { key: 'geuk', label: '상극(누름)', good: -1 };
    return { key: 'yeok', label: '역극(눌림)', good: -1 };
  }

  /* --------------------------------------------------------- 이름 분석 */
  /**
   * @param {string} rawName  한글 이름 (성 포함, 2~5자)
   * @param {object|null} chart  SajuEngine.compute 결과 (없으면 사주 비교 생략)
   */
  function analyze(rawName, chart) {
    var name = String(rawName || '').replace(/\s+/g, '');
    if (!name) return { ok: false, error: '이름을 입력해 주세요.' };
    if (!/^[가-힣]+$/.test(name)) return { ok: false, error: '한글로 된 이름만 볼 수 있습니다. (예: 이광연)' };
    if (name.length < 2) return { ok: false, error: '성을 포함해 두 글자 이상 입력해 주세요.' };
    if (name.length > 5) return { ok: false, error: '다섯 글자까지 볼 수 있습니다.' };

    var syl = [];
    for (var i = 0; i < name.length; i++) {
      var s = hanjaToKo(name.charAt(i));
      if (!s) return { ok: false, error: '한글 음절만 사용할 수 있습니다.' };
      syl.push(s);
    }

    /* 성/이름 나누기: 4글자 이상은 두 글자 성(복성)으로 본다 */
    var surLen = name.length >= 4 ? 2 : 1;
    var sur = syl.slice(0, surLen);
    var given = syl.slice(surLen);

    /* 오행 집계 (초성 + 받침) */
    var counts = [0, 0, 0, 0, 0];
    var choCounts = [0, 0, 0, 0, 0];
    syl.forEach(function (s) {
      counts[s.eCho] += 1;
      choCounts[s.eCho] += 1;
      if (s.eJong != null) counts[s.eJong] += 1;
    });
    var total = 0;
    counts.forEach(function (c) { total += c; });

    /* 발음 오행 흐름 */
    var flow = [];
    for (var k = 1; k < syl.length; k++) {
      var r = rel(syl[k - 1].eCho, syl[k].eCho);
      flow.push({ from: syl[k - 1], to: syl[k], rel: r });
    }
    var flowScore = 0;
    flow.forEach(function (f) { flowScore += f.rel.good; });
    var flowMax = flow.length * 2;

    /* 음양 균형 */
    var yy = { yang: 0, eum: 0, jung: 0 };
    syl.forEach(function (s) { yy[s.yinyang] += 1; });

    /* 수리 사격 */
    var sSum = 0;
    sur.forEach(function (s) { sSum += s.stroke; });
    var gStrokes = given.map(function (s) { return s.stroke; });
    var gSum = 0;
    gStrokes.forEach(function (v) { gSum += v; });
    var grids = [];
    function push(key, label, sum, why) {
      var su = suOf(sum);
      grids.push({ key: key, label: label, sum: sum, su: su, why: why });
    }
    push('원격', '초년운', gSum, '이름(성 제외) 획수 합');
    push('형격', '청년운', sSum + gStrokes[0], '성 + 이름 첫 글자');
    push('이격', '장년운', sSum + gStrokes[gStrokes.length - 1], '성 + 이름 끝 글자');
    push('정격', '총운', sSum + gSum, '성 + 이름 전체');

    /* 조화 점수 */
    var good = 0, bad = 0;
    grids.forEach(function (g) { if (g.su.g === '길') good += 1; else bad += 1; });
    var score = clamp(Math.round(46 + (flowScore / Math.max(flowMax, 1)) * 26 + (good - bad) * 5 + (yy.eum > 0 && yy.yang > 0 ? 4 : 0)), 20, 96);

    /* 가장 많은 / 없는 오행 */
    var dom = 0;
    for (var d = 1; d < 5; d++) if (counts[d] > counts[dom]) dom = d;
    var missing = [];
    for (var m = 0; m < 5; m++) if (counts[m] === 0) missing.push(m);

    /* 사주와의 조화 */
    var fit = null;
    if (chart && chart.ok) {
      var yong = chart.yongsin.elem;
      var yongCount = counts[yong];
      var giCount = counts[chart.yongsin.gi];
      var lacks = [];
      for (var q = 0; q < 5; q++) if (chart.counts[q] === 0) lacks.push(q);
      var fills = lacks.filter(function (e) { return counts[e] > 0; });
      var stillLacks = lacks.filter(function (e) { return counts[e] === 0; });
      var fitScore = clamp(Math.round(40 + yongCount * 12 + fills.length * 6 - giCount * 6 + (chart.yongsin.hee === dom ? 6 : 0)), 15, 97);
      fit = {
        yong: yong, yongName: chart.yongsin.elemName, giName: chart.yongsin.giName,
        yongCount: yongCount, giCount: giCount,
        lacks: lacks, fills: fills, stillLacks: stillLacks,
        score: fitScore
      };
    }

    var elemText = ELEM_TEXT[dom];
    return {
      ok: true,
      name: name, syllables: syl, surCount: surLen, givenCount: given.length,
      counts: counts, choCounts: choCounts, total: total,
      flow: flow, flowScore: flowScore, flowMax: flowMax,
      yinyang: yy, grids: grids, score: score,
      dom: dom, missing: missing, elemText: elemText, fit: fit
    };
  }

  /* --------------------------------------- 유료: 개명·네이밍 리포트 생성 */
  function prescribedStrokes(surStroke) {
    /* 성 획수를 고정하고, 이름 두 글자 획수 (a,b) 로 네 격이 모두 길수가 되는 조합 찾기 */
    var ok = [];
    for (var a = 1; a <= 24 && ok.length < 12; a++) {
      for (var b = 1; b <= 24; b++) {
        var g1 = suOf(a + b), g2 = suOf(surStroke + a), g3 = suOf(surStroke + b), g4 = suOf(surStroke + a + b);
        if (g1.g === '길' && g2.g === '길' && g3.g === '길' && g4.g === '길') {
          ok.push({ a: a, b: b, grids: [g1, g2, g3, g4] });
          break;
        }
      }
    }
    return ok;
  }

  var SOUNDS = [
    ['가', '강', '건', '경', '고', '규', '근', '기', '길', '관'],
    ['나', '단', '도', '동', '라', '루', '류', '태', '랑', '돈'],
    ['마', '만', '매', '명', '모', '문', '미', '바', '범', '보'],
    ['사', '산', '서', '선', '성', '세', '수', '승', '정', '지'],
    ['아', '안', '연', '영', '오', '우', '원', '유', '이', '하']
  ];

  function soundCandidates(elem, n) {
    var pool = SOUNDS[elem] || SOUNDS[0];
    var out = [];
    for (var i = 0; i < pool.length && out.length < n; i++) out.push(pool[i]);
    return out;
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  return {
    analyze: analyze, suOf: suOf, ELEM_TEXT: ELEM_TEXT,
    prescribedStrokes: prescribedStrokes, soundCandidates: soundCandidates,
    CHO: CHO, JUNG: JUNG, JONG: JONG
  };
})();
if (typeof module === 'object' && module.exports) module.exports = NAMING;
