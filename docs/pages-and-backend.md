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

`/game`의 쿼리 파라미터 `?save={id}`(세이브 슬롯) 외에 `&intro=1`이 있으면 프롤로그 내러티브를 재생한다 — `/title`의 "새 게임" 버튼만 이 파라미터를 붙이고, "이어하기"는 붙이지 않는다. `GameCanvas`(`src/app/game/page.tsx`)가 `searchParams.get("intro") === "1"`로 읽어 `PhaserGame`에 `showIntro` prop으로 전달하고, `PhaserGame.tsx`가 마운트 시점 값을 그대로 `GameManagerCallbacks.showIntro`로 넘긴다(이후 재구독 없이 1회성 값). 실제 재생 로직은 Phaser 쪽(`GameManager.playPrologue()`)에 있다 — [`game-architecture.md`](./game-architecture.md) 참고.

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

users/{uid}/saveData/{saveId}/characters/{characterId}            # 세이브별 캐릭터 관계 상태
  affinity, mood, turnCount, updatedAt
users/{uid}/saveData/{saveId}/characters/{characterId}/messages   # 그 캐릭터와의 대화 내역
  role("player"|"character"), text, createdAt

users/{uid}/meta/settings          # 볼륨 등 사용자 설정 (단일 문서)
  bgmVolume, sfxVolume
```

- 세이브 슬롯 CRUD는 [`src/lib/game/save.ts`](../src/lib/game/save.ts): `listSaveSlots`, `createSaveSlot`, `writeSaveSlot`, `deleteSaveSlot`, `loadSettings`, `writeSettings`.
- `/title` 페이지가 `listSaveSlots`로 슬롯을 불러와 카드 리스트로 보여주고, "새 게임"은 `createSaveSlot` 후 `/game?save={id}&intro=1`로 이동(이 `intro=1`이 프롤로그 재생 여부를 결정 — 아래 5번 참고), "이어하기"는 `intro` 없이 `/game?save={id}`로 이동, "삭제"는 `deleteSaveSlot` 후 목록 갱신.
- `/game` 페이지는 `useSearchParams()`로 `save` 쿼리 파라미터(`saveId`)를 읽어 `PhaserGame`에 넘긴다. `progress` 필드(플레이어 좌표 등) 자체를 로드/저장하는 건 아직 없지만, `saveId`는 이미 캐릭터 챗 시스템(아래 5번)에서 실제로 쓰이고 있다 — 세이브별로 캐릭터 호감도가 분리되는 게 그 `saveId` 덕분이다.
- **캐릭터 상태/대화 내역을 세이브 슬롯 밑에 둔 이유**: 다른 세이브를 불러오면 그 세이브 시점의 관계가 복원돼야 한다. 호감도가 세이브와 무관한 전역 값이면 세이브를 바꿔도 관계가 안 바뀌는 이상한 상태가 된다.

**보안 규칙** ([`firestore.rules`](../firestore.rules)): `match /users/{userId}/{document=**}`가 재귀 와일드카드라 `users/{uid}` 문서 자체와 그 아래 모든 서브컬렉션(`saveData`, `characters`, `messages`, `meta`)을 `request.auth.uid == userId` 조건으로 함께 커버한다. 그 외 컬렉션은 전부 차단. (참고: 캐릭터 상태/대화 내역은 지금은 Cloud Function이 Admin SDK로만 쓰고 있어 실질적으로 이 규칙이 적용될 일이 없지만, 클라이언트가 직접 읽으려 할 경우를 대비해 규칙 자체는 이미 커버돼 있다. 클라이언트가 직접 쓰지 못하게 막고 싶다면 이 부분만 별도 규칙으로 좁히면 된다 — 아직은 안 함.)

## 4. Cloud Functions (`functions/`)

- 독립된 TypeScript 프로젝트(자체 `package.json`/`tsconfig.json`, `functions/node_modules`). 루트 `tsconfig.json`에서 `exclude: ["functions"]`로 제외되어 있음. `tsconfig.json`이 `module`/`moduleResolution`을 `nodenext`로 쓰기 때문에 **상대 import는 전부 `.js` 확장자를 붙여야 한다**(`from "./foo.js"`, 소스가 `.ts`여도).
- `functions/src/index.ts`: `firebase-functions` v2. `ping`(스텁)과 `chatWithCharacter`(아래 5번) 두 개의 callable 함수가 있다. `initializeApp()`은 인자 없이 호출 — 배포 환경에서 자체 서비스 계정으로 자동 인증되므로 `admin.ts`의 서비스 계정 키가 없어도 동작한다.
- 배포: `firebase deploy --only functions` (Blaze 요금제 필요, 이미 활성화됨).
- 빌드: `npm --prefix functions run build` (predeploy 훅으로 `firebase.json`에 등록됨).

## 5. AI 캐릭터 챗 시스템 (`functions/src/characters/`)

사서 NPC와의 대화(Phaser `ChatDialog`)를 실제로 처리하는 백엔드. **데이터와 로직을 철저히 분리**했고(아네믹 도메인 모델 — 유니티 `ScriptableObject`처럼 캐릭터 설정은 순수 데이터, 그 데이터를 다루는 로직은 별도 함수들에 있음), 현재는 사서 하나뿐이지만 캐릭터를 늘려도 구조가 그대로 확장되게 짰다.

```
functions/src/characters/
  CharacterDefinition.ts   # 캐릭터 "ScriptableObject" 타입 (id, persona, 말투, 기분별 톤 — 로직 없음)
  librarian.ts              # 그 타입을 구현하는 실제 데이터 (사서 하나)
  registry.ts                # characterId -> CharacterDefinition 조회 테이블. 캐릭터 추가 시 여기 한 줄만 등록
  CharacterState.ts          # 세이브별 동적 상태 타입 (affinity, mood, turnCount) - 이것도 순수 데이터
  ChatMessage.ts              # 대화 한 줄 타입 (role, text, createdAt)
  characterRepository.ts      # Firestore CRUD만 담당 (판단 로직 없음)
  promptBuilder.ts             # 정의+상태+대화내역 -> Claude system prompt. "상태에 따라 대화가 바뀌는" 부분
  claudeClient.ts               # Claude API 호출 (tool_choice로 구조화된 응답 강제)
  characterService.ts            # 위 조각들을 조합하는 오케스트레이션 (runChatTurn)
```

**대화 흐름이 상태에 따라 바뀌는 구조** (`promptBuilder.ts`): 매 턴마다 `buildSystemPrompt(character, state)`가 새로 만들어지며, `state.mood`로 어투 지침을(`character.moodTone[mood]`), `state.affinity`/`state.turnCount`로 "관계 단계" 서술을(`describeRelationshipStage`) 프롬프트에 끼워 넣는다. 즉 대화 트리나 상태 머신을 따로 만든 게 아니라, **상태를 프롬프트에 반영해서 Claude가 알아서 어투/내용을 조절하게** 하는 구조다.

**한 턴의 흐름** (`characterService.runChatTurn`):
1. `registry`에서 캐릭터 정의(정적) 조회
2. Firestore에서 현재 상태 + 최근 대화 12개 조회 (`characterRepository`)
3. `promptBuilder`로 system prompt + 메시지 배열 구성
4. `claudeClient.requestCharacterReply` — Claude를 `tool_choice: {type: "tool", name: "respond_as_character"}`로 강제 호출해, 자유 텍스트가 아니라 `{text, affinityDelta, mood}` 구조화된 응답을 받는다 (모델은 `claude-haiku-4-5` — 가장 저렴한 현행 모델로, 캐릭터 잡담 수준엔 충분해서 선택). `affinityDelta`는 -5~5로 클램프.
5. 새 상태 계산(호감도 0~100 클램프, mood/turnCount 갱신) 후 **DB에 반영**(`persistTurn` — 상태 문서 갱신 + 대화 2줄 추가, 하나의 batch). DB에 반영하는 이유가 save/load이므로, 이 상태는 항상 `saveId`에 묶여 저장된다.
6. `{ reply, state }`를 호출자에게 반환 — 클라이언트가 로컬 값(대화창에 보여줄 대사)을 그 자리에서 갱신하는 데 쓴다.

**Cloud Function 진입점** (`functions/src/index.ts`의 `chatWithCharacter`): `onCall`이라 `request.auth.uid`가 이미 검증돼 있음 — 클라이언트가 uid를 따로 안 보내도 됨. `{saveId, characterId, message}`만 받아 인증/입력 검증 후 `runChatTurn`에 위임한다. Claude API 키는 `defineSecret("ANTHROPIC_API_KEY")`로 선언되어 있고, 배포 전 `firebase functions:secrets:set ANTHROPIC_API_KEY`로 등록해야 한다(`.env.local`이 아님 — Cloud Functions는 그 파일을 안 읽는다).

**클라이언트 쪽 연결**: `src/lib/game/characterChat.ts`가 `httpsCallable(getFirebaseFunctions(), "chatWithCharacter")`를 감싼 얇은 래퍼다. `src/game/PhaserGame.tsx`가 이 함수를 `sendChatMessage` 콜백으로 만들어 `GameManagerCallbacks`를 통해 Phaser 쪽(`GameManager` → `ChatDialog`)까지 흘려보낸다 — `ChatDialog`는 Firebase를 전혀 모르고, 그냥 `(characterId, message) => Promise<string>` 콜백만 호출한다. `saveId`는 `/game?save={id}` 쿼리 파라미터에서 읽는다(구조는 `src/game/PhaserGame.tsx` 참고). 자세한 Phaser 쪽 배선은 [`game-architecture.md`](./game-architecture.md) 참고.

**새 캐릭터를 추가하려면**: `CharacterDefinition`을 구현하는 데이터 파일을 하나 만들고 `registry.ts`에 등록한 뒤, 해당 캐릭터와 연결될 `Interactable`(`InteractionManager`가 반환하는 `{kind:"chat", characterId, partnerName}`)을 하나 만들면 된다. `promptBuilder`/`claudeClient`/`characterService`는 전혀 손댈 필요 없다.

## 6. Firebase 프로젝트 설정 파일 (루트)

| 파일 | 역할 |
|---|---|
| `firebase.json` | Firestore rules/indexes 경로, Functions 소스 위치, 에뮬레이터 포트 |
| `.firebaserc` | 기본 프로젝트 ID (`project-lg-8b077`) |
| `firestore.rules` | 보안 규칙 (위 3번 참고) |
| `firestore.indexes.json` | 복합 인덱스 정의 (현재 비어있음) |

## 7. 환경 변수

**`.env.local`** (Next.js, git 미포함):
```
NEXT_PUBLIC_FIREBASE_API_KEY / AUTH_DOMAIN / PROJECT_ID / STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID / APP_ID / MEASUREMENT_ID   # 클라이언트 SDK

FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY   # Admin SDK (서버 전용)
```

`.env.local.example`에 동일한 키 목록(값 비움)이 있음. 배포 플랫폼(Vercel 등)에는 이 값들을 별도로 등록해야 한다 (`.env.local`은 로컬 전용).

**Cloud Functions Secret** (`.env.local`이 아님 — Cloud Functions는 그 파일을 안 읽는다):
```sh
firebase functions:secrets:set ANTHROPIC_API_KEY
```
`functions/src/characters/claudeClient.ts`의 `defineSecret("ANTHROPIC_API_KEY")`가 참조하고, `chatWithCharacter` 함수의 `onCall({ secrets: [anthropicApiKey] }, ...)` 옵션에 등록돼 있어야 배포된 함수가 이 시크릿에 접근할 수 있다.

## 8. 아직 없는 것 / 다음에 이어질 만한 작업

- `/game`에서 실제 세이브 슬롯의 `progress`(플레이어 좌표 등) 로드/저장
- Admin SDK를 실제로 쓰는 Next.js API Route (지금은 인프라만 준비됨 — Cloud Functions 쪽은 이미 Admin SDK로 캐릭터 챗을 처리 중)
- 캐릭터 챗: 호감도 숫자/게이지를 클라이언트 UI에 시각적으로 보여주기(현재는 응답의 `affinity`가 엔딩 트리거로만 쓰이고 화면에 노출되진 않음 — `game-architecture.md` 8번 "엔딩 트리거" 참고), 사서 외 다른 캐릭터 추가, `moodTone`/관계 단계 서술 다듬기
- Firestore 보안 규칙을 캐릭터 상태/대화 내역에 한해 더 좁히기(현재는 다른 서브컬렉션과 같은 규칙을 공유)
