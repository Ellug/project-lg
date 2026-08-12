import Phaser from "phaser";
import { GameManager } from "../GameManager";

export class MainScene extends Phaser.Scene {
  private gameManager!: GameManager;

  constructor() {
    super("MainScene");
  }

  create() {
    this.cameras.main.setBackgroundColor("#1b1712");

    this.gameManager = new GameManager(this);
    this.gameManager.start();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameManager.destroy();
    });
  }

  update(time: number, delta: number) {
    this.gameManager.update(time, delta);
  }
}
