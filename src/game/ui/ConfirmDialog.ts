import Phaser from "phaser";
import { createButton } from "./Button";
import type { UIScreen } from "./UIStack";

const NOOP = () => {};

// 화면 중앙에 뜨는 예/아니오 확인 팝업. 매번 새로 만들지 않고 하나를 재사용하며,
// 열 때마다 configure()로 문구와 콜백만 바꿔 끼운다.
export class ConfirmDialog implements UIScreen {
  private readonly overlay: Phaser.GameObjects.Rectangle;
  private readonly container: Phaser.GameObjects.Container;
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly messageText: Phaser.GameObjects.Text;
  private onConfirm: () => void = NOOP;
  private onCancel: () => void = NOOP;

  constructor(scene: Phaser.Scene) {
    const width = scene.scale.width;
    const height = scene.scale.height;

    this.overlay = scene.add
      .rectangle(0, 0, width, height, 0x000000, 0.55)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(20000)
      .setInteractive()
      .setVisible(false);

    const panelWidth = 380;
    const panelHeight = 190;

    const panel = scene.add
      .rectangle(0, 0, panelWidth, panelHeight, 0x1c1a17, 0.96)
      .setStrokeStyle(1, 0xffffff, 0.25);

    this.titleText = scene.add
      .text(0, -66, "", {
        fontFamily: "sans-serif",
        fontSize: "20px",
        color: "#f2c14e",
        align: "center",
        wordWrap: { width: panelWidth - 40 },
      })
      .setOrigin(0.5);

    this.messageText = scene.add
      .text(0, 2, "", {
        fontFamily: "sans-serif",
        fontSize: "12px",
        color: "#dcdcdc",
        align: "center",
        wordWrap: { width: panelWidth - 48 },
      })
      .setOrigin(0.5);

    // 버튼 폭(110)의 절반(55)씩 더해도 중심 간격(144)보다 작아야 안 겹친다.
    const buttonWidth = 110;
    const buttonOffsetX = 72;
    const yesButton = createButton(scene, -buttonOffsetX, 66, "예", () => this.onConfirm(), {
      width: buttonWidth,
    });
    const noButton = createButton(scene, buttonOffsetX, 66, "아니오", () => this.onCancel(), {
      width: buttonWidth,
    });

    this.container = scene.add
      .container(width / 2, height / 2, [panel, this.titleText, this.messageText, yesButton, noButton])
      .setScrollFactor(0)
      .setDepth(20001)
      .setVisible(false);
  }

  get displayObjects(): Phaser.GameObjects.GameObject[] {
    return [this.overlay, this.container];
  }

  configure(title: string, message: string, onConfirm: () => void, onCancel: () => void) {
    this.titleText.setText(title);
    this.messageText.setText(message);
    this.onConfirm = onConfirm;
    this.onCancel = onCancel;
  }

  open() {
    this.overlay.setVisible(true);
    this.container.setVisible(true);
  }

  close() {
    this.overlay.setVisible(false);
    this.container.setVisible(false);
    this.onConfirm = NOOP;
    this.onCancel = NOOP;
  }

  destroy() {
    this.overlay.destroy();
    this.container.destroy();
  }
}
