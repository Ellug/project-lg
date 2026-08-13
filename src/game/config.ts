import Phaser from "phaser";
import { MainScene } from "./scenes/MainScene";
import type { GameManagerCallbacks } from "./GameManager";

export function createGameConfig(
  parent: HTMLElement,
  callbacks: GameManagerCallbacks
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: 1024,
    height: 640,
    backgroundColor: "#1b1712",
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // 채팅 입력창(DOM Element)을 쓰려면 캔버스 위에 겹치는 DOM 컨테이너를 켜야 한다.
    dom: {
      createContainer: true,
    },
    scene: [new MainScene(callbacks)],
  };
}
