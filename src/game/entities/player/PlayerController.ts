import Phaser from "phaser";
import { PLAYER_SPEED } from "../../constants";
import { PlayerModel } from "./PlayerModel";
import { PlayerView } from "./PlayerView";

type WasdKeys = {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
};

// WASD 입력을 읽어 Model을 갱신하고, 그 결과를 View에 반영시키는 Controller.
// 이동 가능 여부는 맵 쪽 판정 함수(canMoveTo)에 위임해 맵 구현과 분리한다.
export class PlayerController {
  private readonly model: PlayerModel;
  private readonly view: PlayerView;
  private readonly keys: WasdKeys;
  private readonly canMoveTo: (gx: number, gy: number) => boolean;

  constructor(
    scene: Phaser.Scene,
    startX: number,
    startY: number,
    canMoveTo: (gx: number, gy: number) => boolean
  ) {
    this.model = new PlayerModel(startX, startY);
    this.view = new PlayerView(scene, this.model);
    this.canMoveTo = canMoveTo;
    this.keys = scene.input.keyboard!.addKeys("W,A,S,D") as unknown as WasdKeys;
  }

  get displayObject(): Phaser.GameObjects.Image {
    return this.view.sprite;
  }

  get gridPosition(): { x: number; y: number } {
    return { x: this.model.x, y: this.model.y };
  }

  update(deltaSeconds: number) {
    // WASD는 그리드 축이 아니라 "화면(카메라) 기준" 상/좌/하/우로 움직여야 하므로,
    // 각 키를 화면 방향에 대응하는 그리드 벡터로 변환한다.
    // screenX = (gx-gy)*k, screenY = (gx+gy)*k 이므로,
    // 화면 위(-Y)로 가려면 gx,gy를 함께 감소, 화면 오른쪽(+X)으로 가려면 gx 증가·gy 감소해야 한다.
    // W(위)=(-1,-1)  A(왼쪽)=(-1,+1)  S(아래)=(+1,+1)  D(오른쪽)=(+1,-1)
    let dx = 0;
    let dy = 0;

    if (this.keys.W.isDown) {
      dx -= 1;
      dy -= 1;
    }
    if (this.keys.S.isDown) {
      dx += 1;
      dy += 1;
    }
    if (this.keys.A.isDown) {
      dx -= 1;
      dy += 1;
    }
    if (this.keys.D.isDown) {
      dx += 1;
      dy -= 1;
    }

    const moving = dx !== 0 || dy !== 0;
    this.model.isMoving = moving;

    if (moving) {
      const length = Math.hypot(dx, dy);
      const stepX = (dx / length) * PLAYER_SPEED * deltaSeconds;
      const stepY = (dy / length) * PLAYER_SPEED * deltaSeconds;

      // 축별로 나눠 이동 시도 -> 벽에 대각선으로 부딪혀도 미끄러지듯 이동
      this.tryMove(stepX, 0);
      this.tryMove(0, stepY);

      // 화면상 좌우 성분(dx-dy)이 있을 때만 좌우 반전을 갱신 (순수 상/하 이동 중엔 유지)
      const screenDx = dx - dy;
      if (screenDx !== 0) {
        this.model.facing = screenDx < 0 ? "left" : "right";
      }
    }

    this.view.sync(this.model);
  }

  private tryMove(stepX: number, stepY: number) {
    const nextX = this.model.x + stepX;
    const nextY = this.model.y + stepY;
    if (this.canMoveTo(nextX, nextY)) {
      this.model.setPosition(nextX, nextY);
    }
  }

  destroy() {
    this.view.destroy();
  }
}
