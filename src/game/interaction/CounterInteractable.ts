import type { Interactable } from "./Interactable";

const GREETINGS = [
  '사서: "어서오세요. 찾으시는 책이 있으신가요?"',
  '사서: "반납은 저쪽 반납함을 이용해 주세요."',
  '사서: "오늘도 좋은 하루 되세요."',
];

export class CounterInteractable implements Interactable {
  readonly label = "사서 카운터";
  private greetingIndex = 0;

  constructor(
    readonly gx: number,
    readonly gy: number
  ) {}

  interact(): string {
    const message = GREETINGS[this.greetingIndex % GREETINGS.length];
    this.greetingIndex += 1;
    return message;
  }
}
