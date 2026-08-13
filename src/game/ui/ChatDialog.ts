import Phaser from "phaser";
import { createButton } from "./Button";
import { portraitTextureKey } from "../world/portraitAssets";
import type { UIScreen } from "./UIStack";

type Sender = "me" | "other";
type ChatMode = "chat" | "narration";

// 채팅 패널은 화면 하단에 붙인다. 높이는 화면의 절반에서 1/4을 더 줄인 3/8(0.5*0.75)만 쓴다.
// 좌우는 화면을 거의 꽉 채우고, SIDE_MARGIN만큼만 여백을 남긴다.
const SIDE_MARGIN = 14;
const PANEL_HEIGHT_RATIO = 0.375;
const PANEL_PADDING = 18;
const HEADER_HEIGHT = 44;
const FOOTER_HEIGHT = 56;
const BOTTOM_MARGIN = 14;

// 기분별 일러스트는 채팅 패널과 별도 공간을 차지하지 않는다 - 화면 좌측에 정사각형 이미지로
// 배경처럼 깔리고, 채팅 패널이 그 위를 덮는 형태다. 사각 프레임/배경(컨테이너) 없이 알파
// 채널이 있는 이미지 자체만 떠 있어야 자연스러워서, 텍스처 바깥 영역은 전부 투명이다.
// 채팅 패널과 바닥선을 맞춰서, 겹치는 부분만 패널이 덮어 그리도록 depth를 그 위로 둔다.
// 크기는 고정 픽셀이 아니라 화면 높이 기준으로 계산한다(실제 이미지 파일의 원본 해상도와는
// 무관 - Image.setDisplaySize가 알아서 맞춰 그린다). 바닥에서 BOTTOM_MARGIN만큼만 띄우고
// 나머지 위쪽은 화면 끝까지 꽉 채워서, 한 변이 화면 높이에 최대한 가까운 정사각형이 된다.
const PORTRAIT_LEFT_MARGIN = 24;
// 실제 일러스트 파일 안에 여백이 있어서 캐릭터가 캔버스 중앙보다 오른쪽에 그려져 있다 -
// 그만큼 이미지 오브젝트 자체를 왼쪽으로 밀어서 보정한다.
const PORTRAIT_X_SHIFT = -150;

const DEPTH_OVERLAY = 20000;
const DEPTH_PORTRAIT = 20001;
const DEPTH_PANEL = 20002;
const DEPTH_MESSAGE_CLIP_START = 20003;
const DEPTH_MESSAGES = 20004;
const DEPTH_MESSAGE_CLIP_END = 20005;
const DEPTH_INPUT = 20006;

const BUBBLE_MAX_WIDTH = 420;
const BUBBLE_PADDING_X = 14;
const BUBBLE_PADDING_Y = 10;
const BUBBLE_MARGIN = 8;
const BUBBLE_GAP = 10;

// 내러티브(프롤로그) 텍스트는 채팅 버블과 다르게, 배경 박스 없이 지문처럼 그냥 출력한다.
const NARRATION_PADDING_X = 4;
const NARRATION_LINE_GAP = 18;
const NARRATION_TYPE_DELAY_MS = 28;
const NARRATION_TEXT_COLOR = "#f1ede4";

// 캐릭터별 초상화 텍스처 키는 world/portraitAssets.ts의 공식(portrait-{characterId})을 그대로
// 쓴다 - public/game/portraits/{characterId}.png가 있으면 그 실제 이미지, 없으면
// world/textures.ts가 구워둔 절차적 플레이스홀더가 같은 키로 이미 등록되어 있다.
const DEFAULT_PORTRAIT_TEXTURE_KEY = portraitTextureKey("librarian");

// 실제 기분별 일러스트가 여러 장 생기기 전까지, 톤(tint)만 바꿔 기분 변화를 흉내낸다.
// label은 이름 옆 괄호에 쓰인다.
const MOOD_STYLES: Record<string, { tint: number | null; label: string }> = {
  cold: { tint: 0x9db4d9, label: "냉담" },
  neutral: { tint: null, label: "보통" },
  warm: { tint: 0xffd9a0, label: "호의적" },
  affectionate: { tint: 0xffb0c8, label: "다정" },
};
const DEFAULT_MOOD_STYLE = { tint: null, label: "" };

export type SendChatMessage = (
  characterId: string,
  message: string
) => Promise<{ text: string; mood: string; affinity: number }>;

// 호감도가 바뀔 때마다(대화 성공 응답을 받을 때마다) 호출된다 - 엔딩 트리거 등 GameManager
// 쪽 판단은 이 클래스가 모르므로, 콜백으로만 값을 흘려보낸다.
export type AffinityChangedHandler = (characterId: string, affinity: number) => void;

// 화면 하단에 붙는 채팅형 대화창(미연시 스타일, 높이는 화면의 3/8).
// 기분별 일러스트는 채팅 패널 바깥 왼쪽에 별개 오브젝트로 붙어 있고, 우측엔 카카오톡 UI를
// 넓힌 형태의 채팅 뷰포트가 있다. 채팅 메시지는 컨테이너 단위로 좌(상대)/우(내) 정렬되고,
// 컨테이너 내부 텍스트 자체는 좌측 정렬이다.
// 실제 응답 로직(Firebase Function -> Claude)은 이 클래스가 모른다. 생성자로 주입받은
// sendMessage 콜백만 호출하고 결과(대사 + 기분)를 받아 그릴 뿐이다.
export class ChatDialog implements UIScreen {
  private readonly scene: Phaser.Scene;
  private readonly sendMessage: SendChatMessage;
  private readonly onAffinityChanged: AffinityChangedHandler | null;
  private readonly overlay: Phaser.GameObjects.Rectangle;
  private readonly portraitImage: Phaser.GameObjects.Image;
  private readonly container: Phaser.GameObjects.Container;
  private readonly partnerNameText: Phaser.GameObjects.Text;
  private readonly messageClipStart: Phaser.GameObjects.Stencil;
  private readonly messageContainer: Phaser.GameObjects.Container;
  private readonly messageScrollZone: Phaser.GameObjects.Rectangle;
  private readonly messageClipEnd: Phaser.GameObjects.Stencil;
  private readonly inputDom: Phaser.GameObjects.DOMElement;
  private readonly inputNode: HTMLInputElement;
  private readonly sendButton: Phaser.GameObjects.Container;
  private readonly parts: { setVisible(visible: boolean): unknown }[];

  private readonly viewportWidth: number;
  private readonly viewportHeight: number;
  private readonly viewportTop: number;
  private readonly portraitSize: number;

  private cursorY = 0;
  private scrollUp = 0;
  private isDraggingScroll = false;
  private dragStartPointerY = 0;
  private dragStartScrollUp = 0;
  private characterId = "";
  private partnerName = "";
  private sending = false;

  // 프롤로그 같은 내러티브 재생 모드. 입력창/전송 버튼/포트레이트를 숨기고(캐릭터를 아직
  // "만나기 전"일 수 있어 초상화를 강제로 보여주면 안 됨), 클릭/스페이스/엔터로 한 줄씩
  // 타이핑 효과로 넘기며, ESC로는 못 닫는다(UIStack.blocksEscapeClose 참고).
  private mode: ChatMode = "chat";
  private narrationLines: string[] = [];
  private narrationIndex = 0;
  private onNarrationFinished: (() => void) | null = null;
  private isTyping = false;
  private typingTimer: Phaser.Time.TimerEvent | null = null;
  private currentNarrationText: Phaser.GameObjects.Text | null = null;
  private currentNarrationFullText = "";
  // 엔딩처럼 이미 만난 캐릭터의 내러티브는 포트레이트를 보여줘야 자연스럽다 - 프롤로그(아직
  // 안 만난 상태)와 구분하기 위한 플래그. configureAsNarration()의 portrait 인자로 켜진다.
  private showPortraitInNarration = false;

  constructor(scene: Phaser.Scene, sendMessage: SendChatMessage, onAffinityChanged?: AffinityChangedHandler) {
    this.sendMessage = sendMessage;
    this.onAffinityChanged = onAffinityChanged ?? null;
    this.scene = scene;
    const screenW = scene.scale.width;
    const screenH = scene.scale.height;
    const centerX = screenW / 2;

    // 하단에 바짝 붙이고, 좌우는 화면을 거의 꽉 채운다.
    const chatPanelWidth = screenW - SIDE_MARGIN * 2;
    const panelHeight = screenH * PANEL_HEIGHT_RATIO;
    const panelX = centerX;
    const panelY = screenH - BOTTOM_MARGIN - panelHeight / 2;

    // 포트레이트는 채팅 패널과 같은 바닥선에 맞춰 화면 좌측에 독립적으로 배치한다(정사각형).
    // 바닥에서 BOTTOM_MARGIN만큼만 띄우고 위쪽은 화면 끝까지 채운다.
    this.portraitSize = screenH - BOTTOM_MARGIN;
    const portraitX = PORTRAIT_LEFT_MARGIN + this.portraitSize / 2 + PORTRAIT_X_SHIFT;
    const portraitY = screenH - BOTTOM_MARGIN - this.portraitSize / 2;

    // 채팅 패널 내부 레이아웃(컨테이너 중심 기준 로컬 좌표): 상단 헤더 - 본문(채팅 뷰포트) - 하단 입력줄.
    const contentTop = -panelHeight / 2 + HEADER_HEIGHT;
    const contentBottom = panelHeight / 2 - FOOTER_HEIGHT;
    const contentHeight = contentBottom - contentTop;

    const viewportLeftLocal = -chatPanelWidth / 2 + PANEL_PADDING;
    const viewportRightLocal = chatPanelWidth / 2 - PANEL_PADDING;
    this.viewportWidth = viewportRightLocal - viewportLeftLocal;
    this.viewportHeight = contentHeight;
    this.viewportTop = panelY + contentTop;
    const viewportLeftAbs = panelX + viewportLeftLocal;

    this.overlay = scene.add
      .rectangle(0, 0, screenW, screenH, 0x000000, 0.6)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH_OVERLAY)
      .setInteractive()
      .setVisible(false);
    // 내러티브 모드에서는 화면 어디를 클릭해도 다음 줄로 넘어간다(일반 채팅 모드에선 무시됨).
    this.overlay.on("pointerdown", () => this.advanceNarration());

    // 기분별 일러스트: 채팅 패널 바깥, 별도 오브젝트(컨테이너/프레임 없음). 알파 채널이 있는
    // 이미지 자체만 떠 있고, 상태 텍스트는 이름 옆 괄호로 뺀다. 채팅 패널보다 낮은 depth라,
    // 겹치는 영역은 채팅 패널이 그 위를 덮어 그린다.
    this.portraitImage = scene.add
      .image(portraitX, portraitY, DEFAULT_PORTRAIT_TEXTURE_KEY)
      .setDisplaySize(this.portraitSize, this.portraitSize)
      .setScrollFactor(0)
      .setDepth(DEPTH_PORTRAIT)
      .setVisible(false);

    const panel = scene.add
      .rectangle(0, 0, chatPanelWidth, panelHeight, 0x1c1a17, 0.97)
      .setStrokeStyle(1, 0xffffff, 0.25);

    this.partnerNameText = scene.add
      .text(0, -panelHeight / 2 + 26, "", {
        fontFamily: "sans-serif",
        fontSize: "17px",
        color: "#f2c14e",
      })
      .setOrigin(0.5);

    const dividerTop = scene.add.rectangle(0, contentTop, chatPanelWidth - PANEL_PADDING * 2, 1, 0xffffff, 0.15);
    const dividerBottom = scene.add.rectangle(0, contentBottom, chatPanelWidth - PANEL_PADDING * 2, 1, 0xffffff, 0.15);

    // 입력창 + 전송 버튼을 채팅 뷰포트 폭에 맞춰 한 줄로 배치.
    const inputRowY = panelHeight / 2 - 28;
    const sendButtonWidth = 90;
    const rowGap = 12;
    const inputWidth = this.viewportWidth - sendButtonWidth - rowGap;
    const inputLocalX = viewportLeftLocal + inputWidth / 2;
    const sendButtonLocalX = viewportLeftLocal + inputWidth + rowGap + sendButtonWidth / 2;

    this.sendButton = createButton(scene, sendButtonLocalX, inputRowY, "전송", () => this.handleSend(), {
      width: sendButtonWidth,
    });

    this.container = scene.add
      .container(panelX, panelY, [panel, this.partnerNameText, dividerTop, dividerBottom, this.sendButton])
      .setScrollFactor(0)
      .setDepth(DEPTH_PANEL)
      .setVisible(false);

    // 뷰포트 밖으로 넘친 메시지를 가리는 건 GeometryMask가 아니라 WebGL Stencil로 한다 -
    // Phaser의 GeometryMask는 WebGL 렌더러에서 동작하지 않는다(Canvas 렌더러 전용,
    // node_modules/phaser/src/gameobjects/components/Mask.js 주석에 명시돼 있음). 카메라를
    // 하나 더 추가하는 방법도 검토했지만, DOM 엘리먼트(이 클래스의 입력창)는 Phaser 공식
    // 문서상 "씬에 카메라가 하나일 때만" 정상 동작을 보장한다(node_modules/phaser/src/
    // gameobjects/domelement/DOMElement.js 주석) - 실제로 세 번째 카메라를 추가했더니 카메라
    // 렌더 순서상 마지막에 그 카메라가 입력창을 ignore()해버려 입력창이 통째로 사라졌다.
    // 그래서 카메라 대신, uiCamera 한 번의 패스 안에서 Stencil로 클리핑한다: 반전된
    // (stencilInvert) 사각형 Stencil을 버블 앞에 하나 두면 그 뷰포트 밖은 이후 그려지는
    // 것이 막히고, 버블 뒤에 clear Stencil을 하나 더 둬서 그 효과가 뒤따르는 다른 UI로
    // 새지 않게 막는다.
    const clipShape = scene.add.rectangle(
      viewportLeftAbs + this.viewportWidth / 2,
      this.viewportTop + this.viewportHeight / 2,
      this.viewportWidth,
      this.viewportHeight,
      0xffffff
    );
    this.messageClipStart = scene.add
      .stencil(0, 0, [clipShape], { stencilInvert: true })
      .setScrollFactor(0)
      .setDepth(DEPTH_MESSAGE_CLIP_START)
      .setVisible(false);

    this.messageContainer = scene.add
      .container(viewportLeftAbs + this.viewportWidth / 2, this.viewportTop)
      .setScrollFactor(0)
      .setDepth(DEPTH_MESSAGES)
      .setVisible(false);

    // 마우스 휠 / 드래그로 메시지 목록을 스크롤하기 위한 투명 히트존(뷰포트와 동일한 사각형,
    // fillAlpha 0이라 안 그려지고 입력 판정만 한다). 휠은 이 존을 직접 보고 있을 때만 동작하고,
    // 드래그는 pointerdown을 이 존에서 시작한 뒤 pointer가 존 밖으로 나가도(빠르게 드래그해도)
    // 계속 추적되도록 scene 전역 pointermove/pointerup을 쓴다.
    this.messageScrollZone = scene.add
      .rectangle(
        viewportLeftAbs + this.viewportWidth / 2,
        this.viewportTop + this.viewportHeight / 2,
        this.viewportWidth,
        this.viewportHeight,
        0x000000,
        0
      )
      .setScrollFactor(0)
      .setDepth(DEPTH_MESSAGES)
      .setInteractive()
      .setVisible(false);

    this.messageScrollZone.on("wheel", (_pointer: Phaser.Input.Pointer, _dx: number, dy: number) => {
      this.setScrollUp(this.scrollUp - dy);
    });
    this.messageScrollZone.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.isDraggingScroll = true;
      this.dragStartPointerY = pointer.y;
      this.dragStartScrollUp = this.scrollUp;
      // 메시지 영역을 직접 클릭해도(스크롤 드래그 시작과 별개로) 내러티브 모드면 다음 줄로 넘어간다.
      this.advanceNarration();
    });
    scene.input.on("pointermove", this.handlePointerMove);
    scene.input.on("pointerup", this.handlePointerUp);
    scene.input.on("pointerupoutside", this.handlePointerUp);
    // 내러티브 모드 전용 - 스페이스/엔터로도 다음 줄로 넘긴다. 일반 채팅 모드에선 advanceNarration()이
    // 자체 가드로 무시하고, 입력창에 포커스가 있을 땐 입력창의 keydown 리스너가 stopPropagation()으로
    // 이 전역 리스너까지 새지 않게 이미 막아준다.
    scene.input.keyboard!.on("keydown-SPACE", this.handleAdvanceKey);
    scene.input.keyboard!.on("keydown-ENTER", this.handleAdvanceKey);

    this.messageClipEnd = scene.add
      .stencil(0, 0, undefined, { stencilLayerMode: "clear" })
      .setScrollFactor(0)
      .setDepth(DEPTH_MESSAGE_CLIP_END)
      .setVisible(false);

    const inputX = panelX + inputLocalX;
    const inputY = panelY + inputRowY;
    this.inputDom = scene.add
      .dom(
        inputX,
        inputY,
        "input",
        `width:${inputWidth}px;height:34px;padding:6px 10px;border-radius:6px;` +
          "border:1px solid rgba(255,255,255,0.3);background:#2a2620;color:#ffffff;" +
          "font-size:14px;font-family:sans-serif;outline:none;"
      )
      .setScrollFactor(0)
      .setDepth(DEPTH_INPUT)
      .setVisible(false);

    this.inputNode = this.inputDom.node as HTMLInputElement;
    this.inputNode.type = "text";
    this.inputNode.placeholder = "메시지를 입력하세요";
    this.inputNode.addEventListener("keydown", (event: KeyboardEvent) => {
      // Phaser 전역 키 입력(WASD/ESC 등)으로 새는 걸 막는다. ESC는 그대로 올려보내 팝업이 닫히게 둔다.
      if (event.key !== "Escape") event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        this.handleSend();
      }
    });

    this.parts = [
      this.overlay,
      this.portraitImage,
      this.container,
      this.messageClipStart,
      this.messageContainer,
      this.messageScrollZone,
      this.messageClipEnd,
      this.inputDom,
      this.sendButton,
    ];
  }

  get displayObjects(): Phaser.GameObjects.GameObject[] {
    return [
      this.overlay,
      this.portraitImage,
      this.container,
      this.messageClipStart,
      this.messageContainer,
      this.messageScrollZone,
      this.messageClipEnd,
      this.inputDom,
    ];
  }

  // scene.input에 등록한 전역 리스너 - 참조를 들고 있어야 destroy()에서 정확히 off()할 수 있다.
  private readonly handlePointerMove = (pointer: Phaser.Input.Pointer) => {
    if (!this.isDraggingScroll) return;
    const deltaY = pointer.y - this.dragStartPointerY;
    this.setScrollUp(this.dragStartScrollUp + deltaY);
  };

  private readonly handlePointerUp = () => {
    this.isDraggingScroll = false;
  };

  private readonly handleAdvanceKey = () => {
    this.advanceNarration();
  };

  // UIStack이 ESC 처리 때 확인한다 - 내러티브 재생 중엔 ESC로 못 닫는다.
  get blocksEscapeClose(): boolean {
    return this.mode === "narration";
  }

  configure(characterId: string, partnerName: string) {
    this.mode = "chat";
    this.characterId = characterId;
    this.partnerName = partnerName;
    const key = portraitTextureKey(characterId);
    this.portraitImage
      .setTexture(this.scene.textures.exists(key) ? key : DEFAULT_PORTRAIT_TEXTURE_KEY)
      .setDisplaySize(this.portraitSize, this.portraitSize);
    this.setMood("neutral");
  }

  // 프롤로그/엔딩 등 스크립트된 내러티브를 재생한다. 입력창/전송 버튼은 항상 숨기고, 클릭/
  // 스페이스/엔터로 한 줄씩 타이핑 효과로 넘긴다. 마지막 줄 이후 한 번 더 넘기면(= 다 읽었다는
  // 입력) onFinished를 호출하고 일반 채팅 모드로 되돌아간다 - 실제로 닫는 건(UIStack.pop)
  // 호출자(GameManager) 몫이다.
  // 입력창/전송 버튼은 (open()이 다시 불리는 걸 기다리지 않고) 여기서 직접 숨긴다 - 엔딩처럼
  // 이미 "chat" 모드로 열려 대화 중이던 이 인스턴스가 그 자리에서 "narration"으로 전환되는
  // 경우, uiStack에는 이미 push되어 있어 open()이 다시 호출되지 않으므로 그때까지 기다리면
  // 채팅 모드의 입력창/전송 버튼이 그대로 남아 보인다.
  // portrait 인자를 주면(엔딩처럼 이미 만난 캐릭터와 대화 중이라면) 포트레이트를 계속 보여준다
  // - characterId/partnerName은 새로 받지 않고 직전 configure()로 이미 설정된 값을 그대로
  // 쓴다(= 호감도가 100이 된 바로 그 상대). 안 주면(프롤로그처럼 아직 안 만난 상태) 포트레이트는
  // 숨긴다.
  configureAsNarration(lines: string[], onFinished: () => void, portrait?: { mood?: string }) {
    this.mode = "narration";
    this.onNarrationFinished = onFinished;
    this.narrationLines = lines;
    this.narrationIndex = 0;
    this.clearMessages();
    this.inputDom.setVisible(false);
    this.sendButton.setVisible(false);
    if (portrait) {
      this.showPortraitInNarration = true;
      this.portraitImage.setVisible(true);
      this.setMood(portrait.mood ?? "neutral");
    } else {
      this.showPortraitInNarration = false;
      this.portraitImage.setVisible(false);
      this.partnerNameText.setText("프롤로그");
    }
    this.showNextNarrationLine();
  }

  private showNextNarrationLine() {
    if (this.narrationIndex >= this.narrationLines.length) return;
    const text = this.narrationLines[this.narrationIndex];
    this.narrationIndex += 1;
    this.addNarrationLine(text);
  }

  // 내러티브 줄 하나를 채팅 버블 없이(지문처럼) 한 글자씩 타이핑되는 효과로 그린다.
  private addNarrationLine(fullText: string) {
    const maxWidth = this.viewportWidth - NARRATION_PADDING_X * 2;
    const textObj = this.scene.add.text(-this.viewportWidth / 2 + NARRATION_PADDING_X, this.cursorY, "", {
      fontFamily: "sans-serif",
      fontSize: "15px",
      color: NARRATION_TEXT_COLOR,
      align: "left",
      lineSpacing: 6,
      wordWrap: { width: maxWidth },
    });
    this.messageContainer.add(textObj);
    this.scene.cameras.main.ignore(textObj);

    this.currentNarrationText = textObj;
    this.currentNarrationFullText = fullText;
    // 새 줄이 시작되는 지점이 뷰포트 안에 바로 보이도록 미리 맨 아래로 스크롤한다 - 안 그러면
    // 스크롤을 위로 올려둔 상태에서 클릭했을 때 다음 줄이 화면 밖에서 타이핑되다가 끝나고서야
    // 갑자기 튀어나와 보인다.
    this.scrollToBottom();

    if (fullText.length === 0) {
      this.finishTypingLine();
      return;
    }

    this.isTyping = true;
    let shown = 0;
    this.typingTimer = this.scene.time.addEvent({
      delay: NARRATION_TYPE_DELAY_MS,
      repeat: fullText.length - 1,
      callback: () => {
        shown += 1;
        textObj.setText(fullText.slice(0, shown));
        // 줄이 길어서 두 줄 이상으로 늘어나는 도중에도 계속 맨 아래를 따라간다.
        this.scrollToBottom();
        if (shown >= fullText.length) this.finishTypingLine();
      },
    });
  }

  // 타이핑 도중 클릭/입력이 오면(advanceNarration) 애니메이션을 건너뛰고 바로 완성한다 -
  // 흔한 VN 관례. 자연 완료 시에도 같은 경로로 마무리해서 다음 줄 위치(cursorY)를 잡는다.
  private finishTypingLine() {
    this.typingTimer?.remove();
    this.typingTimer = null;
    if (this.currentNarrationText) {
      this.currentNarrationText.setText(this.currentNarrationFullText);
      this.cursorY += this.currentNarrationText.height + NARRATION_LINE_GAP;
    }
    this.isTyping = false;
    this.currentNarrationText = null;
    this.currentNarrationFullText = "";
    this.scrollToBottom();
  }

  private advanceNarration() {
    if (this.mode !== "narration") return;
    if (this.isTyping) {
      this.finishTypingLine();
      return;
    }
    if (this.narrationIndex < this.narrationLines.length) {
      this.showNextNarrationLine();
    } else {
      this.finishNarration();
    }
  }

  private finishNarration() {
    const onFinished = this.onNarrationFinished;
    this.mode = "chat";
    this.onNarrationFinished = null;
    this.narrationLines = [];
    this.narrationIndex = 0;
    this.clearMessages();
    onFinished?.();
  }

  private clearMessages() {
    this.typingTimer?.remove();
    this.typingTimer = null;
    this.isTyping = false;
    this.currentNarrationText = null;
    this.currentNarrationFullText = "";
    this.messageContainer.removeAll(true);
    this.cursorY = 0;
    this.scrollUp = 0;
    this.applyScrollPosition();
  }

  private setMood(mood: string) {
    const style = MOOD_STYLES[mood] ?? DEFAULT_MOOD_STYLE;
    if (style.tint === null) {
      this.portraitImage.clearTint();
    } else {
      this.portraitImage.setTint(style.tint);
    }
    this.partnerNameText.setText(style.label ? `${this.partnerName} (${style.label})` : this.partnerName);
  }

  open() {
    this.parts.forEach((part) => part.setVisible(true));
    if (this.mode === "narration") {
      // 내러티브 모드에선 입력창/전송 버튼을 다시 숨긴다(위 forEach가 전부 켜놓은 직후).
      // 포트레이트는 showPortraitInNarration이 켜져 있을 때만(엔딩처럼 이미 만난 캐릭터) 보여주고,
      // 아니면(프롤로그처럼 아직 "만나기 전") 계속 숨긴다.
      this.inputDom.setVisible(false);
      this.sendButton.setVisible(false);
      if (!this.showPortraitInNarration) this.portraitImage.setVisible(false);
    } else {
      this.inputNode.value = "";
      this.inputNode.focus();
    }
  }

  close() {
    this.parts.forEach((part) => part.setVisible(false));
    this.inputNode.blur();
  }

  destroy() {
    this.typingTimer?.remove();
    this.scene.input.off("pointermove", this.handlePointerMove);
    this.scene.input.off("pointerup", this.handlePointerUp);
    this.scene.input.off("pointerupoutside", this.handlePointerUp);
    this.scene.input.keyboard?.off("keydown-SPACE", this.handleAdvanceKey);
    this.scene.input.keyboard?.off("keydown-ENTER", this.handleAdvanceKey);

    this.overlay.destroy();
    this.portraitImage.destroy();
    this.container.destroy();
    this.messageClipStart.destroy();
    this.messageContainer.destroy();
    this.messageScrollZone.destroy();
    this.messageClipEnd.destroy();
    this.inputDom.destroy();
  }

  private async handleSend() {
    if (this.sending) return;
    const value = this.inputNode.value.trim();
    if (!value) return;

    this.inputNode.value = "";
    this.addMessage("me", value);
    this.sending = true;

    try {
      const { text, mood, affinity } = await this.sendMessage(this.characterId, value);
      this.addMessage("other", text);
      this.setMood(mood);
      this.onAffinityChanged?.(this.characterId, affinity);
    } catch {
      this.addMessage("other", "(연결에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.)");
    } finally {
      this.sending = false;
    }
  }

  private addMessage(sender: Sender, text: string) {
    const maxTextWidth = BUBBLE_MAX_WIDTH - BUBBLE_PADDING_X * 2;

    const textObj = this.scene.add.text(0, 0, text, {
      fontFamily: "sans-serif",
      fontSize: "14px",
      color: "#1c1a17",
      align: "left",
      wordWrap: { width: maxTextWidth },
    });

    const bubbleWidth = textObj.width + BUBBLE_PADDING_X * 2;
    const bubbleHeight = textObj.height + BUBBLE_PADDING_Y * 2;
    textObj.setPosition(-bubbleWidth / 2 + BUBBLE_PADDING_X, -bubbleHeight / 2 + BUBBLE_PADDING_Y);

    const bubbleBg = this.scene.add
      .rectangle(0, 0, bubbleWidth, bubbleHeight, sender === "me" ? 0xf2c14e : 0xf1ede4, 1)
      .setStrokeStyle(1, 0x000000, sender === "me" ? 0.12 : 0.08);

    const halfViewport = this.viewportWidth / 2;
    const bubbleX =
      sender === "me"
        ? halfViewport - BUBBLE_MARGIN - bubbleWidth / 2
        : -halfViewport + BUBBLE_MARGIN + bubbleWidth / 2;
    const bubbleY = this.cursorY + bubbleHeight / 2;

    const bubble = this.scene.add.container(bubbleX, bubbleY, [bubbleBg, textObj]);
    this.messageContainer.add(bubble);
    // 메시지 버블은 매번 새로 생기는 오브젝트라, 생성 시점에 직접 메인(게임 월드) 카메라의
    // ignore 목록에 넣어줘야 한다. UI 카메라 설정(GameManager.setupCamera)은 시작 시점에
    // 한 번만 돌기 때문에, 그 이후 새로 생기는 자식은 자동으로 포함되지 않는다.
    this.scene.cameras.main.ignore(bubble);

    this.cursorY += bubbleHeight + BUBBLE_GAP;
    this.scrollToBottom();
  }

  // 새 메시지가 오면 항상 맨 아래로 스냅한다(스크롤 위치 초기화).
  private scrollToBottom() {
    this.scrollUp = 0;
    this.applyScrollPosition();
  }

  // cursorY는 "완결된" 콘텐츠 높이라 타이핑 중인 줄은 아직 안 반영돼 있다 - 스크롤 계산엔
  // 지금 타이핑 중인 줄의 현재(아직 다 안 채워졌을 수 있는) 높이까지 더해야 그 줄을 계속
  // 따라간다.
  private contentHeight(): number {
    return this.cursorY + (this.currentNarrationText?.height ?? 0);
  }

  private setScrollUp(value: number) {
    const maxScrollUp = Math.max(0, this.contentHeight() - this.viewportHeight);
    this.scrollUp = Phaser.Math.Clamp(value, 0, maxScrollUp);
    this.applyScrollPosition();
  }

  private applyScrollPosition() {
    const overflow = Math.max(0, this.contentHeight() - this.viewportHeight);
    this.messageContainer.y = this.viewportTop - overflow + this.scrollUp;
  }
}
