/* ============================================================================
   새벽잡화점 만세력 엔진 (engine.js)
   ----------------------------------------------------------------------------
   · 절기(節氣): 태양의 겉보기 황경(apparent longitude)을 계산해 15° 간격의
     절입 시각을 직접 구한다 (Meeus, Astronomical Algorithms ch.25).
   · 연주(年柱): 입춘(황경 315°)을 기준으로 바뀐다.
   · 월주(月柱): 12절기 절입을 기준으로 하고 천간은 오호둔(五虎遁).
   · 일주(日柱): 율리우스 적일(JDN) 기반 60갑자 순환.
   · 시주(時柱): 시지(時支) + 오서둔(五鼠遁).
   · 음력: 한국천문연구원(KASI) 음양력 데이터(1391~2100) 내장.
   · 표준시: 한국 표준시 변천(1908/1912/1954/1961)과 서머타임 12구간 반영.
   외부 요청 없음 — 모든 계산은 브라우저 안에서 끝난다.
   ============================================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SajuEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- 상수 */
  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var ELEM = ['목', '화', '토', '금', '수'];
  var ELEM_HANJA = ['木', '火', '土', '金', '水'];
  var ELEM_COLOR_KEY = ['wood', 'fire', 'earth', 'metal', 'water'];
  var STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var STEM_YANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
  var BRANCH_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var BRANCH_YANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
  /* 지지의 본기(本氣) 천간 — 십성 판정에 사용 */
  var BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];
  var TEN_GODS = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];

  /* 24절기 중 12절기(월을 가르는 절입) — 달력 순서 */
  var TERM_NAME = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
  var TERM_LON = [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255];
  var TERM_APPROX = [[1, 6], [2, 4], [3, 6], [4, 5], [5, 6], [6, 6], [7, 7], [8, 8], [9, 8], [10, 8], [11, 7], [12, 7]];

  /* 한국 표준시 변천 — [시작일(포함), UTC 오프셋(분)] */
  var KST_HISTORY = [
    [0, 507.87],          /* 1908-03-31 이전: 서울 지방평균시 (동경 126.97°) */
    [19080401, 510],      /* 1908-04-01 ~ 1911-12-31: 동경 127.5° (UTC+8:30) */
    [19120101, 540],      /* 1912-01-01 ~ 1954-03-20: 동경 135° */
    [19540321, 510],      /* 1954-03-21 ~ 1961-08-09: 동경 127.5° */
    [19610810, 540]       /* 1961-08-10 ~ 현재: 동경 135° (UTC+9) */
  ];
  /* 서머타임 12구간 — [시작(포함), 종료(제외)] 로컬 시계 기준 */
  var DST_RANGES = [
    [19480601, 19480913], [19490403, 19490911], [19500401, 19500910], [19510506, 19510909],
    [19550505, 19550909], [19560520, 19560930], [19570505, 19570922], [19580504, 19580921],
    [19590503, 19590920], [19600501, 19600918],
    [19870510, 19871011], [19880508, 19881009]
  ];

  var RAD = Math.PI / 180;

  function mod(n, m) { return ((n % m) + m) % m; }
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function norm180(x) { x = norm360(x); return x > 180 ? x - 360 : x; }

  /* ------------------------------------------------------------ 율리우스일 */
  /** 그레고리력 날짜 + 시각(UT) → 율리우스일 */
  function toJD(y, m, d, hh, mm) {
    var yy = y, mm2 = m;
    if (mm2 <= 2) { yy -= 1; mm2 += 12; }
    var A = Math.floor(yy / 100);
    var B = 2 - A + Math.floor(A / 4);
    var base = Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm2 + 1)) + d + B - 1524.5;
    return base + (((hh || 0) * 60 + (mm || 0)) / 1440);
  }
  /** 해당 날짜의 율리우스 적일 번호(JDN, 정수) */
  function toJDN(y, m, d) { return toJD(y, m, d, 0, 0) + 0.5; }

  /** 율리우스일 → UT 달력 (분 단위 반올림) */
  function jdToCivil(jd) {
    jd = Math.round(jd * 1440) / 1440;
    var z = Math.floor(jd + 0.5);
    var f = jd + 0.5 - z;
    var A = z;
    if (z >= 2299161) { var a = Math.floor((z - 1867216.25) / 36524.25); A = z + 1 + a - Math.floor(a / 4); }
    var B = A + 1524, C = Math.floor((B - 122.1) / 365.25), D = Math.floor(365.25 * C), E = Math.floor((B - D) / 30.6001);
    var dayF = B - D - Math.floor(30.6001 * E) + f;
    var day = Math.floor(dayF);
    var month = E < 14 ? E - 1 : E - 13;
    var year = month > 2 ? C - 4716 : C - 4715;
    var mins = Math.round((dayF - day) * 1440);
    if (mins >= 1440) { mins -= 1440; day += 1; }
    return { y: year, m: month, d: day, h: Math.floor(mins / 60), mi: mins % 60 };
  }

  /* --------------------------------------------------------- 태양 황경 */
  /* VSOP87(축약) 지구 황경 계열 — Meeus, Astronomical Algorithms 부록 */
  var VSOP_L0 = [
    [175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517], [3497, 2.7441, 5753.3849],
    [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715], [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097],
    [1324, 0.7425, 11506.7698], [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
    [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694], [753, 2.533, 5507.553],
    [505, 4.583, 18849.228], [492, 4.205, 775.523], [357, 2.92, 0.067], [317, 5.849, 11790.629],
    [284, 1.899, 796.298], [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314],
    [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299], [132, 3.411, 2942.463],
    [126, 1.083, 20.775], [115, 0.645, 0.98], [103, 0.636, 4694.003], [102, 0.976, 15720.839],
    [102, 4.267, 7.114], [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69],
    [85, 1.3, 6275.96], [85, 3.67, 71430.7], [80, 1.81, 17260.15], [79, 3.04, 12036.46],
    [75, 1.76, 5088.63], [74, 3.5, 3154.69], [74, 4.68, 801.82], [70, 0.83, 9437.76],
    [62, 3.98, 8827.39], [61, 1.82, 7084.9], [57, 2.78, 6286.6], [56, 4.39, 14143.5],
    [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02], [51, 0.28, 5856.48],
    [49, 0.49, 1194.45], [41, 5.37, 8429.24], [41, 2.4, 19651.05], [39, 6.17, 10447.39],
    [37, 6.04, 10213.29], [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77],
    [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87], [25, 3.16, 4690.48]
  ];
  var VSOP_L1 = [
    [628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517], [425, 1.59, 3.523],
    [119, 5.796, 26.298], [109, 2.966, 1577.344], [93, 2.59, 18849.23], [72, 1.14, 529.69],
    [68, 1.87, 398.15], [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42],
    [45, 0.4, 796.3], [36, 0.47, 775.52], [29, 2.65, 7.11], [21, 5.34, 0.98],
    [19, 1.85, 5486.78], [19, 4.97, 213.3], [17, 2.99, 6275.96], [16, 0.03, 2544.31],
    [16, 1.43, 2146.17], [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63],
    [12, 5.27, 1194.45], [12, 2.08, 4694], [11, 0.77, 553.57], [10, 1.3, 6286.6],
    [10, 4.24, 1349.87], [9, 2.7, 242.73], [9, 5.64, 951.72], [8, 5.3, 2352.87],
    [6, 2.65, 9437.76], [6, 4.67, 4690.48]
  ];
  var VSOP_L2 = [
    [52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152], [27, 0.05, 3.52],
    [16, 5.19, 26.3], [16, 3.68, 155.42], [10, 0.76, 18849.23], [9, 2.06, 77713.77],
    [7, 0.83, 775.52], [5, 4.66, 1577.34], [4, 1.03, 7.11], [4, 3.44, 5573.14],
    [3, 5.14, 796.3], [3, 6.05, 5507.55], [3, 1.19, 242.73], [3, 6.12, 529.69],
    [3, 0.31, 398.15], [3, 2.28, 553.57], [2, 4.38, 5223.69], [2, 3.75, 0.98]
  ];
  var VSOP_L3 = [[289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15], [3, 5.2, 155.42], [1, 4.72, 3.52], [1, 5.3, 18849.23], [1, 5.97, 242.73]];
  var VSOP_L4 = [[114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15]];
  var VSOP_L5 = [[1, 3.14, 0]];

  function vsopSeries(arr, tau) {
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i][0] * Math.cos(arr[i][1] + arr[i][2] * tau);
    return s;
  }

  /** ΔT = TT − UT (초). Espenak & Meeus 다항식 */
  function deltaT(year) {
    var y = year, t, dt;
    if (y < 1920) { t = y - 1900; dt = -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * Math.pow(t, 3) - 0.000197 * Math.pow(t, 4); }
    else if (y < 1941) { t = y - 1920; dt = 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * Math.pow(t, 3); }
    else if (y < 1961) { t = y - 1950; dt = 29.07 + 0.407 * t - t * t / 233 + Math.pow(t, 3) / 2547; }
    else if (y < 1986) { t = y - 1975; dt = 45.45 + 1.067 * t - t * t / 260 - Math.pow(t, 3) / 718; }
    else if (y < 2005) { t = y - 2000; dt = 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * Math.pow(t, 3) + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5); }
    else if (y < 2050) { t = y - 2000; dt = 62.92 + 0.32217 * t + 0.005589 * t * t; }
    else { t = (y - 1820) / 100; dt = -20 + 32 * t * t - 0.5628 * (2150 - y); }
    return dt;
  }

  /** 태양의 겉보기 황경(도). UT 율리우스일 입력. 정밀도 약 1분 */
  function sunLongitude(jdUTC) {
    var yearGuess = 2000 + (jdUTC - 2451545) / 365.25;
    var jdTT = jdUTC + deltaT(yearGuess) / 86400;
    var tau = (jdTT - 2451545) / 365250;
    var Ls = (vsopSeries(VSOP_L0, tau)
            + tau * vsopSeries(VSOP_L1, tau)
            + tau * tau * vsopSeries(VSOP_L2, tau)
            + Math.pow(tau, 3) * vsopSeries(VSOP_L3, tau)
            + Math.pow(tau, 4) * vsopSeries(VSOP_L4, tau)
            + Math.pow(tau, 5) * vsopSeries(VSOP_L5, tau)) / 1e8;   /* rad */
    var theta = norm360(Ls / RAD + 180);                         /* 지구 황경 → 태양 겉보기 방향 */
    var T = (jdTT - 2451545) / 36525;
    var omega = (125.04452 - 1934.136261 * T) * RAD;
    var ls = (280.4665 + 36000.7698 * T) * RAD;
    var lm = (218.3165 + 481267.8813 * T) * RAD;
    /* 장동(章動) 주요항 + 광행차 */
    var dpsi = (-17.1996 * Math.sin(omega) - 1.3187 * Math.sin(2 * ls)
              - 0.2274 * Math.sin(2 * lm) + 0.2062 * Math.sin(2 * omega)) / 3600;
    var g = (357.52772 + 35999.05034 * T) * RAD;
    var R = 1.000140 - 0.016710 * Math.cos(g) - 0.000140 * Math.cos(2 * g);
    return norm360(theta + dpsi - 20.4898 / R / 3600);
  }

  /** 태양 황경이 target이 되는 순간(UT 율리우스일) — 뉴턴 반복 */
  function solveLongitude(target, guessJD) {
    var jd = guessJD;
    for (var i = 0; i < 12; i++) {
      var diff = norm180(target - sunLongitude(jd));
      if (Math.abs(diff) < 1e-7) break;
      jd += diff / 0.98564736;
    }
    return jd;
  }

  var termCache = {};
  /** 그 해 12절기 절입 시각(UT 율리우스일) 배열 */
  function termsOfYear(year) {
    if (termCache[year]) return termCache[year];
    var out = [];
    for (var i = 0; i < 12; i++) {
      var g = toJD(year, TERM_APPROX[i][0], TERM_APPROX[i][1], 12, 0);
      out.push(solveLongitude(TERM_LON[i], g));
    }
    termCache[year] = out;
    return out;
  }

  /* ---------------------------------------------------------- 한국 표준시 */
  function dateKey(y, m, d) { return y * 10000 + m * 100 + d; }

  function dstActive(y, m, d, minutes) {
    var key = dateKey(y, m, d);
    for (var i = 0; i < DST_RANGES.length; i++) {
      var s = DST_RANGES[i][0], e = DST_RANGES[i][1];
      if (key < s || key > e) continue;
      /* 1987·1988년은 02:00 시계 이동 — 02시 이전은 아직 서머타임 아님 */
      if (s >= 19870000) {
        if (key === s && minutes < 120) continue;
        if (key === e && minutes >= 120) continue;
      }
      return true;
    }
    return false;
  }

  /** 한국 시계 시각 → UTC 오프셋(분) */
  function koreaOffset(y, m, d, minutes) {
    var key = dateKey(y, m, d), base = KST_HISTORY[0][1];
    for (var i = 0; i < KST_HISTORY.length; i++) {
      if (key >= KST_HISTORY[i][0]) base = KST_HISTORY[i][1];
    }
    if (dstActive(y, m, d, minutes)) base += 60;
    return base;
  }

  /* --------------------------------------------------------------- 음력 */
  var LUNAR_MIN_YEAR = 1391;
  var LUNAR_MAX_YEAR = LUNAR_MIN_YEAR + LUNAR_TABLE.length - 1;
  var LUNAR_BASE_JDN = toJDN(1391, 2, 13); /* 음력 1391-01-01 */

  function lunarLeapMonth(y) { return LUNAR_TABLE[y - LUNAR_MIN_YEAR] & 0xf; }
  function lunarLeapDays(y) {
    var v = LUNAR_TABLE[y - LUNAR_MIN_YEAR];
    if ((v & 0xf) === 0) return 0;
    return (v & 0x10000) ? 30 : 29;
  }
  function lunarMonthDays(y, m) {
    return (LUNAR_TABLE[y - LUNAR_MIN_YEAR] & (0x10000 >> m)) ? 30 : 29;
  }
  function lunarYearDays(y) {
    var v = LUNAR_TABLE[y - LUNAR_MIN_YEAR], sum = 348, bit = 0x8000;
    while (bit > 0x8) { if (v & bit) sum += 1; bit >>= 1; }
    return sum + lunarLeapDays(y);
  }

  /** 음력 입력 검증 — 문제가 있으면 안내 문구, 없으면 '' */
  function lunarCheck(y, m, d, leap) {
    if (y < 1920 || y > 2049) {
      return '음력 생년월일은 1920년부터 2049년까지 지원합니다. 양력으로 입력하시면 2050년까지 볼 수 있습니다.';
    }
    if (m < 1 || m > 12) return '음력 월을 확인해 주세요.';
    var l = lunarLeapMonth(y);
    if (leap && l !== m) return y + '년에는 윤' + m + '월이 없습니다.';
    var dim = leap ? lunarLeapDays(y) : lunarMonthDays(y, m);
    if (d < 1 || d > dim) {
      return '음력 ' + y + '년 ' + (leap ? '윤' : '') + m + '월은 ' + dim + '일까지입니다.';
    }
    return '';
  }

  /** 음력 → 양력. 반환 {y,m,d} (범위를 벗어나면 null) */
  function lunarToSolar(ly, lm, ld, isLeap) {
    if (ly < LUNAR_MIN_YEAR || ly > LUNAR_MAX_YEAR) return null;
    if (lm < 1 || lm > 12 || ld < 1 || ld > 30) return null;
    var leap = lunarLeapMonth(ly);
    if (isLeap && leap !== lm) return null;
    var n = 0, i;
    for (i = LUNAR_MIN_YEAR; i < ly; i++) n += lunarYearDays(i);
    for (i = 1; i < lm; i++) {
      n += lunarMonthDays(ly, i);
      if (i === leap) n += lunarLeapDays(ly);
    }
    if (isLeap) n += lunarMonthDays(ly, lm);
    if (ld > (isLeap ? lunarLeapDays(ly) : lunarMonthDays(ly, lm))) return null;
    n += ld - 1;
    return jdnToDate(LUNAR_BASE_JDN + n);
  }

  /** 양력 → 음력. 반환 {y,m,d,leap} */
  function solarToLunar(y, m, d) {
    var n = toJDN(y, m, d) - LUNAR_BASE_JDN;
    if (n < 0) return null;
    var ly = LUNAR_MIN_YEAR, days;
    while (true) {
      days = lunarYearDays(ly);
      if (n < days) break;
      n -= days;
      ly += 1;
      if (ly > LUNAR_MAX_YEAR) return null;
    }
    var leap = lunarLeapMonth(ly), lm = 1, isLeap = false;
    while (true) {
      var len = lunarMonthDays(ly, lm);
      if (n < len) { isLeap = false; break; }
      n -= len;
      if (leap === lm) {
        var llen = lunarLeapDays(ly);
        if (n < llen) { isLeap = true; break; }
        n -= llen;
      }
      lm += 1;
      if (lm > 12) return null;
    }
    return { y: ly, m: lm, d: n + 1, leap: isLeap };
  }

  /** JDN → 양력 날짜 */
  function jdnToDate(jdn) {
    var a = jdn + 32044;
    var b = Math.floor((4 * a + 3) / 146097);
    var c = a - Math.floor(146097 * b / 4);
    var dd = Math.floor((4 * c + 3) / 1461);
    var e = c - Math.floor(1461 * dd / 4);
    var mm = Math.floor((5 * e + 2) / 153);
    var day = e - Math.floor((153 * mm + 2) / 5) + 1;
    var month = mm + 3 - 12 * Math.floor(mm / 10);
    var year = 100 * b + dd - 4800 + Math.floor(mm / 10);
    return { y: year, m: month, d: day };
  }

  /* ------------------------------------------------------------- 60갑자 */
  function ganzhi(index) {
    var i = mod(index, 60);
    return {
      index: i,
      stem: i % 10,
      branch: i % 12,
      hanja: STEMS[i % 10] + BRANCHES[i % 12],
      ko: STEMS_KO[i % 10] + BRANCHES_KO[i % 12],
      animal: ANIMALS[i % 12]
    };
  }

  /** 십성: 기준 천간(일간)과 대상 천간의 관계 */
  function tenGod(selfStem, otherStem) {
    var se = STEM_ELEM[selfStem], oe = STEM_ELEM[otherStem];
    var same = STEM_YANG[selfStem] === STEM_YANG[otherStem];
    if (se === oe) return same ? '비견' : '겁재';
    if ((se + 1) % 5 === oe) return same ? '식신' : '상관';   /* 내가 생(生)하는 오행 */
    if ((oe + 1) % 5 === se) return same ? '편인' : '정인';   /* 나를 생(生)하는 오행 */
    if ((se + 2) % 5 === oe) return same ? '편재' : '정재';   /* 내가 극(克)하는 오행 */
    return same ? '편관' : '정관';                            /* 나를 극(克)하는 오행 */
  }

  /* ------------------------------------------------------------ 신강/신약 */
  function strengthOf(letters, dayStem) {
    var dayElem = STEM_ELEM[dayStem];
    var support = 0, total = 0, i, L;
    for (i = 0; i < letters.length; i++) {
      L = letters[i];
      var w = L.isBranch ? (L.isMonthBranch ? 2.4 : 1.2) : 1.0;
      total += w;
      var e = L.elem;
      if (e === dayElem) support += w;                        /* 비겁 */
      else if ((e + 1) % 5 === dayElem) support += w;         /* 인성 */
    }
    var ratio = total ? support / total : 0.5;
    var grade;
    if (ratio >= 0.70) grade = '극신강';
    else if (ratio >= 0.575) grade = '신강';
    else if (ratio >= 0.48) grade = '중화';
    else if (ratio >= 0.385) grade = '신약';
    else grade = '극신약';
    return { ratio: ratio, support: support, total: total, grade: grade, dayElem: dayElem };
  }

  /* -------------------------------------------------------------- 용신(참고) */
  function yongsinOf(dayStem, monthBranch, strength, counts) {
    var dayElem = STEM_ELEM[dayStem];
    var e;
    var strong = strength.grade === '신강' || strength.grade === '극신강';
    var weak = strength.grade === '신약' || strength.grade === '극신약';
    if (strong) {
      /* 신강 → 설기(식상) + 억제(재성·관성) 중 기운이 살아 있는 쪽 */
      var sik = (dayElem + 1) % 5, jae = (dayElem + 2) % 5, gwan = (dayElem + 3) % 5;
      if (counts[jae] > 0) e = jae; else if (counts[gwan] > 0) e = gwan; else e = sik;
    } else if (weak) {
      var in_ = (dayElem + 4) % 5;
      e = counts[in_] > 0 ? in_ : dayElem;
    } else {
      /* 중화 → 조후(계절) 보정 우선 */
      var cold = (monthBranch === 10 || monthBranch === 11 || monthBranch === 0);
      var hot = (monthBranch === 5 || monthBranch === 6 || monthBranch === 7);
      if (cold && dayElem !== 1) e = 1;       /* 차가운 계절 → 화(火) */
      else if (hot && dayElem !== 4) e = 4;   /* 더운 계절 → 수(水) */
      else e = (dayElem + 1) % 5;
    }
    /* 희신(용신을 도와주는 오행) */
    var hee = (e + 4) % 5;
    /* 기신(과다한 쪽) */
    var most = 0;
    for (var i = 1; i < 5; i++) if (counts[i] > counts[most]) most = i;
    return {
      elem: e, elemName: ELEM[e], elemHanja: ELEM_HANJA[e],
      hee: hee, heeName: ELEM[hee],
      gi: most, giName: ELEM[most],
      strong: strong, weak: weak
    };
  }

  /* --------------------------------------------------------------- 대운 */
  /* 10년 단위 대운 8개 — 대운수(절입일 차이 ÷ 3)와 현재 대운을 함께 돌려준다. */
  function daeunOf(p, opts) {
    var yangYear = STEM_YANG[p.year.stem] === 1;
    var male = opts.gender === 'male';
    var forward = (yangYear && male) || (!yangYear && !male);
    var birthJD = opts.birthJD;
    var y = opts.solarYear;
    var pool = [];
    [y - 1, y, y + 1].forEach(function (yy) {
      var t = termsOfYear(yy);
      for (var i = 0; i < 12; i++) pool.push({ jd: t[i], name: TERM_NAME[i], termIdx: i });
    });
    pool.sort(function (a, b) { return a.jd - b.jd; });
    var prev = null, next = null;
    for (var k = 0; k < pool.length; k++) {
      if (pool[k].jd <= birthJD) prev = pool[k];
      else if (!next) next = pool[k];
    }
    var target = forward ? next : prev;
    var days = target ? Math.abs(target.jd - birthJD) : 30;
    /* 대운수: 3일 = 1년, 1일 = 4개월. 1미만은 1세로 올림. */
    var startYears = Math.floor(days / 3);
    var startMonths = Math.round((days - startYears * 3) * 4);
    if (startMonths === 12) { startYears += 1; startMonths = 0; }
    var startAge = Math.max(1, Math.round(days / 3));
    var monthIndex60 = p.month.index;
    var dayStem = p.day ? p.day.stem : 0;
    var list = [];
    for (var n = 0; n < 8; n++) {
      var idx = mod(monthIndex60 + (forward ? (n + 1) : -(n + 1)), 60);
      var g = ganzhi(idx);
      list.push({
        order: n + 1,
        age: startAge + n * 10,
        year: opts.solarYear + startAge + n * 10,
        endYear: opts.solarYear + startAge + (n + 1) * 10 - 1,
        stem: g.stem, branch: g.branch,
        hanja: g.hanja, ko: g.ko,
        stemElem: ELEM[STEM_ELEM[g.stem]],
        branchElem: ELEM[BRANCH_ELEM[g.branch]],
        godStem: tenGod(dayStem, g.stem),
        godBranch: tenGod(dayStem, BRANCH_MAIN_STEM[g.branch])
      });
    }
    /* 현재 대운: 올해가 속한 10년 구간 */
    var nowYear = opts.nowYear || new Date().getFullYear();
    var current = null, curIndex = -1;
    for (var j = 0; j < list.length; j++) {
      if (nowYear >= list[j].year && nowYear <= list[j].endYear) { curIndex = j; break; }
    }
    if (curIndex >= 0) {
      current = {
        index: curIndex,
        order: list[curIndex].order,
        hanja: list[curIndex].hanja,
        ko: list[curIndex].ko,
        age: list[curIndex].age,
        ageEnd: list[curIndex].age + 9,
        year: list[curIndex].year,
        endYear: list[curIndex].endYear,
        godStem: list[curIndex].godStem,
        godBranch: list[curIndex].godBranch,
        yearsIn: nowYear - list[curIndex].year,
        progressPct: Math.round(((nowYear - list[curIndex].year) / 10) * 100)
      };
    }
    return {
      forward: forward, startAge: startAge, startYears: startYears, startMonths: startMonths, days: days,
      prevTerm: prev ? prev.name : '', nextTerm: next ? next.name : '',
      nowYear: nowYear, ageNow: nowYear - opts.solarYear,
      list: list, current: current, currentIndex: curIndex
    };
  }

  /* --------------------------------------------------------------- 신살 */
  /* 년지·일지가 속한 삼합 무리 기준: 도화·역마·화개 */
  var SAMHAP_GROUP = [
    { members: [8, 0, 4], name: '수(水)', key: 'water', dohwa: 9, yeokma: 2, hwagae: 4 },   /* 申子辰 */
    { members: [2, 6, 10], name: '화(火)', key: 'fire', dohwa: 3, yeokma: 8, hwagae: 10 },  /* 寅午戌 */
    { members: [5, 9, 1], name: '금(金)', key: 'metal', dohwa: 6, yeokma: 11, hwagae: 1 },   /* 巳酉丑 */
    { members: [11, 3, 7], name: '목(木)', key: 'wood', dohwa: 0, yeokma: 5, hwagae: 7 }     /* 亥卯未 */
  ];
  /* 일간 기준: 천을귀인 · 문창귀인 · 홍염살 · 양인살 */
  var CHEONEUL = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [5, 3], [5, 3]];
  var MUNCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
  var HONGYEOM = [6, 6, 2, 7, 4, 4, 10, 9, 0, 8];
  var YANGIN = [3, -1, 6, -1, 6, -1, 9, -1, 0, -1];
  /* 일주(일간+일지) 조합: 괴강살 · 백호대살 */
  var GWAGANG = { '庚辰': 1, '庚戌': 1, '壬辰': 1, '壬戌': 1, '戊戌': 1 };
  var BAEKHO = { '甲辰': 1, '乙未': 1, '丙戌': 1, '丁丑': 1, '戊辰': 1, '壬戌': 1, '癸丑': 1 };

  function samhapGroupOf(branch) {
    for (var i = 0; i < SAMHAP_GROUP.length; i++) {
      if (SAMHAP_GROUP[i].members.indexOf(branch) >= 0) return SAMHAP_GROUP[i];
    }
    return null;
  }

  /** 신살 판별 — 어느 주(년/월/일/시)에 걸리는지 함께 돌려준다 */
  function sinsalOf(pillars) {
    var POS = ['year', 'month', 'day', 'hour'];
    var POS_KO = { year: '년지', month: '월지', day: '일지', hour: '시지' };
    var list = [];
    var byPos = { year: [], month: [], day: [], hour: [] };

    function add(key, name, hanja, basisText, positions, target) {
      if (!positions || !positions.length) return;
      var uniq = [];
      positions.forEach(function (p) { if (uniq.indexOf(p) < 0) uniq.push(p); });
      var item = null;
      for (var i = 0; i < list.length; i++) if (list[i].key === key) { item = list[i]; break; }
      if (item) {
        if (item.bases.indexOf(basisText) < 0) item.bases.push(basisText);
        uniq.forEach(function (p) {
          if (item.positions.indexOf(p) < 0) { item.positions.push(p); item.posKo.push(POS_KO[p]); }
        });
      } else {
        item = {
          key: key, name: name, hanja: hanja, bases: [basisText],
          positions: uniq, posKo: uniq.map(function (p) { return POS_KO[p]; }),
          target: target || ''
        };
        list.push(item);
      }
      uniq.forEach(function (p) { if (byPos[p].indexOf(item) < 0) byPos[p].push(item); });
    }
    function positionsWithBranch(br) {
      var out = [];
      POS.forEach(function (p) { if (pillars[p] && pillars[p].branch === br) out.push(p); });
      return out;
    }

    /* 1) 년지·일지 기준 삼합 무리 — 도화·역마·화개 */
    [['year', '년지'], ['day', '일지']].forEach(function (bp) {
      var g = pillars[bp[0]];
      if (!g) return;
      var grp = samhapGroupOf(g.branch);
      if (!grp) return;
      var basis = bp[1] + ' ' + BRANCHES[g.branch] + '(' + ANIMALS[g.branch] + ') 기준';
      add('dohwa', '도화살', '桃花煞', basis, positionsWithBranch(grp.dohwa), BRANCHES[grp.dohwa]);
      add('yeokma', '역마살', '驛馬煞', basis, positionsWithBranch(grp.yeokma), BRANCHES[grp.yeokma]);
      add('hwagae', '화개살', '華蓋煞', basis, positionsWithBranch(grp.hwagae), BRANCHES[grp.hwagae]);
    });

    /* 2) 일간 기준 — 천을귀인·문창귀인·홍염살·양인살 */
    var ds = pillars.day.stem;
    var stemBasis = '일간 ' + STEMS[ds] + '(' + STEMS_KO[ds] + ') 기준';
    add('cheoneul', '천을귀인', '天乙貴人', stemBasis,
      positionsWithBranch(CHEONEUL[ds][0]).concat(positionsWithBranch(CHEONEUL[ds][1])),
      BRANCHES[CHEONEUL[ds][0]] + '·' + BRANCHES[CHEONEUL[ds][1]]);
    add('munchang', '문창귀인', '文昌貴人', stemBasis, positionsWithBranch(MUNCHANG[ds]), BRANCHES[MUNCHANG[ds]]);
    add('hongyeom', '홍염살', '紅艶煞', stemBasis, positionsWithBranch(HONGYEOM[ds]), BRANCHES[HONGYEOM[ds]]);
    if (YANGIN[ds] >= 0) add('yangin', '양인살', '羊刃煞', stemBasis, positionsWithBranch(YANGIN[ds]), BRANCHES[YANGIN[ds]]);

    /* 3) 일주 조합 — 괴강살(일주) / 백호대살(네 기둥의 간지) */
    if (GWAGANG[pillars.day.hanja]) {
      add('gwaegang', '괴강살', '魁罡煞', '일주 ' + pillars.day.hanja + ' 기준', ['day'], pillars.day.hanja);
    }
    POS.forEach(function (p) {
      if (pillars[p] && BAEKHO[pillars[p].hanja]) {
        add('baekho', '백호대살', '白虎大殺', '일주 조견표', [p], pillars[p].hanja);
      }
    });

    return { list: list, byPos: byPos, count: list.length };
  }

  /* ------------------------------------------------------ 지지 합·충·원진 */
  var YUKHAP_PAIR = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };
  var WONJIN_PAIRS = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
  var HYEONG_SETS = [
    { members: [2, 5, 8], name: '인사신 삼형', hanja: '寅巳申 三刑' },
    { members: [1, 10, 7], name: '축술미 삼형', hanja: '丑戌未 三刑' }
  ];
  var JA_HYEONG = [4, 6, 9, 11];  /* 진·오·유·해 자형 */
  var CHEONGAN_HAP_PAIR = { 0: 5, 5: 0, 1: 6, 6: 1, 2: 7, 7: 2, 3: 8, 8: 3, 4: 9, 9: 4 };
  var CHEONGAN_HAP_ELEM = ['토', '금', '수', '목', '화'];   /* 甲己토 乙庚금 丙辛수 丁壬목 戊癸화 */
  var CHEONGAN_CHUNG_PAIR = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3 };

  function isWonjin(a, b) {
    for (var i = 0; i < WONJIN_PAIRS.length; i++) {
      var p = WONJIN_PAIRS[i];
      if ((p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)) return true;
    }
    return false;
  }

  /**
   * 사주 네 기둥(과 선택적으로 세운 간지) 사이의 합·충·원진·형 계산.
   * 반환 { all:[...], natal:[...], seun:[...] }
   * 각 항목: { type, hanja, label, detail, positions, posKo, withSeun }
   */
  function interactionsOf(pillars, extraGz) {
    var POS = ['year', 'month', 'day', 'hour'];
    var POS_KO = { year: '연지', month: '월지', day: '일지', hour: '시지', seun: '세운지' };
    var STEM_KO = { year: '연간', month: '월간', day: '일간', hour: '시간', seun: '세운간' };
    var nodes = [];
    POS.forEach(function (p) {
      if (pillars[p]) nodes.push({ pos: p, stem: pillars[p].stem, branch: pillars[p].branch, hanja: pillars[p].hanja });
    });
    if (extraGz) nodes.push({ pos: 'seun', stem: extraGz.stem, branch: extraGz.branch, hanja: extraGz.hanja });

    var out = [];
    function push(item) {
      item.withSeun = item.positions.indexOf('seun') >= 0;
      item.posKo = item.positions.map(function (p) { return POS_KO[p]; });
      out.push(item);
    }
    function uniqPositions(arr) {
      var u = [];
      arr.forEach(function (p) { if (u.indexOf(p) < 0) u.push(p); });
      return u;
    }

    /* ---- 지지 쌍: 육합 · 육충 · 원진 ---- */
    for (var i = 0; i < nodes.length; i++) {
      for (var j = i + 1; j < nodes.length; j++) {
        var A = nodes[i], B = nodes[j];
        var a = A.branch, b = B.branch;
        var pairLabel = POS_KO[A.pos] + ' ' + BRANCHES[a] + ' · ' + POS_KO[B.pos] + ' ' + BRANCHES[b];
        if (YUKHAP_PAIR[a] === b) {
          push({ type: '육합', hanja: '六合', label: pairLabel, detail: BRANCHES[a] + BRANCHES[b] + ' 합', positions: [A.pos, B.pos] });
        }
        if ((a + 6) % 12 === b) {
          push({ type: '육충', hanja: '六沖', label: pairLabel, detail: BRANCHES[a] + BRANCHES[b] + ' 충', positions: [A.pos, B.pos] });
        }
        if (isWonjin(a, b)) {
          push({ type: '원진', hanja: '怨嗔', label: pairLabel, detail: BRANCHES[a] + BRANCHES[b] + ' 원진', positions: [A.pos, B.pos] });
        }
        if (a === b && JA_HYEONG.indexOf(a) >= 0) {
          push({ type: '형', hanja: '刑', label: pairLabel, detail: BRANCHES[a] + BRANCHES[a] + ' 자형', positions: [A.pos, B.pos] });
        }
        if ((a === 0 && b === 3) || (a === 3 && b === 0)) {
          push({ type: '형', hanja: '刑', label: pairLabel, detail: '자묘 상형', positions: [A.pos, B.pos] });
        }
      }
    }

    /* ---- 형(삼형·부분 형) ---- */
    HYEONG_SETS.forEach(function (set) {
      var hits = [];
      set.members.forEach(function (m) {
        nodes.forEach(function (n) { if (n.branch === m) hits.push(n); });
      });
      var present = {};
      hits.forEach(function (h) { present[h.branch] = 1; });
      var kinds = Object.keys(present).length;
      if (kinds === 3) {
        push({
          type: '형', hanja: '刑', label: set.name, detail: set.hanja,
          positions: uniqPositions(hits.map(function (h) { return h.pos; })), triple: true
        });
      } else if (kinds === 2) {
        var two = Object.keys(present).map(Number);
        var pair = hits.filter(function (h) { return h.branch === two[0] || h.branch === two[1]; });
        var p0 = pair[0], p1 = null;
        for (var q = 1; q < pair.length; q++) if (pair[q].branch !== p0.branch) { p1 = pair[q]; break; }
        if (p1) {
          push({
            type: '형', hanja: '刑',
            label: POS_KO[p0.pos] + ' ' + BRANCHES[p0.branch] + ' · ' + POS_KO[p1.pos] + ' ' + BRANCHES[p1.branch],
            detail: BRANCHES[p0.branch] + BRANCHES[p1.branch] + ' 형',
            positions: [p0.pos, p1.pos]
          });
        }
      }
    });

    /* ---- 삼합 / 반합 ---- */
    SAMHAP_GROUP.forEach(function (grp) {
      var byBranch = {};
      nodes.forEach(function (n) { if (grp.members.indexOf(n.branch) >= 0) { (byBranch[n.branch] = byBranch[n.branch] || []).push(n); } });
      var presentBranches = grp.members.filter(function (m) { return byBranch[m]; });
      if (presentBranches.length === 3) {
        var posAll = [];
        presentBranches.forEach(function (m) { byBranch[m].forEach(function (n) { posAll.push(n.pos); }); });
        push({
          type: '삼합', hanja: '三合',
          label: presentBranches.map(function (m) { return BRANCHES[m]; }).join('') + ' 삼합',
          detail: presentBranches.map(function (m) { return BRANCHES[m]; }).join('') + ' ' + grp.name + ' 三合局',
          positions: uniqPositions(posAll), elem: grp.name
        });
      } else if (presentBranches.length === 2 && presentBranches.indexOf(grp.members[1]) >= 0) {
        var pos2 = [];
        presentBranches.forEach(function (m) { byBranch[m].forEach(function (n) { pos2.push(n.pos); }); });
        push({
          type: '반합', hanja: '半合',
          label: presentBranches.map(function (m) { return BRANCHES[m]; }).join('') + ' 반합',
          detail: BRANCHES[grp.members[0]] + BRANCHES[grp.members[1]] + BRANCHES[grp.members[2]] + ' 중 ' +
            presentBranches.map(function (m) { return BRANCHES[m]; }).join('·') + ' — ' + grp.name + ' 반합',
          positions: uniqPositions(pos2), elem: grp.name
        });
      }
    });

    /* ---- 천간 합 · 충 ---- */
    for (var x = 0; x < nodes.length; x++) {
      for (var y2 = x + 1; y2 < nodes.length; y2++) {
        var S1 = nodes[x], S2 = nodes[y2];
        var lab = STEM_KO[S1.pos] + ' ' + STEMS[S1.stem] + ' · ' + STEM_KO[S2.pos] + ' ' + STEMS[S2.stem];
        if (CHEONGAN_HAP_PAIR[S1.stem] === S2.stem) {
          push({
            type: '천간합', hanja: '天干合', label: lab,
            detail: STEMS[S1.stem] + STEMS[S2.stem] + ' 합' + CHEONGAN_HAP_ELEM[S1.stem % 5],
            positions: [S1.pos, S2.pos]
          });
        }
        if (CHEONGAN_CHUNG_PAIR[S1.stem] === S2.stem) {
          push({ type: '천간충', hanja: '天干沖', label: lab, detail: STEMS[S1.stem] + STEMS[S2.stem] + ' 충', positions: [S1.pos, S2.pos] });
        }
      }
    }

    var natal = out.filter(function (o2) { return !o2.withSeun; });
    var seun = out.filter(function (o2) { return o2.withSeun; });
    return { all: out, natal: natal, seun: seun, count: out.length };
  }

  /* ------------------------------------------------------------- 본 계산 */
  /**
   * @param {Object} input
   *   {name, gender:'male'|'female', calendar:'solar'|'lunar', leap:bool,
   *    year, month, day, hour:0~23|null, minute:0~59, timeUnknown:bool,
   *    dayBoundary:'midnight'|'jasi', hourBoundary:'30'|'0'}
   */
  function compute(input) {
    var solar;
    if (input.calendar === 'lunar') {
      var msg = lunarCheck(input.year, input.month, input.day, !!input.leap);
      if (msg) return { ok: false, error: msg };
      solar = lunarToSolar(input.year, input.month, input.day, !!input.leap);
      if (!solar) return { ok: false, error: '음력 날짜를 확인해 주세요. 해당하는 날짜가 없습니다.' };
    } else {
      solar = { y: input.year, m: input.month, d: input.day };
    }
    var timeUnknown = !!input.timeUnknown;
    var hh = timeUnknown ? 12 : Number(input.hour);
    var mi = timeUnknown ? 0 : Number(input.minute || 0);
    var minutes = hh * 60 + mi;

    var offset = koreaOffset(solar.y, solar.m, solar.d, minutes);
    var jd = toJD(solar.y, solar.m, solar.d, 0, 0) + (minutes - offset) / 1440;

    /* ---- 월지: 태양 황경으로 절입 구간 판정 ---- */
    var lon = sunLongitude(jd);
    var monthIdx = Math.floor(norm360(lon - 315) / 30);   /* 0=인월 */

    /* ---- 연주: 입춘 경계 ---- */
    var ipchun = termsOfYear(solar.y)[1];
    var sajuYear = jd < ipchun ? solar.y - 1 : solar.y;
    var yearGz = ganzhi(sajuYear - 4);

    /* ---- 월주: 오호둔(五虎遁) ---- */
    var monthStem = ((yearGz.stem % 5) * 2 + 2 + monthIdx) % 10;
    var monthBranch = (2 + monthIdx) % 12;
    var monthGz = {
      index: indexOf60(monthStem, monthBranch),
      stem: monthStem, branch: monthBranch,
      hanja: STEMS[monthStem] + BRANCHES[monthBranch],
      ko: STEMS_KO[monthStem] + BRANCHES_KO[monthBranch],
      animal: ANIMALS[monthBranch]
    };

    /* ---- 일주: JDN 기반 ---- */
    var jdn = toJDN(solar.y, solar.m, solar.d);
    var hourBranchIdx = null;
    if (!timeUnknown) {
      hourBranchIdx = (input.hourBoundary === '0')
        ? Math.floor(mod(minutes + 60, 1440) / 120)
        : Math.floor(mod(minutes + 30, 1440) / 120);
    }
    var nextDay = false;
    if (!timeUnknown && input.dayBoundary === 'jasi' && hourBranchIdx === 0 && minutes >= 23 * 60) nextDay = true;
    var dayIdx60 = mod(jdn + 49 + (nextDay ? 1 : 0), 60);
    var dayGz = ganzhi(dayIdx60);

    /* ---- 시주: 오서둔(五鼠遁) ---- */
    var hourGz = null;
    if (!timeUnknown) {
      var hStem = ((dayGz.stem % 5) * 2 + hourBranchIdx) % 10;
      hourGz = {
        index: indexOf60(hStem, hourBranchIdx),
        stem: hStem, branch: hourBranchIdx,
        hanja: STEMS[hStem] + BRANCHES[hourBranchIdx],
        ko: STEMS_KO[hStem] + BRANCHES_KO[hourBranchIdx],
        animal: ANIMALS[hourBranchIdx]
      };
    }

    var pillars = { year: yearGz, month: monthGz, day: dayGz, hour: hourGz };

    /* ---- 오행 분포 ---- */
    var counts = [0, 0, 0, 0, 0];
    var letters = [];
    [['year', yearGz], ['month', monthGz], ['day', dayGz], ['hour', hourGz]].forEach(function (pair) {
      var key = pair[0], g = pair[1];
      if (!g) return;
      letters.push({ pos: key, isBranch: false, elem: STEM_ELEM[g.stem], hanja: STEMS[g.stem] });
      letters.push({
        pos: key, isBranch: true, isMonthBranch: key === 'month',
        elem: BRANCH_ELEM[g.branch], hanja: BRANCHES[g.branch]
      });
      counts[STEM_ELEM[g.stem]] += 1;
      counts[BRANCH_ELEM[g.branch]] += 1;
    });
    var totalLetters = letters.length;
    var pct = counts.map(function (c) { return Math.round((c / totalLetters) * 100); });

    /* ---- 십성 ---- */
    var gods = {};
    [['year', yearGz], ['month', monthGz], ['day', dayGz], ['hour', hourGz]].forEach(function (pair) {
      var g = pair[1];
      if (!g) { gods[pair[0]] = null; return; }
      gods[pair[0]] = {
        stem: tenGod(dayGz.stem, g.stem),
        branch: tenGod(dayGz.stem, BRANCH_MAIN_STEM[g.branch])
      };
    });

    /* ---- 신강/신약 · 용신 ---- */
    var strength = strengthOf(letters, dayGz.stem);
    var yong = yongsinOf(dayGz.stem, monthBranch, strength, counts);

    /* ---- 공망(空亡) ---- */
    var segStartBranch = mod(dayGz.branch - (dayGz.index % 10), 12);
    var gongmang = [BRANCHES[mod(segStartBranch + 10, 12)], BRANCHES[mod(segStartBranch + 11, 12)]];

    /* ---- 절입 정보 ---- */
    var pool = [];
    [solar.y - 1, solar.y, solar.y + 1].forEach(function (yy) {
      var t = termsOfYear(yy);
      for (var i = 0; i < 12; i++) pool.push({ jd: t[i], name: TERM_NAME[i] });
    });
    pool.sort(function (a, b) { return a.jd - b.jd; });
    var prevTerm = null, nextTerm = null;
    for (var k = 0; k < pool.length; k++) {
      if (pool[k].jd <= jd) prevTerm = pool[k];
      else if (!nextTerm) nextTerm = pool[k];
    }
    var kstShift = 540 / 1440;
    var termInfo = {
      prev: prevTerm ? { name: prevTerm.name, parts: jdToCivil(prevTerm.jd + kstShift) } : null,
      next: nextTerm ? { name: nextTerm.name, parts: jdToCivil(nextTerm.jd + kstShift) } : null
    };
    var ipchunParts = jdToCivil(ipchun + kstShift);

    /* ---- 대운 ---- */
    var daeun = daeunOf(pillars, {
      gender: input.gender, birthJD: jd, solarYear: solar.y,
      nowYear: input.nowYear || undefined
    });

    /* ---- 신살 · 합충 · 2027 세운 ---- */
    var sinsal = sinsalOf(pillars);
    var seunGz = yearGanzhi(2027);
    var inter = interactionsOf(pillars, seunGz);
    var seun2027 = {
      year: 2027, stem: seunGz.stem, branch: seunGz.branch, hanja: seunGz.hanja, ko: seunGz.ko,
      animal: seunGz.animal,
      godStem: tenGod(dayGz.stem, seunGz.stem),
      godBranch: tenGod(dayGz.stem, BRANCH_MAIN_STEM[seunGz.branch])
    };

    var lunar = solarToLunar(solar.y, solar.m, solar.d);

    return {
      ok: true,
      input: input,
      solar: solar,
      lunar: lunar,
      timeUnknown: timeUnknown,
      clock: { h: hh, mi: mi },
      offsetMinutes: offset,
      dst: dstActive(solar.y, solar.m, solar.d, minutes),
      jd: jd,
      sunLongitude: lon,
      pillars: pillars,
      ilju: {
        index: dayIdx60, num: dayIdx60 + 1, key: dayGz.hanja,
        hanja: dayGz.hanja, ko: dayGz.ko, animal: dayGz.animal,
        stem: dayGz.stem, branch: dayGz.branch,
        stemElem: ELEM[STEM_ELEM[dayGz.stem]], branchElem: ELEM[BRANCH_ELEM[dayGz.branch]],
        god: tenGod(dayGz.stem, BRANCH_MAIN_STEM[dayGz.branch])
      },
      sajuYear: sajuYear,
      monthIdx: monthIdx,
      monthName: TERM_NAME[(monthIdx + 1) % 12],
      counts: counts,
      pct: pct,
      totalLetters: totalLetters,
      letters: letters,
      gods: gods,
      strength: strength,
      yongsin: yong,
      gongmang: gongmang,
      terms: termInfo,
      ipchun: ipchunParts,
      daeun: daeun,
      sinsal: sinsal,
      interactions: inter,
      seun2027: seun2027,
      dayStem: dayGz.stem,
      dayBranch: dayGz.branch,
      dayElem: STEM_ELEM[dayGz.stem],
      dayElemName: ELEM[STEM_ELEM[dayGz.stem]],
      nextDayApplied: nextDay
    };
  }

  function indexOf60(stem, branch) {
    for (var i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return i;
    return 0;
  }

  /* ------------------------------------------------- 오늘의 일진 / 세운 */
  /** 특정 양력 날짜·시각의 연월일주 (간단 조회용) */
  function pillarsAt(y, m, d, hh, mi) {
    var offset = koreaOffset(y, m, d, (hh || 12) * 60 + (mi || 0));
    var jd = toJD(y, m, d, 0, 0) + (((hh || 12) * 60 + (mi || 0)) - offset) / 1440;
    var lon = sunLongitude(jd);
    var monthIdx = Math.floor(norm360(lon - 315) / 30);
    var ipchun = termsOfYear(y)[1];
    var sajuYear = jd < ipchun ? y - 1 : y;
    var yearGz = ganzhi(sajuYear - 4);
    var monthStem = ((yearGz.stem % 5) * 2 + 2 + monthIdx) % 10;
    var monthBranch = (2 + monthIdx) % 12;
    var dayGz = ganzhi(mod(toJDN(y, m, d) + 49, 60));
    return {
      year: yearGz,
      month: { stem: monthStem, branch: monthBranch, hanja: STEMS[monthStem] + BRANCHES[monthBranch], ko: STEMS_KO[monthStem] + BRANCHES_KO[monthBranch] },
      day: dayGz,
      jd: jd
    };
  }

  /** 세운(歲運) — 해당 양력 연도의 간지 */
  function yearGanzhi(year) { return ganzhi(year - 4); }

  return {
    compute: compute,
    pillarsAt: pillarsAt,
    yearGanzhi: yearGanzhi,
    ganzhi: ganzhi,
    tenGod: tenGod,
    sinsalOf: sinsalOf,
    interactionsOf: interactionsOf,
    samhapGroupOf: samhapGroupOf,
    solarToLunar: solarToLunar,
    lunarToSolar: lunarToSolar,
    lunarCheck: lunarCheck,
    lunarLeapMonth: lunarLeapMonth,
    termsOfYear: termsOfYear,
    sunLongitude: sunLongitude,
    jdToCivil: jdToCivil,
    toJD: toJD,
    toJDN: toJDN,
    koreaOffset: koreaOffset,
    STEMS: STEMS, STEMS_KO: STEMS_KO,
    BRANCHES: BRANCHES, BRANCHES_KO: BRANCHES_KO,
    ANIMALS: ANIMALS,
    ELEM: ELEM, ELEM_HANJA: ELEM_HANJA, ELEM_COLOR_KEY: ELEM_COLOR_KEY,
    STEM_ELEM: STEM_ELEM, BRANCH_ELEM: BRANCH_ELEM, BRANCH_MAIN_STEM: BRANCH_MAIN_STEM,
    TERM_NAME: TERM_NAME,
    TEN_GODS: TEN_GODS,
    SINSAL_TABLES: {
      SAMHAP_GROUP: SAMHAP_GROUP, CHEONEUL: CHEONEUL, MUNCHANG: MUNCHANG,
      HONGYEOM: HONGYEOM, YANGIN: YANGIN, GWAGANG: GWAGANG, BAEKHO: BAEKHO,
      WONJIN_PAIRS: WONJIN_PAIRS, HYEONG_SETS: HYEONG_SETS
    }
  };
});
