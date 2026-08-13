import Phaser from "phaser";
import { PlayerController } from "./entities/player/PlayerController";
import { CounterInteractable } from "./interaction/CounterInteractable";
import { EntranceInteractable } from "./interaction/EntranceInteractable";
import type { Interactable, InteractionResult } from "./interaction/Interactable";
import { InteractionManager } from "./interaction/InteractionManager";
import { StudyDeskInteractable } from "./interaction/StudyDeskInteractable";
import { ChatDialog, type SendChatMessage } from "./ui/ChatDialog";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { DayHud } from "./ui/DayHud";
import { FadeOverlay } from "./ui/FadeOverlay";
import { MenuPopup, type MenuAction } from "./ui/MenuPopup";
import { MessageBanner } from "./ui/MessageBanner";
import { UIStack } from "./ui/UIStack";
import { LibraryMap } from "./world/LibraryMap";
import prologueLines from "./data/prologue.json";
import endingLines from "./data/ending.json";

export enum GameFlowState {
  Loading = "loading",
  Playing = "playing",
}

export interface GameManagerCallbacks {
  onExitToTitle: () => void;
  sendChatMessage: SendChatMessage;
  // 새 세이브를 처음 시작할 때만 true - 이때만 프롤로그 내러티브를 재생한다.
  showIntro: boolean;
}

const MENU_ACTION_LABELS: Record<MenuAction, string> = {
  save: "저장",
  load: "로드",
  settings: "설정",
  exit: "종료",
};

// 사서 호감도가 이 값 이상이 되면 엔딩 내러티브를 재생한다.
const ENDING_AFFINITY_THRESHOLD = 100;

// 씬 자체에 로직을 흩어놓지 않고, 맵/플레이어/상호작용/UI 생성과 게임 진행 상태를
// 이 클래스 하나로 모아 통제한다. MainScene은 GameManager를 만들고
// create/update를 위임하기만 한다.
export class GameManager {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: GameManagerCallbacks;
  private map: LibraryMap | null = null;
  private player: PlayerController | null = null;
  private interactionManager: InteractionManager | null = null;
  private messageBanner: MessageBanner | null = null;
  private confirmDialog: ConfirmDialog | null = null;
  private chatDialog: ChatDialog | null = null;
  private menuPopup: MenuPopup | null = null;
  private dayHud: DayHud | null = null;
  private fadeOverlay: FadeOverlay | null = null;
  private uiStack: UIStack | null = null;
  private uiCamera: Phaser.Cameras.Scene2D.Camera | null = null;
  private keyEsc: Phaser.Input.Keyboard.Key | null = null;
  private keyDebugEnding: Phaser.Input.Keyboard.Key | null = null;
  private state: GameFlowState = GameFlowState.Loading;
  private currentDay = 0;
  private isTransitioning = false;
  // 엔딩은 세션 중 한 번만 재생한다(세이브에 영속화하지 않는 가벼운 플래그).
  private endingShown = false;

  constructor(scene: Phaser.Scene, callbacks: GameManagerCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;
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

    this.dayHud = new DayHud(this.scene);
    this.dayHud.setDay(this.currentDay);

    this.messageBanner = new MessageBanner(this.scene);
    this.confirmDialog = new ConfirmDialog(this.scene);
    this.chatDialog = new ChatDialog(this.scene, this.callbacks.sendChatMessage, (characterId, affinity) =>
      this.handleAffinityChanged(characterId, affinity)
    );
    this.menuPopup = new MenuPopup(this.scene, (action) => this.handleMenuSelect(action));
    this.fadeOverlay = new FadeOverlay(this.scene);
    this.uiStack = new UIStack();

    this.interactionManager = new InteractionManager(
      this.scene,
      this.buildInteractables(entrance),
      (result) => this.handleInteraction(result)
    );

    this.keyEsc = this.scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    // 테스트용 디버그 키: 실제 호감도와 무관하게 ` 키로 엔딩을 바로 재생해볼 수 있다.
    this.keyDebugEnding = this.scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.BACKTICK);

    this.setupCamera();
    this.state = GameFlowState.Playing;

    if (this.callbacks.showIntro) this.playPrologue();
  }

  // 새 게임을 처음 시작할 때만 호출된다. 채팅 UI를 그대로 재활용해(ChatDialog.configureAsNarration)
  // 입력창/전송 버튼만 숨긴 내러티브 재생 모드로 프롤로그를 보여준다. uiStack에 쌓여있는 동안은
  // 다른 팝업들과 동일하게 이동/상호작용이 막히고, ESC로는 못 닫는다(blocksEscapeClose).
  private playPrologue() {
    this.chatDialog?.configureAsNarration(prologueLines, () => {
      this.uiStack?.pop();
    });
    this.uiStack?.push(this.chatDialog!);
  }

  // ChatDialog가 대화 응답을 받을 때마다 호출된다. 사서 호감도가 임계값에 도달하면 딱 한 번
  // 엔딩 내러티브를 재생한다 - 정확한 "막 넘은 시점" 감지가 아니라 단순 임계값 체크로 충분하다.
  private handleAffinityChanged(characterId: string, affinity: number) {
    if (this.endingShown) return;
    if (characterId !== "librarian") return;
    if (affinity < ENDING_AFFINITY_THRESHOLD) return;
    this.endingShown = true;
    this.playEnding();
  }

  // 엔딩은 프롤로그와 같은 내러티브 재생 메커니즘을 쓰지만, 이미 여러 번 대화를 나눈 뒤라
  // 포트레이트를 보여주는 편이 자연스럽다(프롤로그는 반대로 "만나기 전"이라 숨김). 대화 도중
  // 트리거되므로(채팅창이 이미 열려 uiStack에 올라가 있는 상태) 별도 push는 필요 없다.
  // 어떤 캐릭터의 엔딩인지는 여기서 지정하지 않는다 - ChatDialog가 직전 configure()로 이미
  // 기억하고 있는 상대(= 방금 호감도가 100이 된 바로 그 캐릭터)를 그대로 쓴다. 그래서 나중에
  // 캐릭터가 늘어나도 이 메서드를 손댈 필요가 없다.
  private playEnding() {
    this.chatDialog?.configureAsNarration(
      endingLines,
      () => {
        this.uiStack?.pop();
      },
      { mood: "affectionate" }
    );
  }

  // 테스트용: ` 키를 누르면 실제 대화 없이 사서 호감도가 100이 된 것처럼 handleAffinityChanged를
  // 직접 호출한다 - 엔딩을 바로 재생하는 게 아니라, 실제 대화에서 호감도가 임계값을 넘었을 때와
  // 완전히 동일한 경로(endingShown 가드 포함)를 타게 해서 트리거 로직 자체를 테스트한다.
  // 다른 팝업이 열려있지 않으면 사서와의 채팅창을 새로 열어서 그 위에 엔딩이 뜨는 걸 볼 수 있게 한다.
  private debugTriggerEnding() {
    if (!this.chatDialog || !this.uiStack) return;
    if (!this.uiStack.isOpen) {
      this.chatDialog.configure("librarian", "사서");
      this.uiStack.push(this.chatDialog);
    }
    this.handleAffinityChanged("librarian", ENDING_AFFINITY_THRESHOLD);
  }

  private buildInteractables(entrance: { x: number; y: number }): Interactable[] {
    if (!this.map) return [];

    const interactables: Interactable[] = [
      new EntranceInteractable(entrance.x, entrance.y, () => this.goHome()),
    ];

    for (const counter of this.map.counters) {
      interactables.push(new CounterInteractable(counter.x, counter.y));
    }
    for (const desk of this.map.studyDesks) {
      interactables.push(new StudyDeskInteractable(desk.x, desk.y));
    }

    return interactables;
  }

  private advanceDay() {
    this.currentDay += 1;
    this.dayHud?.setDay(this.currentDay);
  }

  // 귀가 확인 시 호출된다. 화면을 암전시켰다가(그동안 날짜를 넘기고) 다시 밝혀서, 하루가
  // 지났다는 걸 사용자에게 명시적으로 보여준다. 전환 중엔 이동/상호작용을 막는다(update() 참고).
  private goHome() {
    this.isTransitioning = true;
    this.fadeOverlay?.playTransition(
      400,
      () => this.advanceDay(),
      () => {
        this.isTransitioning = false;
      }
    );
  }

  private handleInteraction(result: InteractionResult) {
    if (result.kind === "message") {
      this.messageBanner?.show(result.title, result.message);
      return;
    }

    if (result.kind === "chat") {
      this.chatDialog?.configure(result.characterId, result.partnerName);
      this.uiStack?.push(this.chatDialog!);
      return;
    }

    this.confirmDialog?.configure(
      result.title,
      result.message,
      () => {
        result.onConfirm();
        this.uiStack?.pop();
      },
      () => this.uiStack?.pop()
    );
    this.uiStack?.push(this.confirmDialog!);
  }

  private handleMenuSelect(action: MenuAction) {
    this.uiStack?.pop();

    if (action === "exit") {
      this.callbacks.onExitToTitle();
      return;
    }

    // TODO: 실제 저장/로드/설정 로직 연결. 지금은 컨테이너만 마련된 상태.
    this.messageBanner?.show("메뉴", `${MENU_ACTION_LABELS[action]} 기능은 아직 준비 중입니다.`);
  }

  // 게임 월드용 메인 카메라(줌/팔로우 적용)와 UI 전용 카메라(줌 1, 스크롤 없음)를 분리한다.
  // Phaser는 scrollFactor(0)이어도 카메라 zoom은 그대로 적용해버려서(스크롤만 취소됨), 화면
  // 중심에서 먼 UI(Day 카운터 등)가 줌 배율만큼 밀려나 잘려 보이는 문제가 있었다. 정중앙에 있는
  // 팝업들은 우연히 안 어긋나 보였을 뿐, 근본적으로는 모든 UI가 이 문제에 영향을 받는다.
  private setupCamera() {
    if (!this.map || !this.player) return;
    const bounds = this.map.screenBounds;
    const mainCamera = this.scene.cameras.main;
    mainCamera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    mainCamera.startFollow(this.player.displayObject, true, 0.12, 0.12);
    mainCamera.setZoom(1.1);

    this.uiCamera = this.scene.cameras.add(0, 0, this.scene.scale.width, this.scene.scale.height);

    const worldObjects: Phaser.GameObjects.GameObject[] = [
      ...this.map.renderedObjects,
      this.player.displayObject,
    ];
    if (this.interactionManager) worldObjects.push(this.interactionManager.promptObject);
    this.uiCamera.ignore(worldObjects);

    const uiObjects: Phaser.GameObjects.GameObject[] = [];
    if (this.dayHud) uiObjects.push(this.dayHud.displayObject);
    if (this.messageBanner) uiObjects.push(this.messageBanner.displayObject);
    if (this.confirmDialog) uiObjects.push(...this.confirmDialog.displayObjects);
    if (this.chatDialog) uiObjects.push(...this.chatDialog.displayObjects);
    if (this.menuPopup) uiObjects.push(...this.menuPopup.displayObjects);
    if (this.fadeOverlay) uiObjects.push(this.fadeOverlay.displayObject);
    mainCamera.ignore(uiObjects);
  }

  update(_time: number, delta: number) {
    if (this.state !== GameFlowState.Playing || !this.player) return;

    if (this.keyEsc && Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.uiStack?.handleEscape(this.menuPopup!);
    }

    if (this.keyDebugEnding && Phaser.Input.Keyboard.JustDown(this.keyDebugEnding)) {
      this.debugTriggerEnding();
    }

    // 팝업/메뉴/대화창이 열려있거나 귀가 페이드 전환 중엔 이동과 F 상호작용을 멈춘다.
    if (this.uiStack?.isOpen || this.isTransitioning) return;

    this.player.update(delta / 1000);

    const { x, y } = this.player.gridPosition;
    this.interactionManager?.update(x, y);
  }

  destroy() {
    if (this.uiCamera) this.scene.cameras.remove(this.uiCamera);
    this.uiCamera = null;
    this.interactionManager?.destroy();
    this.messageBanner?.destroy();
    this.confirmDialog?.destroy();
    this.chatDialog?.destroy();
    this.menuPopup?.destroy();
    this.dayHud?.destroy();
    this.fadeOverlay?.destroy();
    this.player?.destroy();
    this.map?.destroy();
    this.interactionManager = null;
    this.messageBanner = null;
    this.confirmDialog = null;
    this.chatDialog = null;
    this.menuPopup = null;
    this.dayHud = null;
    this.fadeOverlay = null;
    this.uiStack = null;
    this.player = null;
    this.map = null;
  }
}
