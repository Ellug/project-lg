import type { Interactable, InteractionResult } from "./Interactable";

export class StudyDeskInteractable implements Interactable {
  readonly label = "열람석";
  private occupied = false;

  constructor(
    readonly gx: number,
    readonly gy: number
  ) {}

  interact(): InteractionResult {
    this.occupied = !this.occupied;
    const message = this.occupied ? "자리에 앉아 책을 펼쳤다." : "자리에서 일어났다.";
    return { kind: "message", title: this.label, message };
  }
}
