import { TILE_HEIGHT, TILE_WIDTH } from "../constants";

// 그리드 좌표(gx, gy) <-> 화면 좌표 변환.
// gx 증가: 화면 우하단 방향, gy 증가: 화면 좌하단 방향으로 이동한다.
export function gridToScreen(gx: number, gy: number) {
  return {
    x: (gx - gy) * (TILE_WIDTH / 2),
    y: (gx + gy) * (TILE_HEIGHT / 2),
  };
}

// 화가 알고리즘(painter's algorithm)용 정렬 키. gx+gy가 클수록 화면 앞쪽(아래)이라 나중에 그려야 한다.
export function depthForGrid(gx: number, gy: number) {
  return gx + gy;
}

// 타일 폭 x 높이(TILE_HEIGHT+height) 캔버스에 그린 iso 블록 텍스처를,
// 바닥 타일과 동일한 그리드 기준점에 정렬하기 위한 origin.y 비율.
export function blockOriginY(height: number) {
  return (TILE_HEIGHT / 2 + height) / (TILE_HEIGHT + height);
}
