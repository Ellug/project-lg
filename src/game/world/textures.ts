import Phaser from "phaser";
import { BOOKSHELF_HEIGHT, DESK_HEIGHT, TILE_HEIGHT, TILE_WIDTH } from "../constants";
import { portraitTextureKey } from "./portraitAssets";
import { characterSpriteTextureKey } from "./characterSpriteAssets";

// 실제 이미지 에셋 대신, 씬 로드 시 Graphics로 절차적으로 그려서 텍스처를 굽는다.
// (이 프로젝트엔 AI 이미지 생성 API가 아직 연결되어 있지 않아, 우선 코드로 그린
// 아이소메트릭 룩의 플레이스홀더 타일/캐릭터로 구성했다.)

function drawFloorDiamond(
  g: Phaser.GameObjects.Graphics,
  fillColor: number,
  lineColor: number
) {
  const hw = TILE_WIDTH / 2;
  const hh = TILE_HEIGHT / 2;
  const cx = hw;
  const cy = hh;

  g.fillStyle(fillColor, 1);
  g.lineStyle(1, lineColor, 0.35);
  g.beginPath();
  g.moveTo(cx, cy - hh);
  g.lineTo(cx + hw, cy);
  g.lineTo(cx, cy + hh);
  g.lineTo(cx - hw, cy);
  g.closePath();
  g.fillPath();
  g.strokePath();
}

type BlockColors = { top: number; left: number; right: number };

function drawIsoBlock(
  g: Phaser.GameObjects.Graphics,
  originX: number,
  originY: number,
  height: number,
  colors: BlockColors
) {
  const hw = TILE_WIDTH / 2;
  const hh = TILE_HEIGHT / 2;

  const baseRight = { x: originX + hw, y: originY };
  const baseBottom = { x: originX, y: originY + hh };
  const baseLeft = { x: originX - hw, y: originY };
  const topRight = { x: originX + hw, y: originY - height };
  const topBottom = { x: originX, y: originY + hh - height };
  const topLeft = { x: originX - hw, y: originY - height };
  const topApex = { x: originX, y: originY - hh - height };

  g.fillStyle(colors.right, 1);
  g.beginPath();
  g.moveTo(baseRight.x, baseRight.y);
  g.lineTo(baseBottom.x, baseBottom.y);
  g.lineTo(topBottom.x, topBottom.y);
  g.lineTo(topRight.x, topRight.y);
  g.closePath();
  g.fillPath();

  g.fillStyle(colors.left, 1);
  g.beginPath();
  g.moveTo(baseLeft.x, baseLeft.y);
  g.lineTo(baseBottom.x, baseBottom.y);
  g.lineTo(topBottom.x, topBottom.y);
  g.lineTo(topLeft.x, topLeft.y);
  g.closePath();
  g.fillPath();

  g.fillStyle(colors.top, 1);
  g.beginPath();
  g.moveTo(topApex.x, topApex.y);
  g.lineTo(topRight.x, topRight.y);
  g.lineTo(topBottom.x, topBottom.y);
  g.lineTo(topLeft.x, topLeft.y);
  g.closePath();
  g.fillPath();

  return { baseRight, baseBottom, topRight, topBottom };
}

// drawIsoBlock이 그린 "오른쪽 면"(topBottom-topRight-baseRight-baseBottom로 이뤄진
// 평행사변형) 안에서, s(가로 비율 0~1: topBottom->topRight 방향), t(세로 비율 0~1:
// 위쪽 가장자리->아래쪽 가장자리 방향)로 지정한 영역만 같은 기울기로 채워 그린다.
// 책장 칸의 책 같은 장식을 면의 기울기에 맞게 그릴 때 쓴다.
function fillFaceBand(
  g: Phaser.GameObjects.Graphics,
  face: { topBottom: { x: number; y: number }; topRight: { x: number; y: number }; baseBottom: { x: number; y: number } },
  s0: number,
  s1: number,
  t0: number,
  t1: number,
  color: number
) {
  const at = (s: number, t: number) => ({
    x: face.topBottom.x + (face.topRight.x - face.topBottom.x) * s + (face.baseBottom.x - face.topBottom.x) * t,
    y: face.topBottom.y + (face.topRight.y - face.topBottom.y) * s + (face.baseBottom.y - face.topBottom.y) * t,
  });

  const p1 = at(s0, t0);
  const p2 = at(s1, t0);
  const p3 = at(s1, t1);
  const p4 = at(s0, t1);

  g.fillStyle(color, 1);
  g.beginPath();
  g.moveTo(p1.x, p1.y);
  g.lineTo(p2.x, p2.y);
  g.lineTo(p3.x, p3.y);
  g.lineTo(p4.x, p4.y);
  g.closePath();
  g.fillPath();
}

export function generateLibraryTextures(scene: Phaser.Scene) {
  if (scene.textures.exists("tile-floor-a")) return;

  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  // --- 바닥 (체크무늬 원목) ---
  g.clear();
  drawFloorDiamond(g, 0xc9a06b, 0x8a6a44);
  g.generateTexture("tile-floor-a", TILE_WIDTH, TILE_HEIGHT);

  g.clear();
  drawFloorDiamond(g, 0xbd934f, 0x8a6a44);
  g.generateTexture("tile-floor-b", TILE_WIDTH, TILE_HEIGHT);

  // --- 입구 매트 ---
  g.clear();
  drawFloorDiamond(g, 0x9c4b3f, 0x6e332a);
  g.generateTexture("tile-entrance", TILE_WIDTH, TILE_HEIGHT);

  // --- 책장 (뒷벽) ---
  const shelfCanvasH = TILE_HEIGHT + BOOKSHELF_HEIGHT;
  const shelfOriginX = TILE_WIDTH / 2;
  const shelfOriginY = TILE_HEIGHT / 2 + BOOKSHELF_HEIGHT;
  g.clear();
  const shelfFaces = drawIsoBlock(g, shelfOriginX, shelfOriginY, BOOKSHELF_HEIGHT, {
    top: 0x6b4423,
    left: 0x3f2a16,
    right: 0x54331d,
  });
  const bookColors = [0xb23a3a, 0x3a6ab2, 0x3aa15a, 0xd6a92c];
  const rowCount = 4;
  const sInset = 0.12;
  for (let row = 0; row < rowCount; row++) {
    const t0 = row / rowCount + 0.05;
    const t1 = (row + 0.8) / rowCount;
    fillFaceBand(
      g,
      shelfFaces,
      sInset,
      1 - sInset,
      t0,
      t1,
      bookColors[row % bookColors.length]
    );
  }
  g.generateTexture("bookshelf", TILE_WIDTH, shelfCanvasH);

  // --- 공부용 책상 (위에 작은 책 소품) ---
  const deskCanvasH = TILE_HEIGHT + DESK_HEIGHT;
  const deskOriginX = TILE_WIDTH / 2;
  const deskOriginY = TILE_HEIGHT / 2 + DESK_HEIGHT;
  g.clear();
  const deskFaces = drawIsoBlock(g, deskOriginX, deskOriginY, DESK_HEIGHT, {
    top: 0xd8b98a,
    left: 0x8a6a44,
    right: 0xa88355,
  });
  g.fillStyle(0xf2ead8, 1);
  g.fillRect(deskOriginX - 10, deskFaces.topBottom.y - 8, 20, 5);
  g.fillStyle(0xb23a3a, 1);
  g.fillRect(deskOriginX - 10, deskFaces.topBottom.y - 8, 20, 2);
  g.generateTexture("desk", TILE_WIDTH, deskCanvasH);

  // --- 책상 앞에 놓일 작은 의자 소품 (별도 이미지로 살짝 겹쳐 배치) ---
  const chairW = 30;
  const chairH = 34;
  g.clear();
  g.fillStyle(0x54331d, 1);
  g.fillRoundedRect(chairW / 2 - 9, chairH - 32, 18, 20, 4);
  g.fillStyle(0x6b4423, 1);
  g.fillRoundedRect(chairW / 2 - 10, chairH - 14, 20, 12, 3);
  g.generateTexture("chair", chairW, chairH);

  // --- SD(2등신) 플레이어 캐릭터 ---
  // public/game/characters/player.png가 있으면 MainScene.preload()가 이미 이 키로 실제
  // 이미지를 로드해뒀을 것이다 - 그 경우 절차적 플레이스홀더 생성을 건너뛴다.
  const playerSpriteKey = characterSpriteTextureKey("player");
  if (!scene.textures.exists(playerSpriteKey)) {
    const pw = 64;
    const ph = 96;
    g.clear();
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(pw / 2, ph - 6, 28, 10);

    g.fillStyle(0x2c2c2c, 1);
    g.fillRoundedRect(pw / 2 - 12, ph - 30, 9, 22, 3);
    g.fillRoundedRect(pw / 2 + 3, ph - 30, 9, 22, 3);

    g.fillStyle(0x2f4a6b, 1);
    g.fillRoundedRect(pw / 2 - 16, ph - 54, 32, 30, 8);
    g.fillRoundedRect(pw / 2 - 22, ph - 50, 8, 20, 4);
    g.fillRoundedRect(pw / 2 + 14, ph - 50, 8, 20, 4);

    g.fillStyle(0xf1c27d, 1);
    g.fillCircle(pw / 2, ph - 62, 18);

    g.fillStyle(0x3a2a1a, 1);
    g.beginPath();
    g.arc(pw / 2, ph - 66, 19, Phaser.Math.DegToRad(180), Phaser.Math.DegToRad(360));
    g.closePath();
    g.fillPath();

    g.fillStyle(0x2c2c2c, 1);
    g.fillCircle(pw / 2 - 6, ph - 62, 2);
    g.fillCircle(pw / 2 + 6, ph - 62, 2);

    g.generateTexture(playerSpriteKey, pw, ph);
  }

  // --- 사서 NPC (흑발 장발 SD 캐릭터, 카운터 뒤에 앉아있음) ---
  // public/game/characters/librarian.png가 있으면 MainScene.preload()가 이미 이 키로
  // 실제 이미지를 로드해뒀을 것이다 - 그 경우 절차적 플레이스홀더 생성을 건너뛴다.
  const librarianSpriteKey = characterSpriteTextureKey("librarian");
  if (!scene.textures.exists(librarianSpriteKey)) {
    const lw = 64;
    const lh = 96;
    g.clear();
    g.fillStyle(0x000000, 0.2);
    g.fillEllipse(lw / 2, lh - 6, 26, 9);

    g.fillStyle(0x2c2c2c, 1);
    g.fillRoundedRect(lw / 2 - 11, lh - 28, 8, 20, 3);
    g.fillRoundedRect(lw / 2 + 3, lh - 28, 8, 20, 3);

    // 어깨 아래로 늘어지는 검은 장발 (몸통보다 먼저 그려서 옆/아래로만 드러나게)
    g.fillStyle(0x141110, 1);
    g.fillRoundedRect(lw / 2 - 20, lh - 66, 40, 44, 14);

    g.fillStyle(0x7a3b4a, 1);
    g.fillRoundedRect(lw / 2 - 15, lh - 52, 30, 28, 8);
    g.fillRoundedRect(lw / 2 - 21, lh - 48, 8, 18, 4);
    g.fillRoundedRect(lw / 2 + 13, lh - 48, 8, 18, 4);

    g.fillStyle(0xf3c9a0, 1);
    g.fillCircle(lw / 2, lh - 62, 17);

    g.fillStyle(0x141110, 1);
    g.beginPath();
    g.arc(lw / 2, lh - 65, 18, Phaser.Math.DegToRad(175), Phaser.Math.DegToRad(365));
    g.closePath();
    g.fillPath();

    g.fillStyle(0x2c2c2c, 1);
    g.fillCircle(lw / 2 - 6, lh - 61, 2);
    g.fillCircle(lw / 2 + 6, lh - 61, 2);

    g.generateTexture(librarianSpriteKey, lw, lh);
  }

  // --- 사서 채팅창용 정사각형 초상화 (알파 배경 있는 흉상 일러스트) ---
  // public/game/portraits/librarian.png가 있으면 MainScene.preload()가 이미 이 키로
  // 실제 이미지를 로드해뒀을 것이다 - 그 경우 절차적 플레이스홀더 생성을 건너뛴다
  // (같은 텍스처 키를 두 번 등록하지 않기 위해). 파일이 없을 때만 대체용으로 그린다.
  const librarianPortraitKey = portraitTextureKey("librarian");
  if (!scene.textures.exists(librarianPortraitKey)) {
    // 사각형 배경/프레임 없이 실루엣 자체로만 존재해야 자연스럽게 보이므로, 캔버스에서
    // 도형을 채우지 않은 영역은 전부 투명(알파 0)으로 남긴다.
    const portraitSize = 400;
    const pcx = portraitSize / 2;
    g.clear();

    g.fillStyle(0x141110, 1);
    g.fillRoundedRect(pcx - 130, 60, 260, 300, 70);

    g.fillStyle(0x7a3b4a, 1);
    g.fillRoundedRect(pcx - 110, 260, 220, 160, 50);
    g.fillRoundedRect(pcx - 150, 280, 60, 130, 26);
    g.fillRoundedRect(pcx + 90, 280, 60, 130, 26);

    g.fillStyle(0xf3c9a0, 1);
    g.fillCircle(pcx, 190, 105);

    g.fillStyle(0x141110, 1);
    g.beginPath();
    g.arc(pcx, 175, 112, Phaser.Math.DegToRad(178), Phaser.Math.DegToRad(362));
    g.closePath();
    g.fillPath();

    g.fillStyle(0x2c2c2c, 1);
    g.fillCircle(pcx - 36, 200, 9);
    g.fillCircle(pcx + 36, 200, 9);

    g.fillStyle(0xd98a7a, 0.5);
    g.fillCircle(pcx - 55, 225, 12);
    g.fillCircle(pcx + 55, 225, 12);

    g.generateTexture(librarianPortraitKey, portraitSize, portraitSize);
  }

  g.destroy();
}
