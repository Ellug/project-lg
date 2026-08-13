import type { Interactable, InteractionResult } from "./Interactable";

export class CounterInteractable implements Interactable {
  readonly label = "말걸기";

  constructor(
    readonly gx: number,
    readonly gy: number
  ) {}

  interact(): InteractionResult {
    return { kind: "chat", characterId: "librarian", partnerName: "사서" };
  }
}
