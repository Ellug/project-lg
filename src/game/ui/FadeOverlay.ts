import Phaser from "phaser";

const DEFAULT_FADE_DURATION = 400;

// 화면 전체를 검게 덮는 페이드 전용 오버레이(하루가 넘어가는 것 같은 상태 전환을 사용자에게
// 명시적으로 보여주기 위한 연출). 카메라가 메인/UI 두 개로 나뉘어 있어서 Phaser의 카메라 FX
// (camera.fadeOut/fadeIn)를 쓰면 한쪽 카메라만 어두워지므로, 대신 다른 UI들과 동일하게
// uiCamera에서만 그려지는 전용 사각형을 하나 두고(GameManager.setupCamera가 mainCamera에서
// ignore) 알파값을 트윈한다.
export class FadeOverlay {
  private readonly rect: Phaser.GameObjects.Rectangle;

  constructor(private readonly scene: Phaser.Scene) {
    this.rect = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 1)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(1_000_000)
      .setAlpha(0);
  }

  get displayObject(): Phaser.GameObjects.GameObject {
    return this.rect;
  }

  // 암전(alpha 0->1) -> onBlack(화면이 까맣게 덮인 동안 상태를 바꾼다) -> 원복(1->0) -> onComplete.
  playTransition(duration = DEFAULT_FADE_DURATION, onBlack?: () => void, onComplete?: () => void) {
    this.scene.tweens.add({
      targets: this.rect,
      alpha: 1,
      duration,
      onComplete: () => {
        onBlack?.();
        this.scene.tweens.add({
          targets: this.rect,
          alpha: 0,
          duration,
          onComplete: () => onComplete?.(),
        });
      },
    });
  }

  destroy() {
    this.rect.destroy();
  }
}
