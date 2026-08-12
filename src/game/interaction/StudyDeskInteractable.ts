import type { Interactable } from "./Interactable";

export class StudyDeskInteractable implements Interactable {
  readonly label = "열람석";
  private occupied = false;

  constructor(
    readonly gx: number,
    readonly gy: number
  ) {}

  interact(): string {
    this.occupied = !this.occupied;
    return this.occupied ? "자리에 앉아 책을 펼쳤다." : "자리에서 일어났다.";
  }
}
