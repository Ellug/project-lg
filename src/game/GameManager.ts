import Phaser from "phaser";
import { PlayerController } from "./entities/player/PlayerController";
import { CounterInteractable } from "./interaction/CounterInteractable";
import { EntranceInteractable } from "./interaction/EntranceInteractable";
import type { Interactable } from "./interaction/Interactable";
import { InteractionManager } from "./interaction/InteractionManager";
import { StudyDeskInteractable } from "./interaction/StudyDeskInteractable";
import { MessageBanner } from "./ui/MessageBanner";
import { LibraryMap } from "./world/LibraryMap";

export enum GameFlowState {
  Loading = "loading",
  Playing = "playing",
}

// 씬 자체에 로직을 흩어놓지 않고, 맵/플레이어/상호작용 생성과 게임 진행 상태를
// 이 클래스 하나로 모아 통제한다. MainScene은 GameManager를 만들고
// create/update를 위임하기만 한다.
export class GameManager {
  private readonly scene: Phaser.Scene;
  private map: LibraryMap | null = null;
  private player: PlayerController | null = null;
  private interactionManager: InteractionManager | null = null;
  private messageBanner: MessageBanner | null = null;
  private state: GameFlowState = GameFlowState.Loading;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  start() {
    this.map = new LibraryMap(this.scene);
    this.map.render();

    const entrance = this.map.entrance;
    this.player = new PlayerController(
      this.scene,
      entrance.x + 1,
      entrance.y,
      (gx, gy) => this.map!.isWalkable(gx, gy)
    );

    this.messageBanner = new MessageBanner(this.scene);
    this.interactionManager = new InteractionManager(
      this.scene,
      this.buildInteractables(entrance),
      (title, message) => this.messageBanner!.show(title, message)
    );

    this.setupCamera();
    this.state = GameFlowState.Playing;
  }

  private buildInteractables(entrance: { x: number; y: number }): Interactable[] {
    if (!this.map) return [];

    const interactables: Interactable[] = [
      new EntranceInteractable(entrance.x, entrance.y),
    ];

    for (const counter of this.map.counters) {
      interactables.push(new CounterInteractable(counter.x, counter.y));
    }
    for (const desk of this.map.studyDesks) {
      interactables.push(new StudyDeskInteractable(desk.x, desk.y));
    }

    return interactables;
  }

  private setupCamera() {
    if (!this.map || !this.player) return;
    const bounds = this.map.screenBounds;
    const camera = this.scene.cameras.main;
    camera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    camera.startFollow(this.player.displayObject, true, 0.12, 0.12);
    camera.setZoom(1.1);
  }

  update(_time: number, delta: number) {
    if (this.state !== GameFlowState.Playing || !this.player) return;
    this.player.update(delta / 1000);

    const { x, y } = this.player.gridPosition;
    this.interactionManager?.update(x, y);
  }

  destroy() {
    this.interactionManager?.destroy();
    this.messageBanner?.destroy();
    this.player?.destroy();
    this.map?.destroy();
    this.interactionManager = null;
    this.messageBanner = null;
    this.player = null;
    this.map = null;
  }
}
