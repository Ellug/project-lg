import type { Direction8 } from "../entities/player/Direction8";

// 게임 필드(도서관 맵)에 배치하는 SD(2등신) 캐릭터 스프라이트 에셋 규칙. NPC(사서)뿐 아니라
// 플레이어 캐릭터도 같은 방식을 쓴다(PlayerView.ts 참고). portraitAssets.ts와 같은 패턴이다:
// MainScene.preload()가 이 목록으로 실제 이미지를 로드 시도하고, textures.ts의 절차적
// 플레이스홀더와 LibraryMap/PlayerView의 텍스처 조회가 전부 같은 키 공식을 써서, "실제 파일이
// 있으면 그걸 쓰고 없으면 플레이스홀더로 대체"가 키 충돌 없이 자동으로 성립한다.
//
// 채팅 초상화(portraitAssets.ts)와 달리 이 스프라이트는 정사각형일 필요가 없다 - 원본 비율
// 그대로, 높이가 CHARACTER_SPRITE_HEIGHT(96px, 기존 플레이스홀더 스프라이트와 같은 높이)가
// 되도록 폭을 비례해서 자동으로 리사이즈해 배치한다. 그래야 원본 이미지가 정사각형이든 세로로
// 길든 찌그러지지 않는다.
//
// 새 캐릭터(또는 플레이어)의 필드 스프라이트를 추가/교체하려면:
//   1. public/game/characters/{characterId}.png 를 넣는다(알파 배경 권장). 플레이어는 "player".
//   2. 아직 목록에 없다면 아래 CHARACTER_SPRITE_IDS 배열에 그 characterId를 추가한다.
// 파일이 아직 없어도 게임은 깨지지 않는다 - textures.ts가 절차적 플레이스홀더로 대체한다.

export const CHARACTER_SPRITE_IDS = ["librarian", "player"] as const;

export const CHARACTER_SPRITE_HEIGHT = 96;

export function characterSpriteTextureKey(characterId: string): string {
  return `character-${characterId}`;
}

export function characterSpriteAssetPath(characterId: string): string {
  return `/game/characters/${characterId}.png`;
}

// 걷기 애니메이션 시트 규칙(선택 사항 - 없으면 정지 이미지만 쓰고 그 방향은 애니메이션이
// 재생 안 됨). public/game/characters/{characterId}-walk-{direction}.png: 가로로 한 줄,
// 동일한 폭의 프레임 CHARACTER_WALK_FRAME_COUNT개를 좌->우로 나란히 배치한 스프라이트시트
// (idle 프레임은 이 시트에 넣지 않는다 - idle은 계속 위의 정지 이미지를 쓴다). 정확한 프레임
// 픽셀 크기는 몰라도 된다 - 실제 로드된 시트의 전체 너비를 프레임 수로 나눠서
// characterAnimations.ts가 알아서 자른다. 프레임 수가 4가 아니면 이 상수만 바꾸면 된다.
export const CHARACTER_WALK_FRAME_COUNT = 4;

// 걷기 시트가 있는 캐릭터 id 목록. 아직은 플레이어만 움직인다.
export const CHARACTER_WALK_IDS = ["player"] as const;

// 실제로 "그려서" 준비하는 방향 5가지 - 나머지 3방향(좌/좌상/좌하)은 이 중 하나를 좌우
// 반전(flipX)해서 재사용한다(사람 걸음걸이는 좌우 대칭이라 절반만 그리면 충분하다는
// 미연시/isometric 게임의 흔한 관례). up/down은 그 자체로 좌우 대칭이라 반전이 필요 없다.
export type WalkAssetDirection = "right" | "up-right" | "down-right" | "up" | "down";

export const CHARACTER_WALK_ASSET_DIRECTIONS: readonly WalkAssetDirection[] = [
  "right",
  "up-right",
  "down-right",
  "up",
  "down",
];

export function characterWalkTextureKey(characterId: string, direction: WalkAssetDirection): string {
  return `character-${characterId}-walk-${direction}`;
}

export function characterWalkAssetPath(characterId: string, direction: WalkAssetDirection): string {
  return `/game/characters/${characterId}-walk-${direction}.png`;
}

export function walkAnimationKey(characterId: string, direction: WalkAssetDirection): string {
  return `${characterId}-walk-${direction}`;
}

// 8방향 이동 방향(Direction8) -> 실제로 재생할 에셋 방향 + 반전 여부.
// assetChain은 우선순위 목록이다: 앞의 방향 시트가 아직 없으면 다음 것을 시도하고, "right"는
// 항상 체인의 마지막 안전망이다(가장 먼저 확보되는 방향이라고 가정). 예를 들어 "up" 전용
// 시트가 아직 없으면 "up-right"로, 그것도 없으면 "right"로 대체해서 최소한 정지해있지 않고
// 뭔가는 재생되게 한다.
export const DIRECTION8_WALK_CONFIG: Record<
  Direction8,
  { flipX: boolean; assetChain: readonly WalkAssetDirection[] }
> = {
  right: { flipX: false, assetChain: ["right"] },
  left: { flipX: true, assetChain: ["right"] },
  "up-right": { flipX: false, assetChain: ["up-right", "right"] },
  "up-left": { flipX: true, assetChain: ["up-right", "right"] },
  "down-right": { flipX: false, assetChain: ["down-right", "right"] },
  "down-left": { flipX: true, assetChain: ["down-right", "right"] },
  up: { flipX: false, assetChain: ["up", "up-right", "right"] },
  down: { flipX: false, assetChain: ["down", "down-right", "right"] },
};
