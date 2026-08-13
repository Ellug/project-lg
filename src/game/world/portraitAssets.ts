// 채팅 초상화 에셋 규칙을 한 곳에서만 정의한다. MainScene.preload()가 이 목록으로 실제
// 이미지를 로드 시도하고, textures.ts의 절차적 플레이스홀더와 ChatDialog의 텍스처 조회가
// 전부 같은 키 공식(portraitTextureKey)을 써서, "실제 파일이 있으면 그걸 쓰고 없으면
// 플레이스홀더로 대체"가 키 충돌 없이 자동으로 성립한다.
//
// 새 캐릭터의 초상화를 추가하려면:
//   1. public/game/portraits/{characterId}.png 에 정사각형 PNG를 넣는다(알파 배경 권장).
//   2. 아래 PORTRAIT_CHARACTER_IDS 배열에 그 characterId를 추가한다.
// 파일이 아직 없어도 게임은 깨지지 않는다 - textures.ts가 절차적 플레이스홀더로 대체한다.

export const PORTRAIT_CHARACTER_IDS = ["librarian"] as const;

export function portraitTextureKey(characterId: string): string {
  return `portrait-${characterId}`;
}

export function portraitAssetPath(characterId: string): string {
  return `/game/portraits/${characterId}.png`;
}
