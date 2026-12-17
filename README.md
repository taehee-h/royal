# B2C CRM 개발 일정 대시보드

`CRM 개발 일정.xlsx`(B2C_CRM개발 표)를 한눈에 보는 정적 웹 대시보드입니다. 빌드 도구나 외부 라이브러리 없이 HTML·JavaScript만으로 동작하므로 GitHub Pages에 그대로 올릴 수 있습니다.

## 화면 구성

| 영역 | 내용 |
|------|------|
| 요약 카드 | 전체 할 일, 완료율, 진행 중, 시작 전, 지연 건수 |
| 필터 | 담당자 · 상태 · 우선순위 |
| 일정 타임라인 | 시작일~종료일 막대, 오늘 기준선, 지연·날짜 오류 표시, 마우스 오버 상세 |
| 확인이 필요한 항목 | 지연, 7일 이내 종료 예정(임박), 시작일 > 종료일 오류 |
| 상태별·우선순위별 건수 | 가로 막대 차트 |
| 전체 할 일 표 | 머리글 클릭 정렬, 남은 일수(음수 = 지난 일수) |

판정 기준
- **지연**: 상태가 `완료됨`이 아니고 종료일이 오늘보다 이전
- **임박**: 미완료이며 종료일까지 7일 이하 (`index.html`의 `SOON_DAYS`로 변경)

## 파일 구조

```
02-crm-schedule-dashboard/
├── index.html             # 대시보드 페이지
├── data.js                # 일정 데이터 (scripts/build-data.js로 생성)
├── scripts/
│   └── build-data.js      # 엑셀 → data.js 변환 (Node.js 내장 모듈만 사용)
├── .gitignore
└── README.md
```

## 데이터 갱신

엑셀을 수정한 뒤 아래 명령으로 `data.js`를 다시 만듭니다. Node.js 18 이상이 필요하며 별도 패키지 설치는 없습니다.

```bash
node scripts/build-data.js "../../CRM 개발 일정.xlsx"
```

- 첫 번째 시트의 1행을 머리글로 읽습니다. 필수 열: `할 일`, `우선순위`, `소유자`, `상태`, `시작일`, `종료일` (선택: `주요 기록`, `메모`)
- `할 일`이 빈 행은 건너뜁니다.
- 원본 엑셀(.xlsx)은 저장소에 올리지 않도록 `.gitignore`에 제외해 두었습니다.

## 로컬에서 보기

`index.html`을 브라우저로 바로 열면 됩니다. (`data.js`를 `<script>`로 읽으므로 로컬 서버가 필요 없습니다.)

## GitHub Pages 배포

1. 이 폴더를 회사 GitHub 조직(`royalnco`) 저장소에 올립니다.
   ```bash
   git init
   git add .
   git commit -m "feat: CRM 개발 일정 대시보드"
   git branch -M main
   git remote add origin https://github.com/royalnco/<저장소명>.git
   git push -u origin main
   ```
2. 저장소 **Settings → Pages → Build and deployment**에서 Source를 `Deploy from a branch`, Branch를 `main` / `/(root)`로 지정합니다.
3. 몇 분 뒤 `https://royalnco.github.io/<저장소명>/`에서 확인합니다.

> **주의**: 일정·담당자 정보는 사내 정보입니다. GitHub Pages는 공개 저장소일 경우 누구나 접근할 수 있으므로, 비공개 저장소 + 조직 내부 공개(Private Pages, GitHub Enterprise Cloud) 또는 Vercel의 접근 보호 기능 사용을 검토하세요.
