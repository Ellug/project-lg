import Phaser from "phaser";
import { GameManager, type GameManagerCallbacks } from "../GameManager";
import {
  CHARACTER_SPRITE_IDS,
  CHARACTER_WALK_ASSET_DIRECTIONS,
  CHARACTER_WALK_IDS,
  characterSpriteAssetPath,
  characterSpriteTextureKey,
  characterWalkAssetPath,
  characterWalkTextureKey,
} from "../world/characterSpriteAssets";
import { PORTRAIT_CHARACTER_IDS, portraitAssetPath, portraitTextureKey } from "../world/portraitAssets";

export class MainScene extends Phaser.Scene {
  private gameManager!: GameManager;
  private readonly callbacks: GameManagerCallbacks;

  constructor(callbacks: GameManagerCallbacks) {
    super("MainScene");
    this.callbacks = callbacks;
  }

  preload() {
    // 파일이 없으면 개별적으로 404가 나고 해당 키만 비어있게 된다(전체 로드는 안 깨짐) -
    // textures.ts가 이 경우 절차적 플레이스홀더로 대체한다.
    for (const characterId of PORTRAIT_CHARACTER_IDS) {
      this.load.image(portraitTextureKey(characterId), portraitAssetPath(characterId));
    }
    for (const characterId of CHARACTER_SPRITE_IDS) {
      this.load.image(characterSpriteTextureKey(characterId), characterSpriteAssetPath(characterId));
    }
    // 걷기 시트는 프레임 크기를 미리 몰라도 되게 일단 통짜 이미지로만 로드해둔다 - 실제
    // 프레임 슬라이싱은 로드가 끝난 뒤 characterAnimations.ts의 ensureWalkAnimation()이 한다.
    // 방향별로 파일이 따로 있고(오른쪽만 있어도 됨 - 없는 방향은 가까운 방향으로 대체됨),
    // 없는 파일은 그 키만 개별적으로 404날 뿐 전체 로드는 안 깨진다.
    for (const characterId of CHARACTER_WALK_IDS) {
      for (const direction of CHARACTER_WALK_ASSET_DIRECTIONS) {
        this.load.image(
          characterWalkTextureKey(characterId, direction),
          characterWalkAssetPath(characterId, direction)
        );
      }
    }
  }

  create() {
    this.cameras.main.setBackgroundColor("#1b1712");

    this.gameManager = new GameManager(this, this.callbacks);
    this.gameManager.start();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameManager.destroy();
    });
  }

  update(time: number, delta: number) {
    this.gameManager.update(time, delta);
  }
}
