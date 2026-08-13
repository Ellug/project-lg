import Phaser from "phaser";

// 화면 좌상단에 항상 떠 있는 Day 표시. 팝업이 아니라 상시 HUD라 UIStack과는 무관하다.
export class DayHud {
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(16, 14, "Day 0", {
        fontFamily: "sans-serif",
        fontSize: "16px",
        color: "#ffffff",
        backgroundColor: "#00000066",
        padding: { x: 10, y: 6 },
      })
      .setScrollFactor(0)
      .setDepth(9998);
  }

  get displayObject(): Phaser.GameObjects.Text {
    return this.text;
  }

  setDay(day: number) {
    this.text.setText(`Day ${day}`);
  }

  destroy() {
    this.text.destroy();
  }
}
