# 페이지 구조 & Next.js / 백엔드 문서

Next.js(App Router) + Firebase(Auth/Firestore/Functions) 기반 구조를 정리한 문서.
Phaser 게임 씬 내부 구조는 [`game-architecture.md`](./game-architecture.md) 참고.

## 1. 페이지 구성 (`src/app`)

| 경로 | 파일 | 역할 |
|---|---|---|
| `/` | `src/app/page.tsx` | 로그인 화면. Google 팝업 로그인. 로그인 상태면 `/title`로 리다이렉트 |
| `/title` | `src/app/title/page.tsx` | 세이브 슬롯 목록, 새 게임/이어하기/삭제, 설정(볼륨) |
| `/game` | `src/app/game/page.tsx` | Phaser 게임 화면. `RequireAuth`로 감싸고 `PhaserGame`을 `next/dynamic(ssr:false)`로 로드 |

세 페이지 모두 `"use client"` 컴포넌트다. `/title`, `/game`은 [`RequireAuth`](../src/components/RequireAuth.tsx)로 감싸 비로그인 접근을 `/`로 되돌린다.

`src/app/layout.tsx`가 루트 레이아웃이며 전체를 `AuthProvider`로 감싼다.

## 2. 인증 (`src/lib/firebase`)

- **`client.ts`** — Firebase 클라이언트 SDK(Auth/Firestore/Functions/Analytics)를 **지연 초기화**한다. `getFirebaseAuth()`, `getFirebaseDb()`, `getFirebaseFunctions()`, `getFirebaseAnalytics()` 형태의 getter만 export하고, 모듈 최상단에서 즉시 `getAuth()` 등을 호출하지 않는다.
  - 이유: Next.js는 `"use client"` 컴포넌트도 서버에서 한 번 렌더링(SSR/빌드 시 프리렌더)하는데, 모듈 스코프에서 즉시 Firebase Auth를 생성하면 `.env`가 없는 빌드 환경에서 `auth/invalid-api-key`로 죽는다. getter로 감싸 실제 브라우저 이펙트/핸들러 안에서만 호출되게 해서 피한다.
- **`config.ts`** — `NEXT_PUBLIC_FIREBASE_*` 환경변수를 모아 `firebaseConfig` 객체로 export.
- **`admin.ts`** — 서버 전용(Admin SDK). `"server-only"` 가드 사용. `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` 서비스 계정 키로 `adminAuth`, `adminDb`를 export. 아직 이걸 호출하는 API Route는 없음(향후 서버 사이드 작업용으로 미리 준비된 상태).
- **`AuthProvider.tsx`** — React Context. `onAuthStateChanged`로 로그인 상태 추적, `signInWithGoogle()` / `signOut()` 제공. 로그인 감지 시 `ensureUserDocument(user)`를 호출.
- **`user.ts`** — `ensureUserDocument(user)`: `users/{uid}` 문서가 없으면 생성한다(`uid`, `email`, `displayName`, `createdAt`). 회원가입/로그인 구분 없이 로그인될 때마다 호출되며, 이미 문서가 있으면 아무 것도 하지 않는다.

## 3. Firestore 데이터 모델

```
users/{uid}                        # 프로필. 로그인 시 없으면 자동 생성 (ensureUserDocument)
  email, displayName, createdAt

users/{uid}/saveData/{saveId}      # 세이브 슬롯 (여러 개 가능)
  name, scene, progress, createdAt, updatedAt

users/{uid}/meta/settings          # 볼륨 등 사용자 설정 (단일 문서)
  bgmVolume, sfxVolume
```

- 세이브 슬롯 CRUD는 [`src/lib/game/save.ts`](../src/lib/game/save.ts): `listSaveSlots`, `createSaveSlot`, `writeSaveSlot`, `deleteSaveSlot`, `loadSettings`, `writeSettings`.
- `/title` 페이지가 `listSaveSlots`로 슬롯을 불러와 카드 리스트로 보여주고, "새 게임"은 `createSaveSlot` 후 `/game?save={id}`로 이동, "삭제"는 `deleteSaveSlot` 후 목록 갱신.
- `/game` 페이지는 아직 `save` 쿼리 파라미터를 실제로 읽어 `progress`를 로드/저장하지는 않는다 (Phaser 씬이 아직 그 정도로 연동되어 있지 않음 — 게임 내 저장 로직 붙일 때 여기 연결하면 됨).

**보안 규칙** ([`firestore.rules`](../firestore.rules)): `match /users/{userId}/{document=**}`가 재귀 와일드카드라 `users/{uid}` 문서 자체와 그 아래 모든 서브컬렉션(`saveData`, `meta`)을 `request.auth.uid == userId` 조건으로 함께 커버한다. 그 외 컬렉션은 전부 차단.

## 4. Cloud Functions (`functions/`)

- 독립된 TypeScript 프로젝트(자체 `package.json`/`tsconfig.json`, `functions/node_modules`). 루트 `tsconfig.json`에서 `exclude: ["functions"]`로 제외되어 있음.
- `functions/src/index.ts`: `firebase-functions` v2, `ping` callable 함수 하나만 스텁으로 존재. `initializeApp()`은 인자 없이 호출 — 배포 환경에서 자체 서비스 계정으로 자동 인증되므로 `admin.ts`의 서비스 계정 키가 없어도 동작한다.
- 배포: `firebase deploy --only functions` (Blaze 요금제 필요, 이미 활성화되어 있고 `ping` 함수 배포 완료된 상태).
- 빌드: `npm --prefix functions run build` (predeploy 훅으로 `firebase.json`에 등록됨).

## 5. Firebase 프로젝트 설정 파일 (루트)

| 파일 | 역할 |
|---|---|
| `firebase.json` | Firestore rules/indexes 경로, Functions 소스 위치, 에뮬레이터 포트 |
| `.firebaserc` | 기본 프로젝트 ID (`project-lg-8b077`) |
| `firestore.rules` | 보안 규칙 (위 3번 참고) |
| `firestore.indexes.json` | 복합 인덱스 정의 (현재 비어있음) |

## 6. 환경 변수 (`.env.local`, git 미포함)

```
NEXT_PUBLIC_FIREBASE_API_KEY / AUTH_DOMAIN / PROJECT_ID / STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID / APP_ID / MEASUREMENT_ID   # 클라이언트 SDK

FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY   # Admin SDK (서버 전용)

# ANTHROPIC_API_KEY / OPENAI_API_KEY  # LLM API — 아직 미결정, 자리만 마련
```

`.env.local.example`에 동일한 키 목록(값 비움)이 있음. 배포 플랫폼(Vercel 등)에는 이 값들을 별도로 등록해야 한다 (`.env.local`은 로컬 전용).

## 7. 아직 없는 것 / 다음에 이어질 만한 작업

- LLM API 연동 (제공자 미정)
- `/game`에서 실제 세이브 슬롯의 `progress` 로드/저장
- Admin SDK를 실제로 쓰는 API Route (지금은 인프라만 준비됨)
