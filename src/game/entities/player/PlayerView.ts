import Phaser from "phaser";
import { depthForGrid, gridToScreen } from "../../utils/iso";
import type { PlayerModel } from "./PlayerModel";

// Model 상태를 화면에 반영하기만 하는 View. 입력이나 게임 로직은 모른다.
export class PlayerView {
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, model: PlayerModel) {
    this.sprite = scene.add.image(0, 0, "player").setOrigin(0.5, 1);
    this.sync(model);
  }

  sync(model: PlayerModel) {
    const { x, y } = gridToScreen(model.x, model.y);
    this.sprite.setPosition(x, y);
    this.sprite.setDepth(depthForGrid(model.x, model.y) + 0.5);
    this.sprite.setFlipX(model.facing === "left");
  }

  destroy() {
    this.sprite.destroy();
  }
}
