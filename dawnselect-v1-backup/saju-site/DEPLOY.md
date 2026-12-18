# 청월당(淸月堂) — 배포 가이드

사주팔자 만세력 · 이름풀이 · 동양풍 심리테스트를 한 페이지에 담은 사이트입니다.
`index.html` **파일 하나**로 동작하며 CSS·JavaScript·그림(SVG)·아이콘까지 모두 안에 들어 있어
**외부 요청이 0건**입니다. 그대로 올리면 바로 서비스됩니다.

```
saju-site/
├── index.html      ← 사이트 전체 (단일 파일, 약 344KB)
├── terms.html      ← 이용약관
├── privacy.html    ← 개인정보처리방침 (애드센스 승인에 필요)
├── robots.txt      ← 검색 로봇 · 공유 링크 색인 제외
├── sitemap.xml     ← 사이트맵
├── ads.txt         ← 애드센스 게시자 인증 (승인 후 pub-id 한 줄 추가)
├── og.png          ← 공유 카드·검색 썸네일(1200×630, make_og.py 로 생성)
└── DEPLOY.md       ← 이 문서
```

**현재 공개 주소: <https://gg-abc.github.io/>** (GitHub Pages, `@GG-ABC` 계정)

---

## 1. 사이트 구성

| 탭 | 내용 | 무료 / 유료 |
|---|---|---|
| 사주팔자 | 물상 카드(이미지 저장·공유), 명식, 오행 분포, 신강·신약, 일간 해설, 테마 진단(재물·연애·직장), 심화 리포트 티저 | 무료 + 심화 3,900원 |
| 오늘의 운세 | 오늘 점수(0~100), 한 줄 조언, 길한 시간/피할 시간, 행운 4종, **일진 점괘 카드(하루 1회·연속 방문)** | 무료 |
| 2027 신년 | 정미년 세운, 12개월 흐름, 분야별 전망 | 무료 미리보기 + 2,900원 |
| 궁합 | 점수, 일간·일지 관계, 오행 보완, **궁합 초대 링크** | 무료 + 4,900원 |
| 이름풀이 | 음령오행(초성·받침), 발음 오행 흐름, 음양, 수리 사격(4격·81수리), 사주와의 조화 | 무료 + 3,900원 |
| 심리테스트 | 9문항 → 12가지 기질 유형, 찰떡 궁합·회피 유형, **결과 카드 저장·공유** | 무료 |

- **올인원 패스**: 위 유료 리포트 네 개를 6,900원에 모두 열람 (정가 15,600원 → 56% 할인).
- 결제는 아직 **연동 전**입니다. 결제 모달의 ‘테스트 결제 체험하기’를 누르면 실제 결제 없이 리포트가 열리고,
  해제 상태는 `cheongwoldang.unlock.v1`(브라우저 저장소)에 남습니다.
- 하단에 **사주·만세력 기초 가이드 8편**(약 5,000자)과 청월당 소개·계산 검증 문구가 들어 있어
  애드센스 심사용 텍스트 콘텐츠 요건을 채웁니다.

---

## 2. 빌드

원본 소스는 `saju-dev/src/`에 있고, 조각을 합쳐 단일 파일로 만듭니다.

```bash
python3 saju-dev/build.py
```

- `src/shell.html` + `src/style.css` + `src/*.js` → `saju-site/index.html`
- `src/pages/*` → `saju-site/{terms,privacy}.html`, `robots.txt`, `sitemap.xml`, `ads.txt`
- 빌드가 끝나면 외부 참조(CDN·폰트·이미지)가 남아 있는지 자동 검사합니다.

| 파일 | 역할 |
|---|---|
| `src/engine.js` | 만세력 계산 엔진 (KASI·VSOP87 검증 완료). **수정 금지** |
| `src/readings.js` | 일간·오행·십성·세운·궁합 해설 데이터 |
| `src/mulsang.js` | 물상 40종, 일진 점괘 카드 12종, 테마 진단, 행운 음식 |
| `src/name.js` | 음령오행·음양·한글 획수·81수리, 획수 조합 탐색 |
| `src/test.js` | 심리테스트 9문항·12유형 |
| `src/app.js` | 화면 로직 (렌더링·Canvas·공유·결제·탭) |
| `src/pages/` | 약관·방침·robots·sitemap·ads.txt 원본 |

### 배포 (GitHub Pages)

```bash
bash saju-dev/deploy.sh          # 빌드 → deploy 폴더 → GG-ABC.github.io 저장소 main 에 푸시
```

- 저장소: `GG-ABC/GG-ABC.github.io` (public) — GitHub Pages 사용자 사이트
- Pages 설정: **`main` 브랜치 / (root)** — `main` 푸시가 바로 공개 주소에 반영됩니다.
- 갱신 후 1~2분 뒤 <https://gg-abc.github.io/> 가 새로 고쳐집니다.
- 이전 저장소 `GG-ABC/GG-ABC`(`/GG-ABC/` 경로 사이트)는 기록 보관용으로 그대로 두었습니다. **공식 주소는 <https://gg-abc.github.io/> 입니다.**

---

## 3. 도메인 연결

- GitHub Pages: Settings → Pages → Custom domain 에 `cheongwoldang.co.kr` 입력 → DNS에 CNAME 등록
- 도메인을 붙이면 `src/app.js`의 `SITE_URL`, `src/pages/sitemap.xml`, `src/pages/robots.txt`의 주소를
  새 도메인으로 바꾸고 다시 빌드하세요. (공유 링크·사이트맵이 그 주소를 씁니다)

---

## 4. 애드센스 붙이기

> 준비 상태(2026-12-18): 대표자 `이광연`, 문의 `gwangyeon98@gmail.com` 반영, 허위 사업자번호·통신판매업 번호 삭제,
> 지어낸 후기 삭제(‘이용 안내’로 교체), `og:url`·`og:image`·`canonical` 실제 주소로 설정.
> 상세 절차는 `saju-dev/GOOGLE-SETUP.md` 참고.

1. **승인 신청 전에**: `ads.txt`의 주석을 풀고 `pub-0000000000000000` 자리에 실제 게시자 ID를 넣고,
   `privacy.html`(쿠키·제3자 광고 고지), `terms.html`, 기초 가이드 콘텐츠가 그대로 올라가 있는지 확인합니다.
2. **승인 스크립트**: `src/shell.html`의 `</head>` 앞에 AdSense 스크립트를 넣습니다.
   ```html
   <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXX" crossorigin="anonymous"></script>
   ```
   (이 한 줄은 외부 요청이므로, 넣은 뒤에는 `build.py`의 “외부 참조 없음” 검사가 경고를 냅니다. 정상입니다.)
3. **광고 슬롯**: `src/app.js`의 `adSlot()`이 만드는 `.ad-box` 안내 문구 두 줄을 광고 단위 태그로 바꿉니다.
   ```html
   <ins class="adsbygoogle" style="display:block"
        data-ad-client="ca-pub-XXXXXXXX" data-ad-slot="0000000000"
        data-ad-format="auto" data-full-width-responsive="true"></ins>
   <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
   ```
4. **배치된 슬롯**(정책상 여백 유지, 버튼과 인접 금지):
   명식 아래 · 본문 중간 · 리포트 하단 · 오늘의 운세 하단 · 신년운세 본문 · 궁합 결과 ·
   이름풀이 중간·하단 · 심리테스트 결과 · 기초 가이드 하단

---

## 5. 실제 결제 연결

1. 사업자등록 + 통신판매업 신고 (홈택스 / 정부24)
2. 토스페이먼츠 또는 포트원(PG) 가맹 → 결제위젯 키 발급
3. `src/app.js`의 `openPay()`/`completePay()`에서 결제창 호출로 교체하고,
   서버(또는 서버리스 함수)에서 결제 승인·검증 후 `unlock` 상태를 내려주도록 바꿉니다.
   → 지금은 브라우저 저장소로 열리므로 **누구나 우회할 수 있습니다.** 유료 판매 전 반드시 서버 검증이 필요합니다.
4. 결제·환불 기록은 전자상거래법에 따라 5년 보관 (PG 콘솔에 남습니다)

---

## 6. 배포 후 점검 목록

- [ ] 휴대폰에서 열어 입력 → 명식 → 카드 이미지 저장 → 탭 6개 이동
- [ ] 카카오톡에 링크를 붙여 미리보기(제목·설명) 확인
- [ ] 궁합 초대 링크를 다른 기기에서 열어 폼이 채워지는지 확인
- [ ] 다크 모드(휴대폰 설정)에서 글자·카드가 읽히는지 확인
- [ ] 테스트 결제 → 리포트 열림 → 새로고침 후에도 유지되는지 확인
- [ ] `https://<주소>/robots.txt`, `/sitemap.xml`, `/ads.txt` 200 확인
- [ ] 개인정보처리방침·이용약관 링크가 푸터에서 열리는지 확인

---

## 7. 검증 기록 (2026-12-18)

`python3 saju-dev/test_browser.py` — headless Chromium으로 **68개 항목 통과**

- JS 콘솔 에러 0건 · 페이지 에러 0건 · 실패한 요청 0건
- 명식 계산(1998-03-26 14:00 → 임신일, 申시), 물상 카드 Canvas 1080×1350 PNG 생성·다운로드
- 일진 점괘 카드 뽑기·날짜별 저장·재방문 유지, 이름풀이 3음절·수리 4격, 심리테스트 9문항 완주
- 테스트 결제(단품·올인원) 잠금 해제 및 저장, 공유 URL(`?t=gh` / `?t=test` / `?t=saju`)
- 390px·1280px 가로 넘침 없음, 밝게/어둡게 전환

공개 주소 응답: `/ 200 (344KB)`, `/terms.html 200`, `/privacy.html 200`, `/robots.txt 200`,
`/sitemap.xml 200`, `/ads.txt 200`, `/og.png 200`
