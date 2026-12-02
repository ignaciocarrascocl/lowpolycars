import * as THREE from 'three';

export default class CameraController {
  constructor(renderer) {
    this.camera = null;
    this.renderer = renderer;

    this.mode = 'menu';
    this.elapsed = 0;

    this.currentPosition = new THREE.Vector3();
    this.targetPosition = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.targetLookAt = new THREE.Vector3();

    this.speedTransitionFactor = 0;
    this.currentRoll = 0;
    this.shakeIntensity = 0;

    // FOV se AMPLÍA a mayor velocidad para dar auténtica sensación de vértigo arcade
    this.lowSpeedConfig = {
      height: 2.55,
      distance: 5.4,
      fov: 64,
    };

    this.highSpeedConfig = {
      height: 1.92,
      distance: 4.55,
      fov: 88,
    };

    this.setupCamera();
    this.onResizeBound = () => this.onWindowResize();
    window.addEventListener('resize', this.onResizeBound);
  }

  setupCamera() {
    this.camera = new THREE.PerspectiveCamera(
      64,
      window.innerWidth / window.innerHeight,
      0.1,
      1200,
    );

    this.currentPosition.set(3, 2, -4);
    this.targetPosition.copy(this.currentPosition);
    this.currentLookAt.set(0, 0.5, 0);
    this.targetLookAt.copy(this.currentLookAt);
  }

  setMode(mode) {
    this.mode = mode;
  }

  triggerShake(amount = 0.8) {
    this.shakeIntensity = Math.min(2.4, Math.max(this.shakeIntensity, amount));
  }

  snapToTarget(playerController) {
    if (!playerController || !playerController.carModel) return;
    const carPos = playerController.carModel.position;

    if (this.mode === 'menu') {
      this.currentPosition.set(carPos.x + 3.2, carPos.y + 1.55, carPos.z + 4.8);
      this.currentLookAt.set(carPos.x - 0.5, carPos.y + 0.85, carPos.z - 16);
      this.camera.fov = 56;
    } else {
      this.speedTransitionFactor = 0;
      this.currentRoll = 0;
      this.currentPosition.set(
        carPos.x * 0.9,
        carPos.y + this.lowSpeedConfig.height,
        carPos.z + this.lowSpeedConfig.distance,
      );
      this.currentLookAt.set(carPos.x * 0.9, carPos.y + 0.65, carPos.z - 14);
      this.camera.fov = this.lowSpeedConfig.fov;
    }

    this.targetPosition.copy(this.currentPosition);
    this.targetLookAt.copy(this.currentLookAt);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);
    this.camera.updateProjectionMatrix();
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  updateCamera(playerController, deltaTime = 0.016) {
    if (!playerController || !playerController.carModel) return;

    this.elapsed += deltaTime;
    const carPos = playerController.carModel.position;

    if (this.mode === 'menu') {
      // Vista heroica en diagonal trasera mostrando el coche, las palmeras, el mar y el sol OutRun al fondo
      const swayX = Math.sin(this.elapsed * 0.5) * 0.7;
      const swayY = Math.cos(this.elapsed * 0.35) * 0.14;

      this.targetPosition.set(
        carPos.x + 3.1 + swayX,
        carPos.y + 1.55 + swayY,
        carPos.z + 4.8,
      );
      this.targetLookAt.set(carPos.x - 0.6, carPos.y + 0.9, carPos.z - 18);

      const t = 1 - Math.exp(-4.5 * deltaTime);
      this.currentPosition.lerp(this.targetPosition, t);
      this.currentLookAt.lerp(this.targetLookAt, t);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56, t);
      this.camera.position.copy(this.currentPosition);
      this.camera.lookAt(this.currentLookAt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const speedRatio = playerController.getSpeedRatio();
    const easingSpeed = 1 - Math.exp(-4.0 * deltaTime);
    this.speedTransitionFactor +=
      (speedRatio - this.speedTransitionFactor) * easingSpeed;

    const height = THREE.MathUtils.lerp(
      this.lowSpeedConfig.height,
      this.highSpeedConfig.height,
      this.speedTransitionFactor,
    );
    const distance = THREE.MathUtils.lerp(
      this.lowSpeedConfig.distance,
      this.highSpeedConfig.distance,
      this.speedTransitionFactor,
    );
    const baseFov = THREE.MathUtils.lerp(
      this.lowSpeedConfig.fov,
      this.highSpeedConfig.fov,
      this.speedTransitionFactor,
    );
    const targetFov = baseFov + (playerController.nitroActive ? 10 : 0);

    this.targetPosition.set(carPos.x * 0.88, carPos.y + height, carPos.z + distance);
    this.targetLookAt.set(carPos.x * 0.92, carPos.y + 0.68, carPos.z - 15);

    const posLerp = 1 - Math.exp(-11 * deltaTime);
    this.currentPosition.lerp(this.targetPosition, posLerp);
    this.currentLookAt.lerp(this.targetLookAt, posLerp);

    const finalPos = this.currentPosition.clone();

    // Micro-vibración de alta velocidad + sacudida de impacto
    const highSpeedBuzz =
      playerController.nitroActive
        ? 0.045
        : speedRatio > 0.78
          ? (speedRatio - 0.78) * 0.1
          : 0;
    const totalJitter = this.shakeIntensity + highSpeedBuzz;

    if (totalJitter > 0.005) {
      finalPos.x += (Math.random() - 0.5) * totalJitter;
      finalPos.y += (Math.random() - 0.5) * totalJitter * 0.7;
    }

    if (this.shakeIntensity > 0.01) {
      this.shakeIntensity *= Math.exp(-8 * deltaTime);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.copy(finalPos);
    this.camera.lookAt(this.currentLookAt);

    // Inclinación dinámica (roll) al cortar de carril
    const targetRoll = -playerController.getLateralSteerFactor() * 0.045;
    this.currentRoll = THREE.MathUtils.lerp(
      this.currentRoll,
      targetRoll,
      1 - Math.exp(-10 * deltaTime),
    );
    this.camera.rotateZ(this.currentRoll);

    this.camera.fov = THREE.MathUtils.lerp(
      this.camera.fov,
      targetFov,
      1 - Math.exp(-7 * deltaTime),
    );
    this.camera.updateProjectionMatrix();
  }

  getCamera() {
    return this.camera;
  }

  destroy() {
    window.removeEventListener('resize', this.onResizeBound);
  }
}
