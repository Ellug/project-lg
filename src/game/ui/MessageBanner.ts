import Phaser from "phaser";

// 화면 하단에 고정된(카메라를 따라 움직이지 않는) 상호작용 결과 메시지 배너.
export class MessageBanner {
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly bodyText: Phaser.GameObjects.Text;
  private hideEvent?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const width = scene.scale.width;
    const height = scene.scale.height;
    const panelWidth = width - 80;

    const background = scene.add
      .rectangle(0, 0, panelWidth, 70, 0x000000, 0.78)
      .setStrokeStyle(1, 0xffffff, 0.25);

    this.titleText = scene.add
      .text(-panelWidth / 2 + 14, -20, "", {
        fontFamily: "sans-serif",
        fontSize: "13px",
        color: "#f2c14e",
      })
      .setOrigin(0, 0.5);

    this.bodyText = scene.add
      .text(-panelWidth / 2 + 14, 10, "", {
        fontFamily: "sans-serif",
        fontSize: "15px",
        color: "#ffffff",
        wordWrap: { width: panelWidth - 28 },
      })
      .setOrigin(0, 0.5);

    this.container = scene.add
      .container(width / 2, height - 60, [background, this.titleText, this.bodyText])
      .setScrollFactor(0)
      .setDepth(10000)
      .setVisible(false);
  }

  get displayObject(): Phaser.GameObjects.Container {
    return this.container;
  }

  show(title: string, message: string, durationMs = 3200) {
    this.titleText.setText(title);
    this.bodyText.setText(message);
    this.container.setVisible(true);

    this.hideEvent?.remove();
    this.hideEvent = this.scene.time.delayedCall(durationMs, () => {
      this.container.setVisible(false);
    });
  }

  destroy() {
    this.hideEvent?.remove();
    this.container.destroy();
  }
}
