import Phaser from "phaser";
import { createButton } from "./Button";
import type { UIScreen } from "./UIStack";

export type MenuAction = "save" | "load" | "settings" | "exit";

const MENU_ITEMS: { action: MenuAction; label: string }[] = [
  { action: "save", label: "저장" },
  { action: "load", label: "로드" },
  { action: "settings", label: "설정" },
  { action: "exit", label: "종료" },
];

// ESC로 열리는 메뉴. 지금은 컨테이너와 버튼 4개만 마련해두고, 실제 저장/로드/설정/종료
// 로직은 아직 연결하지 않았다 (onSelect 콜백만 호출됨).
export class MenuPopup implements UIScreen {
  private readonly overlay: Phaser.GameObjects.Rectangle;
  private readonly container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, onSelect: (action: MenuAction) => void) {
    const width = scene.scale.width;
    const height = scene.scale.height;

    this.overlay = scene.add
      .rectangle(0, 0, width, height, 0x000000, 0.6)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(20000)
      .setInteractive()
      .setVisible(false);

    const panelWidth = 280;
    const panelHeight = 60 + MENU_ITEMS.length * 48;

    const panel = scene.add
      .rectangle(0, 0, panelWidth, panelHeight, 0x1c1a17, 0.96)
      .setStrokeStyle(1, 0xffffff, 0.25);

    const title = scene.add
      .text(0, -panelHeight / 2 + 26, "메뉴", {
        fontFamily: "sans-serif",
        fontSize: "16px",
        color: "#f2c14e",
      })
      .setOrigin(0.5);

    const buttons = MENU_ITEMS.map((item, index) =>
      createButton(
        scene,
        0,
        -panelHeight / 2 + 58 + index * 48,
        item.label,
        () => onSelect(item.action),
        { width: panelWidth - 40, height: 38 }
      )
    );

    this.container = scene.add
      .container(width / 2, height / 2, [panel, title, ...buttons])
      .setScrollFactor(0)
      .setDepth(20001)
      .setVisible(false);
  }

  get displayObjects(): Phaser.GameObjects.GameObject[] {
    return [this.overlay, this.container];
  }

  open() {
    this.overlay.setVisible(true);
    this.container.setVisible(true);
  }

  close() {
    this.overlay.setVisible(false);
    this.container.setVisible(false);
  }

  destroy() {
    this.overlay.destroy();
    this.container.destroy();
  }
}
