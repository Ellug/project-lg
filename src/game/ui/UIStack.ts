// 팝업/메뉴처럼 "열려있는 화면"을 스택으로 관리한다.
// ESC의 의미가 상황에 따라 달라지는 걸(열려있는 팝업을 닫기 vs 메뉴 열기) 이 스택 하나로 통일한다:
// 스택이 비어있지 않으면 맨 위 화면을 닫고, 비어있으면 전달받은 화면(보통 메뉴)을 새로 연다.
export interface UIScreen {
  open(): void;
  close(): void;
  // true인 동안은 ESC로 못 닫는다(예: 프롤로그 내러티브). 기본은 닫힘(=ESC로 닫힘)과 동일하게
  // undefined를 falsy로 취급한다.
  readonly blocksEscapeClose?: boolean;
}

export class UIStack {
  private readonly stack: UIScreen[] = [];

  get isOpen(): boolean {
    return this.stack.length > 0;
  }

  push(screen: UIScreen) {
    screen.open();
    this.stack.push(screen);
  }

  pop() {
    const screen = this.stack.pop();
    screen?.close();
  }

  handleEscape(fallbackScreen: UIScreen) {
    if (this.stack.length > 0) {
      if (this.stack[this.stack.length - 1].blocksEscapeClose) return;
      this.pop();
    } else {
      this.push(fallbackScreen);
    }
  }

  clear() {
    while (this.stack.length > 0) {
      this.pop();
    }
  }
}
