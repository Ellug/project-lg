import Phaser from "phaser";
import { BOOKSHELF_HEIGHT, DESK_HEIGHT, GRID_SIZE, TILE_WIDTH } from "../constants";
import { blockOriginY, depthForGrid, gridToScreen } from "../utils/iso";
import { CHARACTER_SPRITE_HEIGHT, characterSpriteTextureKey } from "./characterSpriteAssets";
import { generateLibraryTextures } from "./textures";

// B: 책장(뒷벽), D: 공부용 책상, C: 사서 카운터, .: 바닥, E: 입구.
// 행 = gy(0~11), 각 행의 문자 위치 = gx(0~11).
// gx=0 열과 gy=0 행에만 책장을 둬서 뒷벽 두 면만 막힌 "디오라마"형 방을 만들고,
// 화면상 좌측 하단(gx=0, gy=GRID_SIZE-1)을 입구로 비워둔다.
const LAYOUT = [
  "BBBBBBBBBBBB",
  "B.D..D..D...",
  "B...........",
  "B.D..D..D...",
  "B...........",
  "B...........",
  "B.D..D..D...",
  "B...........",
  "B...........",
  "..C.........",
  "............",
  "E...........",
];

function tileAt(gx: number, gy: number): string | null {
  if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) return null;
  return LAYOUT[gy][gx];
}

function findAll(char: string): { x: number; y: number }[] {
  const found: { x: number; y: number }[] = [];
  for (let gy = 0; gy < GRID_SIZE; gy++) {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      if (LAYOUT[gy][gx] === char) found.push({ x: gx, y: gy });
    }
  }
  return found;
}

export class LibraryMap {
  private readonly scene: Phaser.Scene;
  private images: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    generateLibraryTextures(scene);
  }

  render() {
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const tile = LAYOUT[gy][gx];
        const { x, y } = gridToScreen(gx, gy);
        const depth = depthForGrid(gx, gy);

        const floorKey =
          tile === "E" ? "tile-entrance" : (gx + gy) % 2 === 0 ? "tile-floor-a" : "tile-floor-b";
        const floor = this.scene.add.image(x, y, floorKey).setDepth(depth);
        this.images.push(floor);

        if (tile === "B") {
          const shelf = this.scene.add.image(x, y, "bookshelf");
          shelf.setOrigin(0.5, blockOriginY(BOOKSHELF_HEIGHT));
          shelf.setDepth(depth + 0.5);
          this.images.push(shelf);
        } else if (tile === "D") {
          const desk = this.scene.add.image(x, y, "desk");
          desk.setOrigin(0.5, blockOriginY(DESK_HEIGHT));
          desk.setDepth(depth + 0.5);
          this.images.push(desk);

          // 의자는 책상 앞(화면 아래쪽)에 살짝 겹쳐 배치
          const chair = this.scene.add.image(x, y + 22, "chair");
          chair.setOrigin(0.5, 1);
          chair.setDepth(depth + 0.6);
          this.images.push(chair);
        } else if (tile === "C") {
          // 카운터 박스(갈색 절차적 텍스처)는 더 이상 그리지 않는다 - 사서 NPC만 배치.
          // 플레이어와 동일하게, 별도 오프셋 없이 타일의 바닥 기준점(x, y)에 그대로 서있게
          // 배치한다. 실제 업로드 이미지는 원본 해상도가 제각각이라, 세로 높이를 기준으로
          // 비율을 유지한 채 리사이즈한다(찌그러짐 방지) - characterSpriteAssets.ts 참고.
          const librarian = this.scene.add.image(x, y, characterSpriteTextureKey("librarian"));
          const librarianScale = CHARACTER_SPRITE_HEIGHT / librarian.height;
          librarian.setDisplaySize(librarian.width * librarianScale, CHARACTER_SPRITE_HEIGHT);
          librarian.setOrigin(0.5, 1);
          librarian.setDepth(depth + 0.6);
          this.images.push(librarian);
        }
      }
    }
  }

  isWalkable(gx: number, gy: number): boolean {
    const tile = tileAt(Math.round(gx), Math.round(gy));
    return tile === "." || tile === "E";
  }

  get entrance(): { x: number; y: number } {
    const [first] = findAll("E");
    return first ?? { x: 0, y: GRID_SIZE - 1 };
  }

  get counters(): { x: number; y: number }[] {
    return findAll("C");
  }

  get studyDesks(): { x: number; y: number }[] {
    return findAll("D");
  }

  // UI 전용 카메라가 월드를 렌더링하지 않도록 무시시킬 때 쓴다 (GameManager.setupCamera 참고).
  get renderedObjects(): Phaser.GameObjects.Image[] {
    return this.images;
  }

  get screenBounds(): { x: number; y: number; width: number; height: number } {
    const corners = [
      gridToScreen(0, 0),
      gridToScreen(GRID_SIZE - 1, 0),
      gridToScreen(0, GRID_SIZE - 1),
      gridToScreen(GRID_SIZE - 1, GRID_SIZE - 1),
    ];
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);

    const pad = TILE_WIDTH;
    const minX = Math.min(...xs) - pad;
    const maxX = Math.max(...xs) + pad;
    const minY = Math.min(...ys) - pad - BOOKSHELF_HEIGHT;
    const maxY = Math.max(...ys) + pad;

    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  destroy() {
    this.images.forEach((image) => image.destroy());
    this.images = [];
  }
}
