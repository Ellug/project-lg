import Phaser from "phaser";
import {
  CHARACTER_WALK_FRAME_COUNT,
  characterWalkTextureKey,
  walkAnimationKey,
  type WalkAssetDirection,
} from "./characterSpriteAssets";

// public/game/characters/{characterId}-walk-{direction}.png가 로드되어 있으면 그 시트를
// 프레임으로 잘라 걷기 애니메이션을 등록하고, 재생에 쓸 애니메이션 키를 돌려준다. 시트가
// 아직 없으면(파일을 안 넣었거나 로드가 404났으면) null을 돌려주고, 호출한 쪽은 다른 방향으로
// 대체하거나(DIRECTION8_WALK_CONFIG의 assetChain) 정지 이미지만 쓰면 된다.
export function ensureWalkAnimation(
  scene: Phaser.Scene,
  characterId: string,
  direction: WalkAssetDirection
): string | null {
  const sheetKey = characterWalkTextureKey(characterId, direction);
  if (!scene.textures.exists(sheetKey)) return null;

  const animKey = walkAnimationKey(characterId, direction);
  if (scene.anims.exists(animKey)) return animKey;

  // 시트의 정확한 프레임 크기를 몰라도 되게, 로드된 실제 너비를 프레임 수로 나눠서 자른다
  // (가로 한 줄, 동일한 폭의 프레임이 나란히 배치돼 있다고 가정).
  const texture = scene.textures.get(sheetKey);
  const source = texture.getSourceImage();
  const frameWidth = source.width / CHARACTER_WALK_FRAME_COUNT;
  const frameHeight = source.height;

  for (let i = 0; i < CHARACTER_WALK_FRAME_COUNT; i++) {
    texture.add(i, 0, i * frameWidth, 0, frameWidth, frameHeight);
  }

  scene.anims.create({
    key: animKey,
    frames: scene.anims.generateFrameNumbers(sheetKey, { start: 0, end: CHARACTER_WALK_FRAME_COUNT - 1 }),
    // 4프레임 걷기 사이클을 8fps로 돌리면(프레임당 125ms) PLAYER_SPEED 기준으로 포즈 하나당
    // 화면상 20px 이상 건너뛰어서, 위치는 매끄럽게(60fps) 움직이는데 다리 포즈만 뚝뚝 끊겨
    // 보인다(버벅이는 것처럼 느껴지는 원인). 12fps로 올려 포즈 전환 간격을 좁힌다.
    frameRate: 12,
    repeat: -1,
  });

  return animKey;
}
