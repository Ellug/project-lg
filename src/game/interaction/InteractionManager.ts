import Phaser from "phaser";
import { INTERACT_RANGE } from "../constants";
import { gridToScreen } from "../utils/iso";
import type { Interactable, InteractionResult } from "./Interactable";

// 플레이어 근처의 상호작용 물체를 찾아 프롬프트를 띄우고, F 입력 시 interact()를 호출한다.
// 구체적인 물체 종류는 Interactable 인터페이스 뒤에 숨어 있어 이 클래스는 신경 쓰지 않는다.
export class InteractionManager {
  private readonly interactables: Interactable[];
  private readonly keyF: Phaser.Input.Keyboard.Key;
  private readonly promptText: Phaser.GameObjects.Text;
  private readonly onInteract: (result: InteractionResult) => void;
  private nearest: Interactable | null = null;

  constructor(
    scene: Phaser.Scene,
    interactables: Interactable[],
    onInteract: (result: InteractionResult) => void
  ) {
    this.interactables = interactables;
    this.onInteract = onInteract;
    this.keyF = scene.input.keyboard!.addKey("F");

    this.promptText = scene.add
      .text(0, 0, "", {
        fontFamily: "sans-serif",
        fontSize: "14px",
        color: "#ffffff",
        backgroundColor: "#00000099",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setDepth(9999)
      .setVisible(false);
  }

  // UI 전용 카메라가 이 프롬프트(월드 좌표 오브젝트)를 무시하게 할 때 쓴다.
  get promptObject(): Phaser.GameObjects.Text {
    return this.promptText;
  }

  update(playerGx: number, playerGy: number) {
    let closest: Interactable | null = null;
    let closestDist = INTERACT_RANGE;

    for (const target of this.interactables) {
      const dist = Math.hypot(target.gx - playerGx, target.gy - playerGy);
      if (dist <= closestDist) {
        closest = target;
        closestDist = dist;
      }
    }

    this.nearest = closest;

    if (closest) {
      const { x, y } = gridToScreen(closest.gx, closest.gy);
      this.promptText.setText(`F  ${closest.label}`);
      this.promptText.setPosition(x, y - 70);
      this.promptText.setVisible(true);
    } else {
      this.promptText.setVisible(false);
    }

    if (this.nearest && Phaser.Input.Keyboard.JustDown(this.keyF)) {
      this.onInteract(this.nearest.interact());
    }
  }

  destroy() {
    this.promptText.destroy();
  }
}
