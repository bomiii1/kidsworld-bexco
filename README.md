# 상상체험 키즈월드 웹사이트

빌드 없이 바로 올릴 수 있는 정적 사이트입니다. (HTML / CSS / JavaScript)

## 폴더 구조
```
site/
├─ index.html          방문자용 사이트 (홈·소개·방문안내·놀이시설·휴게편의·묻고답하기)
├─ admin.html          관리자 페이지
├─ supabase/
│  ├─ setup.sql        Supabase 테이블·보안 규칙 (SQL Editor에서 실행)
│  └─ 연결방법.md      Supabase 연결 단계별 안내
├─ data/
│  ├─ config.js        Supabase 주소·공개 키 (비우면 브라우저 저장 모드)
│  ├─ default.js       기본 콘텐츠 + 지난 시즌 기구 28종
│  └─ content.json     (선택) 관리자에서 내려받은 게시본 — 있으면 기본값보다 우선
└─ assets/
   ├─ css/style.css, admin.css
   └─ js/store.js (데이터 저장소), app.js (사이트), admin.js (관리자)
```

## 로컬에서 보기
```bash
cd site && python3 -m http.server 5180
```
브라우저에서 http://localhost:5180 접속. 관리자는 http://localhost:5180/admin.html

## 두 가지 동작 모드
| | 브라우저 저장 모드 (기본) | Supabase 모드 |
|---|---|---|
| 켜는 법 | `data/config.js` 비워두기 | `data/config.js`에 URL·키 입력 → [연결 방법](supabase/연결방법.md) |
| 관리자 로그인 | 비밀번호 `kidsworld` (화면 잠금 수준) | Supabase 계정 이메일·비밀번호 |
| 콘텐츠 수정 | 이 브라우저에만 저장 → `content.json` 내려받아 업로드해야 반영 | 저장 즉시 모든 방문자에게 반영 |
| Q&A | 이 브라우저에만 저장 (시험용) | 온라인 DB 저장, 비밀글은 서버에서 암호화 |

실제 운영은 **Supabase 모드**로 하세요.

## 새 시즌 준비 체크리스트
- [ ] 시즌 · 운영: 시즌명, 시작/종료일, 운영시간, 휴관일
- [ ] 놀이시설: 새 기구 등록 (지난 시즌 불러오기 후 수정 가능)
- [ ] 로고 · 이미지: 로고, 메인 대표 이미지, 기구 사진
- [ ] 방문 · 요금 · 주차: 요금 변경 여부 확인
- [ ] Supabase 모드: 다른 기기에서 사이트를 열어 반영 확인 / 브라우저 모드: content.json 내려받아 업로드
