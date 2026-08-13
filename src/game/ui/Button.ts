import Phaser from "phaser";

const NORMAL_FILL_ALPHA = 0.08;
const HOVER_FILL_ALPHA = 0.24;
const NORMAL_STROKE_COLOR = 0xffffff;
const HOVER_STROKE_COLOR = 0xf2c14e;

// ConfirmDialog/MenuPopup에서 공용으로 쓰는 간단한 버튼(배경 사각형 + 텍스트) 생성 헬퍼.
export function createButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  options?: { width?: number; height?: number }
): Phaser.GameObjects.Container {
  const width = options?.width ?? 130;
  const height = options?.height ?? 36;

  const background = scene.add
    .rectangle(0, 0, width, height, 0xffffff, NORMAL_FILL_ALPHA)
    .setStrokeStyle(1, NORMAL_STROKE_COLOR, 0.35)
    // 이 버튼은 스크롤 안 되는 UI 컨테이너 안에 들어가지만, Phaser의 히트테스트는
    // 부모 컨테이너의 scrollFactor를 무시하고 오브젝트 자신의 scrollFactor만 본다.
    // 카메라가 플레이어를 따라 스크롤되므로, 이걸 0으로 안 박아두면 카메라가
    // 원점에서 벗어나는 순간부터 클릭 판정 좌표가 실제 버튼 위치와 어긋난다.
    .setScrollFactor(0)
    .setInteractive({ useHandCursor: true });

  const text = scene.add
    .text(0, 0, label, {
      fontFamily: "sans-serif",
      fontSize: "14px",
      color: "#ffffff",
    })
    .setOrigin(0.5);

  background.on("pointerover", () => {
    background.setFillStyle(0xffffff, HOVER_FILL_ALPHA);
    background.setStrokeStyle(2, HOVER_STROKE_COLOR, 0.9);
    text.setColor("#f2c14e");
  });
  background.on("pointerout", () => {
    background.setFillStyle(0xffffff, NORMAL_FILL_ALPHA);
    background.setStrokeStyle(1, NORMAL_STROKE_COLOR, 0.35);
    text.setColor("#ffffff");
  });
  background.on("pointerdown", onClick);

  return scene.add.container(x, y, [background, text]);
}
