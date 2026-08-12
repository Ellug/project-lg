// 상호작용 가능한 물체가 공통으로 구현하는 인터페이스.
// InteractionManager는 이 인터페이스만 알고 있으면 되고, 구체적인 물체 종류(입구/카운터/책상)는 몰라도 된다.
export interface Interactable {
  readonly gx: number;
  readonly gy: number;
  readonly label: string;
  interact(): string;
}
