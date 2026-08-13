import Phaser from "phaser";
import { ensureWalkAnimation } from "../../world/characterAnimations";
import {
  CHARACTER_SPRITE_HEIGHT,
  characterSpriteTextureKey,
  DIRECTION8_WALK_CONFIG,
} from "../../world/characterSpriteAssets";
import { depthForGrid, gridToScreen } from "../../utils/iso";
import { ALL_DIRECTIONS8, type Direction8 } from "./Direction8";
import type { PlayerModel } from "./PlayerModel";

const IDLE_TEXTURE_KEY = characterSpriteTextureKey("player");
// 다른 오브젝트(타일/책상 등)에 비해 플레이어가 작아 보여서, 기준 높이(CHARACTER_SPRITE_HEIGHT)
// 위에 추가로 곱하는 배율. 사서 NPC 등 다른 캐릭터에는 영향 없음 - 플레이어만 키운다.
const PLAYER_SCALE_MULTIPLIER = 1.3;

interface ResolvedDirection {
  animKey: string | null;
  flipX: boolean;
}

// Model 상태를 화면에 반영하기만 하는 View. 입력이나 게임 로직은 모른다.
export class PlayerView {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly resolvedDirections: Record<Direction8, ResolvedDirection>;

  constructor(scene: Phaser.Scene, model: PlayerModel) {
    this.sprite = scene.add.sprite(0, 0, IDLE_TEXTURE_KEY).setOrigin(0.5, 1);

    // 8방향 각각에 대해, DIRECTION8_WALK_CONFIG의 assetChain을 앞에서부터 시도해 실제로
    // 로드되어 있는 첫 방향 시트를 찾아둔다("right"가 항상 체인의 마지막 안전망). 시트가
    // 하나도 없으면(아직 아무 방향도 안 만든 상태) animKey는 null - 정지 이미지만 쓰게 된다.
    this.resolvedDirections = {} as Record<Direction8, ResolvedDirection>;
    for (const direction of ALL_DIRECTIONS8) {
      const config = DIRECTION8_WALK_CONFIG[direction];
      let animKey: string | null = null;
      for (const assetDirection of config.assetChain) {
        animKey = ensureWalkAnimation(scene, "player", assetDirection);
        if (animKey) break;
      }
      this.resolvedDirections[direction] = { animKey, flipX: config.flipX };
    }

    this.applySpriteScale();
    this.sync(model);
  }

  sync(model: PlayerModel) {
    const { x, y } = gridToScreen(model.x, model.y);
    this.sprite.setPosition(x, y);
    this.sprite.setDepth(depthForGrid(model.x, model.y) + 0.5);

    const { animKey, flipX } = this.resolvedDirections[model.direction];
    this.sprite.setFlipX(flipX);

    if (model.isMoving && animKey) {
      this.sprite.play(animKey, true);
    } else if (this.sprite.anims.isPlaying) {
      this.sprite.anims.stop();
      this.sprite.setTexture(IDLE_TEXTURE_KEY);
    }

    // idle 텍스처와 걷기 시트 프레임은 원본 해상도가 서로 다를 수 있어서(예: 업로드한 idle
    // 이미지와 384x1024 걷기 프레임), 프레임이 바뀔 때마다 세로 높이 기준으로 다시 맞춘다.
    this.applySpriteScale();
  }

  private applySpriteScale() {
    const scale = (CHARACTER_SPRITE_HEIGHT / this.sprite.frame.height) * PLAYER_SCALE_MULTIPLIER;
    this.sprite.setScale(scale);
  }

  destroy() {
    this.sprite.destroy();
  }
}
