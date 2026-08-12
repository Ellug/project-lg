import type { Interactable } from "./Interactable";

export class EntranceInteractable implements Interactable {
  readonly label = "입구";

  constructor(
    readonly gx: number,
    readonly gy: number
  ) {}

  interact(): string {
    return "도서관 입구입니다. 이용 시간은 09:00 ~ 22:00 입니다.";
  }
}
