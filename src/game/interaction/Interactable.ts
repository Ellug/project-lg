// 상호작용 결과: 하단 배너 메시지 / 화면 중앙 확인 팝업 / 대화창 중 하나.
// InteractionManager/GameManager는 이 결과의 kind만 보고 어떤 UI를 띄울지 결정한다.
export type InteractionResult =
  | { kind: "message"; title: string; message: string }
  | { kind: "confirm"; title: string; message: string; onConfirm: () => void }
  | { kind: "chat"; characterId: string; partnerName: string };

// 상호작용 가능한 물체가 공통으로 구현하는 인터페이스.
// InteractionManager는 이 인터페이스만 알고 있으면 되고, 구체적인 물체 종류(입구/카운터/책상)는 몰라도 된다.
export interface Interactable {
  readonly gx: number;
  readonly gy: number;
  readonly label: string;
  interact(): InteractionResult;
}
