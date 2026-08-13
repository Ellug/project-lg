# Phaser 게임 내부 구조 문서

`src/game` 아래 Phaser 4 씬의 내부 구조를 정리한 문서.
Next.js 페이지/Firebase 백엔드는 [`pages-and-backend.md`](./pages-and-backend.md) 참고.

## 1. 진입 경로

```
src/app/game/page.tsx
  -> next/dynamic(ssr:false)로 PhaserGame 로드 (Phaser는 DOM 필요, SSR 불가)
src/game/PhaserGame.tsx
  -> useEffect에서 new Phaser.Game(createGameConfig(container)) 생성/해제
src/game/config.ts
  -> Phaser.Game 설정 (해상도, 스케일 모드, 등록 씬 목록)
src/game/scenes/MainScene.ts
  -> Phaser.Scene. create()에서 GameManager를 만들고 생명주기를 위임
```

`PhaserGame`의 컨테이너 div는 `h-full w-full`이고, 부모(`/game` 페이지)가 `h-screen w-screen`을 준다. `config.ts`의 `scale: { mode: FIT, autoCenter: CENTER_BOTH }`가 고정 해상도(1024x640) 게임을 그 뷰포트 박스 안에 비율 유지하며 꽉 차게(레터박스 포함) 맞춘다 — 부모에 명시적 크기가 없으면 FIT가 기준 삼을 크기가 없어 캔버스가 잘려 보이므로, 부모 체인에 실제 크기가 있어야 한다.

**React ↔ Phaser 콜백 주입**: 메뉴의 "종료"(Next.js 라우팅)나 채팅 전송(Firebase Functions 호출)처럼 Phaser 안에서 직접 할 수 없는 동작은 React 쪽에서 만든 콜백을 주입받아 처리한다. `PhaserGame.tsx`가 `useRouter()` + `useSearchParams()`(`/game?save={id}`의 `saveId`, `&intro=1`의 `showIntro`)를 갖고 있다가 `GameManagerCallbacks`(`{ onExitToTitle, sendChatMessage, showIntro }`)를 만들어 `createGameConfig(container, callbacks)` → `new MainScene(callbacks)`(클래스가 아니라 이미 생성된 인스턴스를 `scene:` 배열에 넣는 방식) → `GameManager` 순으로 흘려보낸다. `PhaserGame`의 game-생성 `useEffect`는 마운트 시 한 번만 돌아야 해서, `router`/`saveId`가 리렌더로 바뀌어도 이펙트가 재실행되지 않도록 `routerRef`/`saveIdRef`(각각 별도의 `useEffect`로 최신값만 동기화)를 거쳐서 넘긴다. `showIntro`는 `GameManager.start()`가 딱 한 번만 읽는 값이라 ref 없이 마운트 시점 값을 그대로 캡처한다(`eslint-disable-next-line react-hooks/exhaustive-deps`로 의도적으로 deps에서 뺌). `sendChatMessage`는 내부적으로 `src/lib/game/characterChat.ts`(Firebase Functions `httpsCallable`)를 호출한다 — 자세한 백엔드 쪽 흐름은 [`pages-and-backend.md`](./pages-and-backend.md) 5번 참고.

## 2. 책임 분리 구조

```
src/game/
  constants.ts              # 타일 크기, 그리드 크기, 이동 속도, 상호작용 거리 등 상수
  utils/iso.ts               # 그리드 <-> 화면 좌표 변환, 깊이 정렬 키
  GameManager.ts             # 맵/플레이어/상호작용 생성 및 게임 흐름(Loading -> Playing) 통제
  scenes/MainScene.ts        # Phaser.Scene. create/update를 GameManager에 위임하는 얇은 진입점
  world/
    textures.ts               # Graphics로 절차적 텍스처 생성 (바닥/책장/책상/의자/캐릭터)
    portraitAssets.ts          # 채팅 초상화 텍스처 키/경로 공식 (public/game/portraits/{characterId}.png)
    characterSpriteAssets.ts   # 필드 SD 캐릭터 정지/걷기 텍스처 키/경로 공식 (public/game/characters/*)
    characterAnimations.ts     # 걷기 스프라이트시트 프레임 슬라이싱 + Phaser 애니메이션 등록
    LibraryMap.ts              # 도서관 그리드 레이아웃, 충돌 판정, 타일 렌더링
  entities/player/
    PlayerModel.ts             # Phaser 비의존 순수 상태 (좌표, 8방향 direction)
    Direction8.ts               # 8방향 타입 + WASD 그리드 벡터 -> 화면 기준 8방향 계산
    PlayerView.ts               # Model -> 화면 반영만 (입력/로직 모름), 8방향 걷기 애니메이션
    PlayerController.ts         # WASD 입력 -> Model 갱신 -> View 동기화, 충돌은 맵에 위임 (MVC)
  interaction/
    Interactable.ts             # 상호작용 물체 공통 인터페이스 + InteractionResult(message/confirm/chat)
    EntranceInteractable.ts     # 입구 구현체 (귀가 확인 팝업, 확인 시 콜백으로 페이드+Day 증가)
    CounterInteractable.ts      # 사서 카운터 구현체 (채팅 대화창 요청)
    StudyDeskInteractable.ts    # 열람석(책상) 구현체
    InteractionManager.ts       # 근접 판정 + 프롬프트 표시 + F 입력 처리
  ui/
    UIStack.ts                  # 팝업/메뉴 스택 (ESC 처리의 기반)
    Button.ts                   # 공용 버튼(배경+텍스트) 생성 헬퍼
    MessageBanner.ts            # 화면 하단 고정 상호작용 결과 배너 (카메라 스크롤 무관)
    ConfirmDialog.ts            # 화면 중앙 예/아니오 확인 팝업 (재사용 인스턴스)
    MenuPopup.ts                 # ESC로 여는 메뉴 컨테이너 (저장/로드/설정/종료)
    ChatDialog.ts                # 채팅형 대화창(NPC 대화) 겸 프롤로그 내러티브 재생기
    DayHud.ts                    # 좌상단 고정 Day 카운터 (팝업 아님, 상시 표시)
    FadeOverlay.ts               # 전체 화면 암전 연출 (귀가 시 상태 전환을 명시적으로 보여줌)
  data/
    prologue.json                # 새 게임 시작 시 재생되는 프롤로그 내러티브 대사 배열
    ending.json                   # 사서 호감도 100 달성 시 재생되는 엔딩 내러티브 대사 배열
```

`GameManager`가 조립 지점(composition root)이다: `MainScene.create()`는 `new GameManager(this); gameManager.start()`만 호출하고, 실제 맵/플레이어/상호작용 생성과 카메라 설정은 전부 `GameManager` 안에서 이뤄진다. `update(time, delta)`도 `MainScene`이 그대로 `GameManager.update()`로 넘긴다.

## 3. 아이소메트릭 좌표계 (`utils/iso.ts`)

```ts
gridToScreen(gx, gy) = {
  x: (gx - gy) * (TILE_WIDTH / 2),
  y: (gx + gy) * (TILE_HEIGHT / 2),
}
```

- `gx` 증가 → 화면 우하단, `gy` 증가 → 화면 좌하단으로 이동.
- `depthForGrid(gx, gy) = gx + gy` — 화가 알고리즘(painter's algorithm)용 정렬 키. 값이 클수록 화면 앞쪽이라 나중에(위에) 그려야 한다. 같은 칸의 바닥과 그 위 오브젝트(책장/책상)는 `depth`와 `depth+0.5`로 살짝 띄워 같은 칸 안에서도 바닥이 아래에 깔리게 한다.
- `blockOriginY(height)` — 타일 크기(`TILE_HEIGHT`) + 오브젝트 높이(`height`)로 구성된 텍스처 캔버스를, 바닥 타일과 같은 그리드 기준점에 정렬하기 위한 `origin.y` 비율 계산. 오브젝트 이미지를 배치할 때 `image.setOrigin(0.5, blockOriginY(height))`로 쓰면 바닥 타일과 동일한 `gridToScreen()` 좌표에 놓아도 밑면이 정확히 타일 위에 붙는다.

## 4. 텍스처 생성 (`world/textures.ts`)

**실제 이미지 에셋이 아니라 Phaser Graphics로 절차적으로 그려서 텍스처를 굽는다** (이미지 생성 API가 아직 연결되어 있지 않음). `generateLibraryTextures(scene)`가 씬 생성 시 한 번 호출되며, 이미 생성돼 있으면(`scene.textures.exists("tile-floor-a")`) 다시 굽지 않는다.

- `drawFloorDiamond` — 바닥 타일(마름모) 채우기.
- `drawIsoBlock(g, originX, originY, height, colors)` — 윗면/좌측면/우측면 3면을 가진 아이소 블록(책장/책상의 몸체)을 그리는 공용 함수. `{ baseRight, baseBottom, topRight, topBottom }`을 반환해 부가 장식(책, 소품)을 붙일 때 재사용한다.
- `fillFaceBand(g, face, s0, s1, t0, t1, color)` — `drawIsoBlock`이 그린 오른쪽 면(기울어진 평행사변형) 안에서 가로 비율(s)·세로 비율(t) 구간만 **같은 기울기로** 잘라 채운다. 책장의 책 줄무늬처럼, 이미 기울어진 블록 면 위에 장식을 얹을 때는 `fillRect`(축에 맞는 사각형)를 쓰면 기울기가 어긋나 따로 노는 것처럼 보이므로 반드시 이 함수를 사용한다.
- 생성되는 텍스처 키: `tile-floor-a` / `tile-floor-b`(체크무늬 바닥), `tile-entrance`(입구 매트), `bookshelf`, `desk`, `chair`, `player`, `librarian`. (`counter` 절차적 텍스처는 카운터 박스를 없애면서 삭제됨 — 아래 5번 참고.)

새 오브젝트 텍스처를 추가할 때: ① `drawIsoBlock`으로 몸체를 그리고 반환된 면 좌표로 장식을 얹은 뒤 ② `g.generateTexture(key, width, height)`로 굽는다. 실제 생성 이미지로 교체하고 싶다면 이 파일만 갈아끼우면 된다(다른 코드는 텍스처 키만 참조).

## 5. 맵 (`world/LibraryMap.ts`)

- `LAYOUT`: 12x12 문자 그리드. `B`=책장(뒷벽), `D`=열람석(책상), `C`=사서 카운터, `.`=바닥, `E`=입구.
- `gx=0` 열과 `gy=0` 행에만 책장을 둬서 뒷벽 두 면만 막힌 "디오라마"형 방을 만든다(오른쪽·앞쪽은 개방). 입구는 화면상 가장 왼쪽 지점인 `(gx=0, gy=GRID_SIZE-1)`.
- `render()` — 모든 칸에 바닥을 깔고, `D` 칸에는 책상+의자를, `C` 칸에는 사서 NPC를 그린다. `C` 칸은 원래 절차적 카운터 박스(갈색 3D 블록) 위에 NPC를 겹쳐 그렸는데, 실제 전신 이미지를 쓰면서 박스가 어색해 보인다는 피드백으로 **카운터 박스 자체를 제거**했다 — 지금은 사서 NPC만 그 타일에 선다(`counter` 절차적 텍스처와 `COUNTER_HEIGHT` 상수도 함께 삭제, `LibraryMap`/`textures.ts`/`constants.ts`에서 미사용 정리). `C` 타일은 여전히 `LAYOUT`상의 좌표/충돌/상호작용 판정에는 그대로 쓰인다(`CounterInteractable`, `counters` getter) — 없어진 건 시각적 박스뿐이다. 사서 NPC 텍스처 키는 `world/characterSpriteAssets.ts`의 `characterSpriteTextureKey(characterId)`(= `` `character-${characterId}` ``) 공식으로 통일돼 있다 — `portraitAssets.ts`와 같은 패턴으로 `MainScene.preload()`가 `public/game/characters/{characterId}.png`를 이 키로 로드 시도하고, `world/textures.ts`는 같은 키가 이미 존재하면 절차적 플레이스홀더 생성을 건너뛴다. 채팅 초상화와 달리 이 스프라이트는 정사각형 강제가 없다 - 실제 이미지의 원본 비율을 유지한 채 세로 높이만 `CHARACTER_SPRITE_HEIGHT`(96px, 플레이어 스프라이트와 동일)에 맞춰 리사이즈해서 찌그러짐 없이 배치한다(`LibraryMap.render()`가 `librarian.height` 기준으로 스케일을 계산). 사서 NPC의 세로 위치는 플레이어와 동일하게 별도 오프셋 없이 타일의 바닥 기준점(`gridToScreen`)에 그대로 선다.
- `isWalkable(gx, gy)` — `Math.round`로 가장 가까운 칸을 찾아 `.`/`E`인지 확인 (단순 반올림 기반 충돌, 정밀한 AABB는 아님).
- `entrance` / `counters` / `studyDesks` — 레이아웃에서 해당 문자의 좌표를 찾아 반환. `GameManager`가 이 좌표로 `Interactable` 구현체들을 생성한다.
- `screenBounds` — 그리드 네 모서리의 화면 좌표로 카메라 이동 범위를 계산 (뒷벽 책장이 위로 튀어나오는 만큼 위쪽에 여유를 더 둠).

맵 크기를 바꾸려면 `constants.ts`의 `GRID_SIZE`와 `LAYOUT` 문자열 배열(각 행 길이가 `GRID_SIZE`와 정확히 같아야 함)만 수정하면 된다.

## 6. 플레이어 MVC (`entities/player`)

- **Model** (`PlayerModel.ts`) — Phaser에 의존하지 않는 순수 상태: `x`, `y`(그리드 좌표, 연속값), `direction`(`Direction8` — 마지막으로 실제 이동했던 화면 기준 8방향, 정지 중에도 유지), `isMoving`.
- **View** (`PlayerView.ts`) — Model을 받아 화면에 반영만 한다. `gridToScreen`으로 위치 변환, `depthForGrid`로 깊이 설정. 입력이나 이동 로직은 모른다. 정지 이미지만 쓰던 `Phaser.GameObjects.Image` 대신 애니메이션이 가능한 `Phaser.GameObjects.Sprite`를 쓴다. 텍스처 규칙은 사서 NPC와 같은 `world/characterSpriteAssets.ts`: idle은 `characterSpriteTextureKey("player")`(= `public/game/characters/player.png`).
  - **8방향 걷기**: `entities/player/Direction8.ts`가 `Direction8`(`up`/`down`/`left`/`right`/`up-left`/`up-right`/`down-left`/`down-right`) 타입과 `computeDirection8(dx, dy)`를 제공한다 — WASD 조합으로 나올 수 있는 그리드 벡터를 화면 성분(`screenX=dx-dy`, `screenY=dx+dy`)의 부호만으로 8방향에 매핑한다(각도 계산 불필요). 실제로 그려서 준비하는 방향은 5개뿐이다(`right`/`up-right`/`down-right`/`up`/`down`, `WalkAssetDirection`) — 좌측 계열 3방향(`left`/`up-left`/`down-left`)은 대응하는 우측 방향을 `flipX`로 반전해서 재사용한다(걸음걸이는 좌우 대칭이라는 가정). 이 매핑표가 `world/characterSpriteAssets.ts`의 `DIRECTION8_WALK_CONFIG`: 각 `Direction8`마다 `{ flipX, assetChain }`을 정의하고, `assetChain`은 우선순위 목록이라 앞의 방향 시트가 아직 없으면 다음 걸 대신 쓴다(`right`가 모든 체인의 마지막 안전망). `PlayerView` 생성자가 8방향 전부에 대해 이 체인을 `world/characterAnimations.ts`의 `ensureWalkAnimation(scene, "player", assetDirection)`으로 훑어 실제로 로드된 첫 방향의 애니메이션 키를 찾아 `resolvedDirections`에 캐싱해둔다.
  - 걷기 시트 파일 규칙: `public/game/characters/{characterId}-walk-{direction}.png`(`direction`은 `right`/`up-right`/`down-right`/`up`/`down` 중 하나) — 가로 한 줄에 `CHARACTER_WALK_FRAME_COUNT`(기본 4)개의 동일한 폭 프레임을 나열한 스프라이트시트. 정확한 프레임 픽셀 크기는 몰라도 된다 — `ensureWalkAnimation`이 로드된 시트의 실제 너비를 프레임 수로 나눠서 슬라이싱한다. idle 프레임은 이 시트에 넣지 않는다(idle은 계속 별도의 정지 이미지).
  - `sync()`가 매 프레임 `model.direction`으로 `resolvedDirections`에서 `{animKey, flipX}`를 찾아 `setFlipX`하고, `model.isMoving`이면 `sprite.play(animKey, true)`(이미 재생 중이면 무시)로 재생, 아니면 `anims.stop()` 후 정지 이미지로 되돌린다. 마지막으로 `applySpriteScale()`을 매번 호출해 세로 높이를 `CHARACTER_SPRITE_HEIGHT`(96px)에 다시 맞춘다 — idle 텍스처와 걷기 프레임(예: 384×1024)은 원본 해상도가 서로 달라서, 한 번 계산한 스케일을 그대로 재사용하면 텍스처가 바뀔 때 크기가 어긋난다. 이 스케일에 `PLAYER_SCALE_MULTIPLIER`(1.3)를 추가로 곱해서, 다른 오브젝트 대비 작아 보이던 플레이어만 살짝 키운다(사서 등 다른 캐릭터의 `CHARACTER_SPRITE_HEIGHT` 자체는 안 건드림).
- **Controller** (`PlayerController.ts`) — WASD 입력을 읽고 Model을 갱신한 뒤 View를 동기화한다. 이동 가능 여부는 생성자에서 주입받은 `canMoveTo(gx, gy)` 콜백(=`LibraryMap.isWalkable`)에 위임해 맵 구현과 분리되어 있다. 이동 중이면 `computeDirection8(dx, dy)`로 `model.direction`을 갱신한다(정지 중엔 마지막 방향 유지).

**WASD는 그리드 축이 아니라 "화면(카메라) 기준" 상/하/좌/우로 움직인다.** `screenX=(gx-gy)*k, screenY=(gx+gy)*k`이므로:

| 키 | 화면 방향 | 그리드 벡터 |
|---|---|---|
| W | 위 | (-1, -1) |
| S | 아래 | (+1, +1) |
| A | 왼쪽 | (-1, +1) |
| D | 오른쪽 | (+1, -1) |

동시 입력은 벡터 합산 후 정규화해 대각선도 자연스럽게 조합된다. 이동은 축별로 나눠 시도(`tryMove(stepX,0)` 후 `tryMove(0,stepY)`)해서 벽에 대각선으로 부딪혀도 미끄러지듯 이동한다. 좌우 반전(`facing`)은 화면상 X 성분(`dx-dy`)이 있을 때만 갱신해, W/S로 순수 상하 이동 중엔 방향이 유지된다.

## 7. 상호작용 시스템 (`interaction/`)

```ts
type InteractionResult =
  | { kind: "message"; title: string; message: string }
  | { kind: "confirm"; title: string; message: string; onConfirm: () => void }
  | { kind: "chat"; characterId: string; partnerName: string };

interface Interactable {
  readonly gx: number;
  readonly gy: number;
  readonly label: string;
  interact(): InteractionResult;
}
```

- `EntranceInteractable` — `kind: "confirm"`. "귀가하시겠습니까?" 확인 팝업을 요청한다. 생성자에서 `onGoHome` 콜백을 주입받아 확인 시 호출하는데, `GameManager.buildInteractables()`가 이걸 `() => this.goHome()`으로 넘긴다. `goHome()`은 `FadeOverlay.playTransition()`으로 화면을 암전시켰다가(그 사이 콜백으로 `advanceDay()` 실행, Day가 1 오름) 다시 밝히는 연출을 재생한다 — "귀가했다"는 걸 사용자에게 명시적으로 보여주기 위함. 전환 중엔 `GameManager`의 `isTransitioning` 플래그로 이동/상호작용을 막는다(하루 주기의 다른 부분, 예: 세이브 갱신은 아직 없음).
- `CounterInteractable` — `kind: "chat"`. `characterId: "librarian"`(백엔드 `functions/src/characters/registry.ts`의 키와 일치해야 함)으로 사서(`partnerName: "사서"`)와의 채팅 대화창을 요청한다.
- `StudyDeskInteractable` — `kind: "message"`. 앉기/일어나기 토글, 상태에 따라 다른 메시지.
- `InteractionManager` — 매 프레임 플레이어와 가장 가까운 `Interactable`을 찾아(`INTERACT_RANGE` 이내) 그 위에 `"F  {label}"` 프롬프트를 띄우고, F 키를 누르면(`Phaser.Input.Keyboard.JustDown`) `interact()`를 호출해 `InteractionResult`를 콜백으로 넘긴다. **구체 타입을 몰라도 되게** `Interactable` 인터페이스에만 의존한다.

`GameManager.handleInteraction()`이 결과의 `kind`를 보고 분기한다: `message`면 `MessageBanner.show()`, `confirm`이면 `ConfirmDialog.configure()` 후 `UIStack.push()`, `chat`이면 `ChatDialog.configure(characterId, partnerName)` 후 `UIStack.push()` (아래 8번).

`GameManager.buildInteractables()`가 조립 지점: `LibraryMap`에서 `entrance`/`counters`/`studyDesks` 좌표를 읽어 각 구현체를 생성하고 배열로 모아 `InteractionManager`에 전달한다.

**새 상호작용 물체를 추가하려면**: `Interactable`을 구현하는 클래스를 하나 만들고, `GameManager.buildInteractables()`에서 좌표와 함께 배열에 추가하면 된다. 단순 안내면 `message`, 확인이 필요하면 `confirm`을 반환하면 되고 `InteractionManager`는 수정할 필요 없다.

## 8. UI 스택 & 팝업 (`ui/`)

ESC의 동작은 상황에 따라 달라져야 한다 — 팝업이 열려있으면 "닫기", 아무것도 없으면 "메뉴 열기". 이걸 매번 분기하지 않도록 범용 스택으로 통일했다.

```ts
interface UIScreen {
  open(): void;
  close(): void;
  readonly blocksEscapeClose?: boolean; // true면 ESC로 못 닫는다 (예: 프롤로그 내러티브)
}

class UIStack {
  push(screen: UIScreen): void;   // 화면을 열고 스택에 쌓는다
  pop(): void;                    // 맨 위 화면을 닫는다
  get isOpen(): boolean;
  handleEscape(fallbackScreen: UIScreen): void; // 스택이 비었으면 fallback을 push, 최상단이 blocksEscapeClose면 무시, 아니면 pop
}
```

- `ConfirmDialog` — 화면 중앙 예/아니오 팝업. 매번 새로 만들지 않고 `GameManager.start()`에서 하나만 생성해 재사용하며, 열 때마다 `configure(title, message, onConfirm, onCancel)`로 문구와 콜백만 바꿔 끼운다. 제목(`title`)은 큰 폰트(20px), 부연설명(`message`)은 작은 폰트(12px)로 구분된다. 버튼 자체는 `UIStack`을 모르고, `GameManager`가 넘겨준 콜백(내부에서 `uiStack.pop()` 호출)만 실행한다 — "예"든 "아니오"든 ESC든 결국 같은 `UIStack.pop()` 경로로 닫혀서 스택 상태가 항상 화면과 일치한다.
- `MenuPopup` — ESC로 여는 메뉴. 저장/로드/설정/종료 버튼 4개만 있는 컨테이너이고, 클릭하면 메뉴를 닫는다(`uiStack.pop()`). `종료`만 실제로 동작해서 `GameManager`가 `GameManagerCallbacks.onExitToTitle()`을 호출 → `PhaserGame.tsx`가 `router.push("/title")`로 이어받는다. 저장/로드/설정은 아직 "준비 중입니다" 메시지만 뜬다.
- `ChatDialog` — 화면 하단에 바짝 붙고 높이는 화면의 3/8(`PANEL_HEIGHT_RATIO` 0.375 = 1/2에서 1/4을 더 줄인 값)을 쓰며 좌우는 화면을 거의 꽉 채우는(`SIDE_MARGIN`만큼만 여백) 미연시 스타일 채팅 패널(화면 정중앙 정렬). **기분 일러스트**는 이 패널의 자식이 아니라 완전히 별개의 오브젝트 `portraitImage`(`Phaser.GameObjects.Image`) 하나로, 화면 좌측에 정사각형으로 배치된다. 한 변의 길이는 고정 픽셀이 아니라 `screenH - BOTTOM_MARGIN`으로 계산한다 — 바닥에서 `BOTTOM_MARGIN`(채팅 패널과 같은 값, 그래서 둘의 바닥선이 맞음)만큼만 띄우고 위쪽은 화면 끝까지 채운 정사각형이다. 실제 이미지 파일의 원본 해상도(예: 1216×1216)와는 무관하게 `Image.setDisplaySize()`가 항상 이 계산된 크기로 맞춰 그린다. 감싸는 프레임/배경 사각형이 없어서 텍스처의 알파 채널이 그대로 실루엣 경계가 된다. 채팅 패널과 바닥선을 맞추고, 포트레이트가 채팅 패널보다 낮은 depth(`DEPTH_PORTRAIT` < `DEPTH_PANEL`)라 겹치는 영역(포트레이트 우하단 일부)은 채팅 패널이 그 위에 그려져 자연스럽게 덮는다. 텍스처 키는 전부 `world/portraitAssets.ts`의 `portraitTextureKey(characterId)`(= `` `portrait-${characterId}` ``) 공식 하나로 통일돼 있다 — `MainScene.preload()`가 `public/game/portraits/{characterId}.png`를 이 키로 로드 시도하고(파일이 없으면 그 키만 조용히 비고, 전체 로드는 안 깨짐), `world/textures.ts`는 같은 키가 이미 존재하면(`scene.textures.exists`) 절차적 플레이스홀더 생성을 건너뛴다. 그래서 실제 정사각형 PNG(알파 배경 권장)를 규칙에 맞는 파일명으로 그 폴더에 넣기만 하면 코드 변경 없이 실제 일러스트로 바뀐다. 새 캐릭터를 추가할 때는 `world/portraitAssets.ts`의 `PORTRAIT_CHARACTER_IDS`에 그 `characterId`를 등록하면 된다(에셋이 아직 없어도 `ChatDialog.configure()`가 `scene.textures.exists()`로 확인해 기본 텍스처로 대체하므로 깨지지 않는다). 기분 변화는 아직 무드별 이미지가 여러 장 없어서 `MOOD_STYLES`(cold/neutral/warm/affectionate별 tint 값 + 한글 라벨)로 이미지에 `setTint()`만 걸어 색조로 흉내 낸다 — 나중에 무드별 일러스트 에셋이 생기면 `setMood()` 내부를 텍스처 교체로 바꾸면 된다. 무드 라벨 자체는 포트레이트 위가 아니라 **상단 이름 텍스트 옆 괄호**로 표시한다(예: `사서 (호의적)`). 채팅 쪽은 카카오톡 UI를 넓힌 형태로: 메시지마다 배경+텍스트로 이뤄진 "버블"을 만들어 발신자가 `me`면 우측, `other`면 좌측에 **컨테이너 단위로** 정렬한다(버블 안 텍스트 자체는 항상 좌측 정렬). 메시지 목록은 별도의 `messageContainer`(스크롤 가능 영역)에 쌓이고, 새 메시지가 오면 항상 맨 아래로 스냅한다(`scrollToBottom`이 `scrollUp`을 0으로 리셋). 뷰포트 밖으로 넘친 메시지를 가리는 클리핑은 `GeometryMask`도, 별도 카메라도 아니라 **WebGL Stencil**(`messageClipStart`/`messageClipEnd`, `Phaser.GameObjects.Stencil`)로 한다 — 아래 "실제로 겪은 버그" 참고. 스크롤 자체는 `messageContainer`와 같은 자리에 겹쳐 놓은 투명 히트존 `messageScrollZone`(fillAlpha 0 사각형, `.setInteractive()`)이 담당한다: 마우스 휠은 이 존의 `'wheel'` 이벤트로, 드래그는 이 존의 `'pointerdown'`에서 시작해 이후는 `scene.input`의 전역 `'pointermove'`/`'pointerup'`으로 추적한다(빠르게 드래그해서 포인터가 히트존 밖으로 나가도 놓치지 않기 위해 - 객체 단위 이벤트였다면 거기서 끊겼을 것). 스크롤 위치는 `scrollUp`(0 = 맨 아래) 하나로 표현하고 `[0, cursorY - viewportHeight]`로 클램프한 뒤 `applyScrollPosition()`이 `messageContainer.y`에 반영한다. 입력창은 Phaser `DOMElement`(`scene.add.dom`)로 만든 실제 `<input>`. `ChatDialog`는 Firebase를 전혀 모른다 — 생성자로 `SendChatMessage`(`(characterId, message) => Promise<{text, mood, affinity}>`) 콜백과, 선택적으로 `onAffinityChanged?: (characterId, affinity) => void` 콜백을 주입받는다. `configure(characterId, partnerName)`로 이름/캐릭터를 기억하며 무드를 `"neutral"`로 초기화한다. 전송 시 `handleSend()`가 내 메시지를 즉시 버블로 추가하고 그 콜백을 `await`해서 응답 텍스트는 상대 메시지 버블로, 응답의 `mood`는 `setMood()`로 포트레이트 색 + 이름 옆 괄호에 반영하고, 응답의 `affinity`는 그대로 `onAffinityChanged`에 흘려보낸다(실패하면 안내 문구로 대체하고 무드/호감도는 그대로 둔다) — 호감도 값 자체를 어떻게 쓸지(예: 엔딩 트리거)는 이 클래스가 판단하지 않고 호출자(`GameManager`)에게 위임한다. 실제 콜백은 `GameManager`가 `GameManagerCallbacks.sendChatMessage`(→ `PhaserGame.tsx` → `src/lib/game/characterChat.ts` → Firebase Functions `chatWithCharacter` → Claude API, 응답의 `state.mood`/`state.affinity`를 `{text, mood, affinity}`로 매핑)로 연결한다 — 백엔드 쪽 흐름은 [`pages-and-backend.md`](./pages-and-backend.md) 5번 참고.
  - **내러티브(프롤로그/엔딩) 재생 모드**: 같은 `ChatDialog` 인스턴스를 그대로 재활용한다(별도 클래스를 안 만듦). `configureAsNarration(lines, onFinished, portrait?)`을 호출하면 `mode`가 `"chat"`→`"narration"`으로 바뀌면서 입력창(`inputDom`)과 전송 버튼(`sendButton`, 원래 생성자 지역변수였다가 이 기능 때문에 필드로 뺌)을 **이 메서드 안에서 직접** `setVisible(false)`한다 — `open()`이 다시 호출될 때(`parts.forEach`로 전부 보이게 한 뒤 `mode`를 보고 재차 숨김) 처리하는 것만으로는 부족한 경우가 있기 때문: 엔딩은 이미 `"chat"` 모드로 열려 대화 중이던 같은 인스턴스가 그 자리에서 `"narration"`으로 바뀌는 것이라, `uiStack`엔 이미 push돼 있어 `open()`이 다시 안 불린다. **포트레이트**(`portraitImage`)는 세 번째 인자 `portrait`(`{mood?}`) 유무로 갈린다 — 생략하면(프롤로그) 아직 캐릭터를 "만나기 전"일 수 있어서 계속 숨기고 상단 이름을 "프롤로그"로 고정하지만, 넘기면(엔딩) `showPortraitInNarration` 플래그가 켜져 초상화를 `mood`(기본 `"neutral"`)에 맞춰 실제로 보여준다. **어떤 캐릭터의 초상화인지는 이 인자로 새로 받지 않는다** — 직전 `configure(characterId, partnerName)`으로 이미 설정된 `characterId`/`partnerName`을 그대로 재사용한다(= 대화 도중 호감도가 임계값을 넘긴 바로 그 상대). 이 덕분에 캐릭터가 여러 명으로 늘어나도 `GameManager.playEnding()` 쪽에서 "누구의 엔딩인지" 하드코딩할 필요가 없다. 기존 메시지를 `clearMessages()`(`messageContainer.removeAll(true)` + 스크롤/타이핑 상태 초기화)로 비운 뒤 첫 줄을 보여준다.
    - **채팅 버블과 다른 렌더링**: 일반 채팅의 `addMessage()`(배경 박스가 있는 카카오톡식 버블)를 안 쓰고, `addNarrationLine()`이 배경 없는 순수 `Text` 오브젝트를 뷰포트 폭 그대로(패딩만 살짝) 좌측 정렬로 찍는다 — 지문(地文)처럼 보이게 하기 위함.
    - **타이핑 효과**: `addNarrationLine()`은 빈 문자열로 Text를 만든 뒤 `scene.time.addEvent({ delay: NARRATION_TYPE_DELAY_MS, repeat: text.length-1, callback })`로 한 글자씩 `setText()`를 갱신한다. 타이핑 도중 클릭/스페이스/엔터가 오면(`advanceNarration()`이 `isTyping`을 먼저 확인) 다음 줄로 넘기는 대신 `finishTypingLine()`으로 **즉시 전체 텍스트를 완성**한다 — 흔한 VN 관례(성급한 플레이어가 애니메이션을 건너뛸 수 있게).
    - 클릭은 전체 화면 오버레이(`overlay`, `.setInteractive()`로 새로 추가)와 메시지 뷰포트의 `messageScrollZone`(드래그 스크롤용으로 이미 있던 히트존, `pointerdown`에 얹어서 재사용) 두 곳 모두에서 받고, 스페이스/엔터는 `scene.input.keyboard`에 건 전역 `keydown-SPACE`/`keydown-ENTER` 리스너로 받는다(일반 채팅 모드에선 `advanceNarration()`이 `mode !== "narration"` 가드로 무시하고, 입력창에 포커스가 있을 땐 입력창 자체의 `keydown` 리스너가 `stopPropagation()`으로 이 전역 리스너까지 새는 걸 이미 막아준다).
    - 마지막 줄까지 다 보여준 뒤(`isTyping`도 끝난 상태) 한 번 더 넘기면 `finishNarration()`이 `onFinished` 콜백을 부르고(실제로 닫는 건 호출자 몫) `mode`를 `"chat"`으로 되돌린다. `blocksEscapeClose` getter가 `mode === "narration"`을 그대로 반환해서, 재생 중엔 `UIStack.handleEscape()`가 ESC를 무시한다.
    - **실제로 겪은 버그 — 프롤로그 이후 전송 버튼이 영구히 사라짐**: `sendButton`이 `open()`이 매번 다시 켜주는 `parts` 배열에 원래 빠져 있었다. Phaser 컨테이너는 자기 자신이 보이더라도 **자식의 `visible` 플래그를 개별적으로 존중**한다(`ContainerWebGLRenderer`가 각 자식마다 `child.willRender(camera)`를 따로 검사, `node_modules/phaser/src/gameobjects/container/ContainerWebGLRenderer.js`) — 그래서 부모 `container`가 다시 보이게 돼도 한 번 `sendButton.setVisible(false)`로 꺼둔 자식은 자동으로 복구되지 않는다. 프롤로그가 재생될 때 전송 버튼이 꺼진 뒤, 그 다음 실제 채팅을 열 때는 `parts.forEach(setVisible(true))`가 `sendButton`을 건드리지 않아 계속 안 보이는 상태로 남았다(입력창은 `inputDom`이 애초에 `parts`에 있어서 문제 없었음). `sendButton`을 `parts` 배열에 추가해 해결 — 이제 `open()`이 호출될 때마다 다른 UI 부품들과 함께 확실히 다시 보이게 리셋된다.
  - **프롤로그 트리거**: `GameManager.start()`가 `GameManagerCallbacks.showIntro`가 true일 때만 `playPrologue()`를 호출해 `src/game/data/prologue.json`(문자열 배열, 직접 작성한 짧은 도입부)을 `configureAsNarration`에 넘기고 `uiStack.push(chatDialog)`한다. `showIntro`는 `/title`의 "새 게임" 버튼이 `/game?save={id}&intro=1`로 이동할 때만 켜진다("이어하기"는 `intro` 파라미터가 없음) — `GameCanvas`(`src/app/game/page.tsx`)가 쿼리를 읽어 `PhaserGame`에 넘기고, `PhaserGame.tsx`는 마운트 시점 값을 그대로 `GameManagerCallbacks.showIntro`에 꽂는다(자세한 라우팅 흐름은 [`pages-and-backend.md`](./pages-and-backend.md) 1번 참고). 재생 중엔 다른 팝업과 동일하게 `uiStack.isOpen`이라 이동/상호작용이 막히고, 위 `blocksEscapeClose` 덕분에 ESC로 중간에 빠져나갈 수 없다.
  - **엔딩 트리거**: `GameManager`가 `ChatDialog` 생성 시 `onAffinityChanged` 콜백으로 `handleAffinityChanged(characterId, affinity)`를 꽂아둔다. 대화 응답마다(`ChatDialog.handleSend()`) 이 콜백이 불리고, 사서(`"librarian"`)의 `affinity`가 `ENDING_AFFINITY_THRESHOLD`(100) 이상이면 세션당 한 번만(`endingShown` 플래그, Firestore에 영속화하지 않는 가벼운 상태) `playEnding()`을 호출한다 — 정확한 "막 100을 넘은 시점" 감지가 아니라 단순 임계값 체크다. `playEnding()`은 `src/game/data/ending.json`(직접 작성한 6줄 엔딩 대사)을 `configureAsNarration(lines, onFinished, {mood:"affectionate"})`로 재생한다 — `characterId`/`partnerName`은 넘기지 않는데, 대화 도중(채팅창이 이미 `uiStack`에 열려 그 캐릭터로 `configure()`된 상태)에 트리거되므로 `ChatDialog`가 이미 기억하고 있는 상대를 그대로 쓰면 되기 때문이다(위 "내러티브 재생 모드" 항목 참고). 같은 이유로 별도 `uiStack.push()`도 필요 없이 열려 있던 채팅창을 그 자리에서 내러티브 모드로 전환한다.
- `DayHud` — 팝업이 아니라 좌상단에 항상 떠 있는 `Day {n}` 텍스트. `GameManager.advanceDay()`가 `goHome()`의 페이드 콜백 안에서 호출되어 `Day 0`부터 1씩 올라간다.
- `FadeOverlay` — 화면 전체를 덮는 검은 사각형 하나로 암전 연출을 담당(다른 팝업들처럼 재사용 인스턴스, `GameManager.start()`에서 하나만 생성). `playTransition(duration, onBlack, onComplete)`가 alpha를 0→1로 트윈해 완전히 까매지면 `onBlack` 콜백(그 사이에 실제 상태 변경, 예: `advanceDay()`)을 실행하고, 다시 1→0으로 트윈한 뒤 `onComplete`를 부른다. 카메라가 메인/UI로 나뉘어 있어 Phaser의 카메라 FX(`camera.fadeOut/fadeIn`)를 쓰면 한쪽만 어두워지므로, 대신 다른 UI들과 똑같이 uiCamera 전용으로 그려지는 사각형(`mainCamera.ignore()` 대상)을 직접 트윈하는 방식을 쓴다.
- `Button` — `ConfirmDialog`/`MenuPopup`/`ChatDialog`가 공유하는 버튼(사각형+텍스트, hover 시 배경/테두리/글자색 강조) 생성 헬퍼.

**Phaser 입력 관련 주의점(실제로 겪은 버그)**: `Button`의 배경 사각형은 반드시 자기 자신에게 `.setScrollFactor(0)`을 걸어야 한다. Phaser의 `InputManager.hitTest()`는 클릭 좌표를 계산할 때 **오브젝트 자기 자신의 `scrollFactorX/Y`만** 보고 부모 컨테이너의 `scrollFactor`는 무시한다(`node_modules/phaser/src/input/InputManager.js`). 우리 카메라는 플레이어를 계속 따라 스크롤되므로, 버튼이 속한 컨테이너에만 `scrollFactor(0)`을 걸고 버튼 자신에는 안 걸면 카메라가 원점에서 벗어나는 순간부터 클릭 판정 좌표가 실제 버튼 위치와 어긋나 호버/클릭이 전혀 먹지 않는다. 렌더링은(컨테이너 트랜스폼 덕분에) 정상으로 보이기 때문에 원인 파악이 까다롭다.

**Phaser 렌더링 관련 주의점(실제로 겪은 버그, 위 버그와 원인이 다름)**: `scrollFactor(0)`은 카메라의 **스크롤(팬)만** 취소하고 **줌은 취소하지 않는다** (`TransformMatrix.copyWithScrollFactorFrom` — 줌이 들어있는 a/b/c/d 성분은 scrollFactor와 무관하게 카메라 매트릭스에서 그대로 복사됨). 그래서 메인 카메라에 `setZoom(1.1)`을 걸어두면, `scrollFactor(0)`인 UI라도 화면 중심(카메라 zoom pivot)에서 먼 만큼 줌 배율에 비례해 밀려난다 — `ConfirmDialog`/`MenuPopup`처럼 정중앙(512,320)에 배치된 팝업은 우연히 변위가 0이라 멀쩡해 보였지만, 좌상단의 `DayHud`처럼 중심에서 먼 UI는 크게 잘려 보였다. 근본 해결책은 **UI 전용 카메라 분리**: `GameManager.setupCamera()`에서 게임 월드용 메인 카메라(줌 1.1, 플레이어 추적)와 별개로 `uiCamera`(줌 1, 스크롤 0)를 하나 더 만들고, `uiCamera.ignore(월드 오브젝트들)` / `mainCamera.ignore(UI 오브젝트들)`로 서로 겹치지 않게 나눠 그린다. 각 UI 클래스가 노출하는 `displayObject(s)` getter가 이 ignore 목록을 모으는 용도다. **주의**: `.ignore()`는 호출 시점의 자식만 재귀적으로 반영하므로, `ChatDialog`의 메시지 버블처럼 나중에 동적으로 생기는 오브젝트는 생성 시점에 직접 `this.scene.cameras.main.ignore(bubble)`을 호출해줘야 한다 — `GameManager.setupCamera()`의 일회성 호출로는 커버되지 않는다.

**Phaser 마스킹 관련 주의점(실제로 겪은 버그, 두 단계로 발견됨)**: `Phaser.GameObjects.Components.Mask#createGeometryMask()`로 만드는 `GeometryMask`는 **Canvas 렌더러 전용이고 WebGL에서는 아무 효과가 없다** — Phaser 소스 주석에 그대로 적혀 있다(`node_modules/phaser/src/gameobjects/components/Mask.js`: "This only works in the Canvas Renderer. In WebGL, use a Mask filter instead", `node_modules/phaser/src/display/mask/GeometryMask.js`도 동일). 이 프로젝트의 `config.ts`는 `type: Phaser.AUTO`라 대부분의 브라우저에서 WebGL로 뜨기 때문에, `messageContainer`에 걸었던 `GeometryMask`는 조용히 아무것도 가리지 못했고 채팅 버블이 스크롤 뷰포트 밖으로 그대로 삐져나왔다.

1차 시도로 **뷰포트 크기의 카메라를 하나 더 추가**해봤다 — 이미 이 프로젝트가 쓰던 다중 카메라 분리 패턴(main/ui)을 재사용하는 방식으로, 그 카메라만 `messageContainer`를 그리고 나머지 두 카메라는 그걸 `ignore()`하게 짰다. 클리핑 자체는 됐지만 **채팅 입력창(`inputDom`, `scene.add.dom`)이 통째로 사라지는 새 버그가 생겼다**. 원인은 Phaser의 DOM Element 공식 문서에 있었다(`node_modules/phaser/src/gameobjects/domelement/DOMElement.js`): "Note that you should only have DOM Elements in a Scene with a _single_ Camera. If you require multiple cameras, use parallel scenes to achieve this." DOM 엘리먼트는 카메라마다 한 번씩(`DOMElementCSSRenderer`) `style.display`/`style.transform`을 다시 계산해 **같은 `<input>` DOM 노드에 덮어쓰는데**, 그 카메라가 해당 오브젝트를 `ignore()`한 경우 `style.display = 'none'`을 써버린다. 세 카메라가 [main, ui, messages] 순서로 렌더링되면서 입력창을 `ignore()`하는 `messages` 카메라가 **가장 마지막에** 렌더링돼, 앞서 `ui` 카메라가 정상적으로 그려놓은 `display:block`을 지워버린 것 — 카메라를 부수적으로 추가할수록 이 경합이 재현되기 쉽다.

그래서 카메라 추가 대신 **WebGL Stencil**(`Phaser.GameObjects.Stencil`, `scene.add.stencil()`)로 다시 짰다 — 카메라 개수를 늘리지 않고 `uiCamera`의 한 번의 렌더 패스 안에서 클리핑한다(그래서 DOM 멀티카메라 문제 자체가 발생하지 않는다). 뷰포트 사각형 하나를 `stencilInvert: true`로 그리는 Stencil(`messageClipStart`)을 버블 그리기 **직전**에 두면, 그 사각형 바깥은 이후 그려지는 모든 것이 스텐실 테스트에 걸려 렌더링되지 않는다(반대로 안쪽은 정상 렌더링) — `stencilLayerMode: 'addLayer'`(기본값)와 반대로 "카드로 덮은 곳을 막는" 게 아니라 "덮지 않은 곳을 막는" 효과를 낸다. 문제는 이 스텐실 상태가 **같은 카메라 패스 안에서 이후 그려지는 모든 것에 계속 적용된다**는 점(프레임이 끝나야 초기화됨) — 그대로 두면 이후 렌더링되는 다른 UI(예: `MenuPopup`)까지 같은 사각형에 클리핑될 위험이 있다. 그래서 버블 그리기 **직후**에 `stencilLayerMode: 'clear'`인 Stencil(`messageClipEnd`)을 하나 더 둬서 스텐실 버퍼를 원상 복구한다. DOM 엘리먼트(`inputDom`)는 애초에 WebGL 스텐실 테스트의 영향을 받지 않는 별도 렌더링 경로(브라우저가 합성하는 실제 `<input>` HTML 엘리먼트)라 이 방식에서는 전혀 문제가 되지 않는다.

**교훈**: Phaser 4에서 DOM Element를 쓰는 씬은 카메라를 늘리는 리팩터링(클리핑, 별도 뷰 등 어떤 이유든)에 특히 취약하다 — 카메라를 추가하기 전에 씬에 DOM Element가 있는지부터 확인하고, 클리핑이 필요하면 카메라 대신 Stencil이나 Filter를 먼저 고려할 것.

`GameManager`는 매 프레임 ESC를 확인해 `uiStack.handleEscape(menuPopup)`을 호출하고, **`uiStack.isOpen`이면 플레이어 이동(`player.update`)과 상호작용(`interactionManager.update`)을 아예 건너뛴다** — 팝업이 떠 있는 동안 뒤에서 캐릭터가 움직이거나 다른 물체와 상호작용되는 걸 막는다. `ChatDialog`의 입력창은 `keydown`에서 `Escape`를 제외한 모든 키의 `stopPropagation()`을 호출해, 채팅 중 타이핑한 WASD/F 같은 글자가 Phaser의 전역 키보드 상태로 새서 캐릭터가 움직이거나 상호작용이 재발화되는 걸 막는다 (ESC는 그대로 올려보내 대화창이 정상적으로 닫히게 둔다).

**팝업을 하나 더 추가하려면**: `UIScreen`(open/close)을 구현하는 클래스를 만들고 `GameManager`에서 인스턴스를 하나 들고 있다가 필요할 때 `uiStack.push(그 인스턴스)`하면 된다. 스택/ESC 처리 쪽은 손댈 필요 없다. **DOM 엘리먼트(입력창 등)를 쓰려면** `config.ts`의 `dom: { createContainer: true }`가 켜져 있어야 `scene.add.dom()`이 실제로 화면에 나타난다.

## 9. 게임 흐름 (`GameManager.ts`)

```ts
enum GameFlowState { Loading, Playing }
```

`GameManager`의 생성자가 `GameManagerCallbacks`(`{ onExitToTitle, sendChatMessage }`)를 받는다 — Next.js 라우팅이나 Firebase Functions 호출처럼 Phaser 바깥 세계에 위임해야 하는 동작을 위한 통로다 (1번 참고).

`start()` 순서: ① `LibraryMap` 생성/렌더 → ② 입구 옆에 `PlayerController` 생성 → ③ `DayHud` 생성 → ④ `MessageBanner`/`ConfirmDialog`/`ChatDialog`/`MenuPopup`/`UIStack` 생성 → ⑤ `InteractionManager` 생성 → ⑥ ESC 키 등록 → ⑦ 카메라 바운드/추적 설정 → ⑧ 상태를 `Playing`으로 전환. `update()`는 `Playing` 상태일 때만 동작하며, ESC 처리 → (팝업 열려있으면 여기서 리턴) → `player.update()` → `interactionManager.update()` 순으로 실행한다. `destroy()`는 생성 역순으로 각 컴포넌트를 정리해 씬 재시작/이탈 시 메모리 누수를 막는다 (`MainScene`이 Phaser의 `SHUTDOWN` 이벤트에서 호출).

지금은 상태가 두 단계뿐이지만, 이후 "대화 중", "일시정지" 같은 상태를 추가하고 `update()`에서 분기하면 씬 코드를 건드리지 않고 게임 흐름을 확장할 수 있다.

## 10. 조작

- **WASD** — 이동 (화면 기준 상/하/좌/우, 6번 표 참고)
- **F** — 근처 상호작용 물체와 상호작용 (입구/카운터/열람석)
- **ESC** — 열려있는 팝업/대화창 닫기, 없으면 메뉴 열기
- **채팅창 안에서 Enter** — 메시지 전송 (전송 버튼과 동일)
- **` (백틱, 테스트용)** — 실제 대화 없이 사서 호감도가 100이 된 것처럼 `handleAffinityChanged("librarian", 100)`을 직접 호출한다(`GameManager.debugTriggerEnding()`) — 엔딩을 바로 재생하는 게 아니라 실제 대화에서 임계값을 넘었을 때와 동일한 트리거 경로(`endingShown` 가드 포함, 한 세션에 한 번만 재생)를 타므로 눌러도 두 번째부턴 반응이 없는 게 정상이다. 다른 팝업이 안 열려있으면 사서 채팅창을 새로 열고 그 위에 엔딩을 띄운다. 릴리스 전에 제거하거나 디버그 빌드 전용으로 가드할 것.

## 11. 확장 시 참고

- 방 크기/구조 변경 → `constants.ts` (`GRID_SIZE`) + `world/LibraryMap.ts` (`LAYOUT`)
- 이동 속도/상호작용 거리 튜닝 → `constants.ts`
- 실제 아트로 교체 → `world/textures.ts`만 교체 (다른 코드는 텍스처 키만 참조하므로 영향 없음)
- 새 상호작용 물체 → 7번, 새 팝업 → 8번 참고
- 메뉴 항목(저장/로드/설정) 실제 동작 연결 → `GameManager.handleMenuSelect()`. 저장/로드는 `src/lib/game/save.ts`(Firestore) 쪽과 연결하면 되고, 설정은 `src/lib/game/save.ts`의 `loadSettings`/`writeSettings`와 연결하면 된다 (`종료`는 이미 `/title`로 이동하도록 연결되어 있음).
- 새 캐릭터와의 채팅 → `Interactable`이 `{kind:"chat", characterId, partnerName}`을 반환하도록 만들고, 백엔드(`functions/src/characters/registry.ts`)에 같은 `characterId`로 `CharacterDefinition`을 등록하면 된다. `ChatDialog`/`GameManager` 쪽은 손댈 필요 없음 (백엔드 쪽 자세한 구조는 [`pages-and-backend.md`](./pages-and-backend.md) 5번 참고).
- 메뉴 항목(저장/로드/설정) 실제 동작 연결 → `GameManager.handleMenuSelect()`. 저장/로드는 `src/lib/game/save.ts`(Firestore) 쪽과 연결하면 되고, 설정은 `loadSettings`/`writeSettings`와 연결하면 된다 (`종료`는 이미 연결되어 있음).
- 세이브 데이터 연동 → `saveId`는 이미 `/game?save={id}` → `PhaserGame` → `GameManager`까지 흘러오고 있다(캐릭터 챗이 이걸로 세이브별 호감도를 구분함). 다만 `PlayerModel` 시작 위치나 `progress` 자체를 그 `saveId`로 복원/저장하는 로직은 아직 없다 ([`pages-and-backend.md`](./pages-and-backend.md) 8번 참고).
