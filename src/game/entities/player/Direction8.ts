// Phaser에 의존하지 않는 순수 방향 계산. WASD는 화면(카메라) 기준으로 움직이므로, 방향도
// 화면 기준 8방향으로 표현한다 - GameManager/PlayerController가 이미 계산해두는 화면 성분
// (screenX = dx-dy, screenY = dx+dy)을 그대로 받아 분류하기만 한다.
export type Direction8 =
  | "up"
  | "down"
  | "left"
  | "right"
  | "up-left"
  | "up-right"
  | "down-left"
  | "down-right";

export const ALL_DIRECTIONS8: readonly Direction8[] = [
  "up",
  "down",
  "left",
  "right",
  "up-left",
  "up-right",
  "down-left",
  "down-right",
];

// dx/dy는 그리드 벡터(대각선 이동 시 두 축이 동시에 채워짐). WASD 키 조합상 나올 수 있는
// 값들은 축별로 상쇄된 뒤 조합되기 때문에, screenX/screenY의 부호만으로 8방향이 깔끔하게
// 갈린다(각도 계산 불필요).
export function computeDirection8(dx: number, dy: number): Direction8 | null {
  const screenX = dx - dy;
  const screenY = dx + dy;

  if (screenX === 0 && screenY === 0) return null;
  if (screenX === 0) return screenY < 0 ? "up" : "down";
  if (screenY === 0) return screenX < 0 ? "left" : "right";
  if (screenX > 0) return screenY < 0 ? "up-right" : "down-right";
  return screenY < 0 ? "up-left" : "down-left";
}
