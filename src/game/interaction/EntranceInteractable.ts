import type { Interactable, InteractionResult } from "./Interactable";

export class EntranceInteractable implements Interactable {
  readonly label = "입구";

  constructor(
    readonly gx: number,
    readonly gy: number,
    private readonly onGoHome: () => void
  ) {}

  interact(): InteractionResult {
    return {
      kind: "confirm",
      title: "귀가하시겠습니까?",
      message: "귀가 하면 오늘의 일정은 종료되고 다음날로 진행됩니다.",
      onConfirm: () => this.onGoHome(),
    };
  }
}
