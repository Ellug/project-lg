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

## 2. 책임 분리 구조

```
src/game/
  constants.ts              # 타일 크기, 그리드 크기, 이동 속도, 상호작용 거리 등 상수
  utils/iso.ts               # 그리드 <-> 화면 좌표 변환, 깊이 정렬 키
  GameManager.ts             # 맵/플레이어/상호작용 생성 및 게임 흐름(Loading -> Playing) 통제
  scenes/MainScene.ts        # Phaser.Scene. create/update를 GameManager에 위임하는 얇은 진입점
  world/
    textures.ts               # Graphics로 절차적 텍스처 생성 (바닥/책장/책상/의자/카운터/캐릭터)
    LibraryMap.ts              # 도서관 그리드 레이아웃, 충돌 판정, 타일 렌더링
  entities/player/
    PlayerModel.ts             # Phaser 비의존 순수 상태 (좌표, facing)
    PlayerView.ts               # Model -> 화면 반영만 (입력/로직 모름)
    PlayerController.ts         # WASD 입력 -> Model 갱신 -> View 동기화, 충돌은 맵에 위임 (MVC)
  interaction/
    Interactable.ts             # 상호작용 물체 공통 인터페이스
    EntranceInteractable.ts     # 입구 구현체
    CounterInteractable.ts      # 사서 카운터 구현체
    StudyDeskInteractable.ts    # 열람석(책상) 구현체
    InteractionManager.ts       # 근접 판정 + 프롬프트 표시 + F 입력 처리
  ui/
    MessageBanner.ts            # 화면 하단 고정 상호작용 결과 배너 (카메라 스크롤 무관)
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
- `depthForGrid(gx, gy) = gx + gy` — 화가 알고리즘(painter's algorithm)용 정렬 키. 값이 클수록 화면 앞쪽이라 나중에(위에) 그려야 한다. 같은 칸의 바닥과 그 위 오브젝트(책장/책상/카운터)는 `depth`와 `depth+0.5`로 살짝 띄워 같은 칸 안에서도 바닥이 아래에 깔리게 한다.
- `blockOriginY(height)` — 타일 크기(`TILE_HEIGHT`) + 오브젝트 높이(`height`)로 구성된 텍스처 캔버스를, 바닥 타일과 같은 그리드 기준점에 정렬하기 위한 `origin.y` 비율 계산. 오브젝트 이미지를 배치할 때 `image.setOrigin(0.5, blockOriginY(height))`로 쓰면 바닥 타일과 동일한 `gridToScreen()` 좌표에 놓아도 밑면이 정확히 타일 위에 붙는다.

## 4. 텍스처 생성 (`world/textures.ts`)

**실제 이미지 에셋이 아니라 Phaser Graphics로 절차적으로 그려서 텍스처를 굽는다** (이미지 생성 API가 아직 연결되어 있지 않음). `generateLibraryTextures(scene)`가 씬 생성 시 한 번 호출되며, 이미 생성돼 있으면(`scene.textures.exists("tile-floor-a")`) 다시 굽지 않는다.

- `drawFloorDiamond` — 바닥 타일(마름모) 채우기.
- `drawIsoBlock(g, originX, originY, height, colors)` — 윗면/좌측면/우측면 3면을 가진 아이소 블록(책장/책상/카운터의 몸체)을 그리는 공용 함수. `{ baseRight, baseBottom, topRight, topBottom }`을 반환해 부가 장식(책, 소품)을 붙일 때 재사용한다.
- `fillFaceBand(g, face, s0, s1, t0, t1, color)` — `drawIsoBlock`이 그린 오른쪽 면(기울어진 평행사변형) 안에서 가로 비율(s)·세로 비율(t) 구간만 **같은 기울기로** 잘라 채운다. 책장의 책 줄무늬처럼, 이미 기울어진 블록 면 위에 장식을 얹을 때는 `fillRect`(축에 맞는 사각형)를 쓰면 기울기가 어긋나 따로 노는 것처럼 보이므로 반드시 이 함수를 사용한다.
- 생성되는 텍스처 키: `tile-floor-a` / `tile-floor-b`(체크무늬 바닥), `tile-entrance`(입구 매트), `bookshelf`, `desk`, `chair`, `counter`, `player`, `librarian`.

새 오브젝트 텍스처를 추가할 때: ① `drawIsoBlock`으로 몸체를 그리고 반환된 면 좌표로 장식을 얹은 뒤 ② `g.generateTexture(key, width, height)`로 굽는다. 실제 생성 이미지로 교체하고 싶다면 이 파일만 갈아끼우면 된다(다른 코드는 텍스처 키만 참조).

## 5. 맵 (`world/LibraryMap.ts`)

- `LAYOUT`: 12x12 문자 그리드. `B`=책장(뒷벽), `D`=열람석(책상), `C`=사서 카운터, `.`=바닥, `E`=입구.
- `gx=0` 열과 `gy=0` 행에만 책장을 둬서 뒷벽 두 면만 막힌 "디오라마"형 방을 만든다(오른쪽·앞쪽은 개방). 입구는 화면상 가장 왼쪽 지점인 `(gx=0, gy=GRID_SIZE-1)`.
- `render()` — 모든 칸에 바닥을 깔고, `D`/`C` 칸에는 책상+의자 또는 카운터+사서 NPC를 겹쳐 그린다. 의자/사서는 각각 책상/카운터 이미지의 화면 좌표에 픽셀 오프셋을 더해 별도 이미지로 배치.
- `isWalkable(gx, gy)` — `Math.round`로 가장 가까운 칸을 찾아 `.`/`E`인지 확인 (단순 반올림 기반 충돌, 정밀한 AABB는 아님).
- `entrance` / `counters` / `studyDesks` — 레이아웃에서 해당 문자의 좌표를 찾아 반환. `GameManager`가 이 좌표로 `Interactable` 구현체들을 생성한다.
- `screenBounds` — 그리드 네 모서리의 화면 좌표로 카메라 이동 범위를 계산 (뒷벽 책장이 위로 튀어나오는 만큼 위쪽에 여유를 더 둠).

맵 크기를 바꾸려면 `constants.ts`의 `GRID_SIZE`와 `LAYOUT` 문자열 배열(각 행 길이가 `GRID_SIZE`와 정확히 같아야 함)만 수정하면 된다.

## 6. 플레이어 MVC (`entities/player`)

- **Model** (`PlayerModel.ts`) — Phaser에 의존하지 않는 순수 상태: `x`, `y`(그리드 좌표, 연속값), `facing`("left"/"right"), `isMoving`.
- **View** (`PlayerView.ts`) — Model을 받아 화면에 반영만 한다. `gridToScreen`으로 위치 변환, `depthForGrid`로 깊이 설정, `facing`에 따라 좌우 반전. 입력이나 이동 로직은 모른다.
- **Controller** (`PlayerController.ts`) — WASD 입력을 읽고 Model을 갱신한 뒤 View를 동기화한다. 이동 가능 여부는 생성자에서 주입받은 `canMoveTo(gx, gy)` 콜백(=`LibraryMap.isWalkable`)에 위임해 맵 구현과 분리되어 있다.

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
interface Interactable {
  readonly gx: number;
  readonly gy: number;
  readonly label: string;
  interact(): string; // 상호작용 시 보여줄 메시지를 반환
}
```

- `EntranceInteractable` — 고정 안내 메시지.
- `CounterInteractable` — 호출할 때마다 순환하는 사서 대사 3종.
- `StudyDeskInteractable` — 앉기/일어나기 토글, 상태에 따라 다른 메시지.
- `InteractionManager` — 매 프레임 플레이어와 가장 가까운 `Interactable`을 찾아(`INTERACT_RANGE` 이내) 그 위에 `"F  {label}"` 프롬프트를 띄우고, F 키를 누르면(`Phaser.Input.Keyboard.JustDown`) `interact()`를 호출해 결과를 콜백으로 넘긴다. **구체 타입을 몰라도 되게** `Interactable` 인터페이스에만 의존한다.
- `MessageBanner` — `InteractionManager`의 콜백을 받아 화면 하단(카메라 `setScrollFactor(0)`)에 제목+메시지를 3.2초간 띄운다.

`GameManager.buildInteractables()`가 조립 지점: `LibraryMap`에서 `entrance`/`counters`/`studyDesks` 좌표를 읽어 각 구현체를 생성하고 배열로 모아 `InteractionManager`에 전달한다.

**새 상호작용 물체를 추가하려면**: `Interactable`을 구현하는 클래스를 하나 만들고, `GameManager.buildInteractables()`에서 좌표와 함께 배열에 추가하면 된다. `InteractionManager`나 `MessageBanner`는 수정할 필요 없다.

## 8. 게임 흐름 (`GameManager.ts`)

```ts
enum GameFlowState { Loading, Playing }
```

`start()` 순서: ① `LibraryMap` 생성/렌더 → ② 입구 옆에 `PlayerController` 생성 → ③ `MessageBanner` + `InteractionManager` 생성 → ④ 카메라 바운드/추적 설정 → ⑤ 상태를 `Playing`으로 전환. `update()`는 `Playing` 상태일 때만 `player.update()`와 `interactionManager.update()`를 호출한다. `destroy()`는 생성 역순으로 각 컴포넌트를 정리해 씬 재시작/이탈 시 메모리 누수를 막는다 (`MainScene`이 Phaser의 `SHUTDOWN` 이벤트에서 호출).

지금은 상태가 두 단계뿐이지만, 이후 "대화 중", "일시정지" 같은 상태를 추가하고 `update()`에서 분기하면 씬 코드를 건드리지 않고 게임 흐름을 확장할 수 있다.

## 9. 조작

- **WASD** — 이동 (화면 기준 상/하/좌/우, 위 표 참고)
- **F** — 근처 상호작용 물체와 상호작용 (입구/카운터/열람석)

## 10. 확장 시 참고

- 방 크기/구조 변경 → `constants.ts` (`GRID_SIZE`) + `world/LibraryMap.ts` (`LAYOUT`)
- 이동 속도/상호작용 거리 튜닝 → `constants.ts`
- 실제 아트로 교체 → `world/textures.ts`만 교체 (다른 코드는 텍스처 키만 참조하므로 영향 없음)
- 세이브 데이터 연동 → `/game` 페이지의 `save` 쿼리 파라미터를 `GameManager.start()`에 전달해 `PlayerModel` 시작 위치나 `progress`를 복원하는 지점부터 시작하면 된다 (아직 미구현, [`pages-and-backend.md`](./pages-and-backend.md) 7번 참고).
