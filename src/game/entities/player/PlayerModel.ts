export type FacingSide = "left" | "right";

// Phaser에 의존하지 않는 순수 상태(Model). 그리드 좌표 기준 위치만 들고 있는다.
export class PlayerModel {
  x: number;
  y: number;
  facing: FacingSide = "right";
  isMoving = false;

  constructor(startX: number, startY: number) {
    this.x = startX;
    this.y = startY;
  }

  setPosition(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
}
