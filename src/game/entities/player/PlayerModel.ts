import type { Direction8 } from "./Direction8";

// Phaser에 의존하지 않는 순수 상태(Model). 그리드 좌표 기준 위치만 들고 있는다.
export class PlayerModel {
  x: number;
  y: number;
  // 마지막으로 실제 이동했던 8방향. 정지 중에도 유지해서(안 움직일 땐 안 바뀜) 캐릭터가
  // 마지막으로 보던 방향을 그대로 바라보게 한다.
  direction: Direction8 = "right";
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
