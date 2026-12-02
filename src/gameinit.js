import * as THREE from 'three';
import GuiManager from './guiManager.js';
import RoadManager from './roadManager.js';
import PlayerController from './playerController.js';
import TrafficManager from './trafficManager.js';
import CameraController from './cameraController.js';
import PostProcessingManager from './postProcessing.js';
import PickupManager from './pickupManager.js';
import StorageManager from './storageManager.js';
import AudioManager from './audioManager.js';
import SkyEnvironment from './skyEnvironment.js';
import { DebrisEffect, SpeedLinesEffect } from './effects.js';
import { BIOMES, GAME_CONSTANTS, getCarConfig } from './gameConfig.js';

export default class GameInit {
  constructor(container, { onStateChange = null } = {}) {
    this.container = container;
    this.onStateChange = onStateChange;

    this.scene = new THREE.Scene();
    this.camera = null;
    this.renderer = null;
    this.cameraController = null;
    this.guiManager = null;
    this.directionalLight = null;
    this.ambientLight = null;
    this.hemiLight = null;

    this.skyEnvironment = null;
    this.roadManager = null;
    this.playerController = null;
    this.trafficManager = null;
    this.pickupManager = null;
    this.debrisEffect = null;
    this.speedLinesEffect = null;
    this.postProcessing = null;

    this.storageManager = new StorageManager();
    this.audioManager = new AudioManager(this.storageManager.getData().muted);

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.disposed = false;

    this.state = 'loading';
    this.previewCarId = this.storageManager.getData().selectedCarId;

    this.score = 0;
    this.distanceMeters = 0;
    this.currentBiomeIndex = 0;
    this.biomeBanner = null;
    this.biomeBannerTimer = 0;

    this.nearMissCount = 0;
    this.nearMissCombo = 1;
    this.comboTimer = 0;
    this.wrongWayTime = 0;
    this.wrongWayActive = false;
    this.topSpeedKmh = 0;
    this.durability = GAME_CONSTANTS.MAX_DURABILITY;
    this.wreckTimer = 0;
    this.wreckReason = '';
    this.isNewHighScore = false;
    this.newlyUnlockedCars = [];

    this.toastCounter = 0;
    this.activeToast = null;
    this.toastTimer = 0;
    this.hudSyncTimer = 0;

    this.onResizeBound = () => this.onWindowResize();
    this.onKeyDownBound = (e) => this.handleGlobalKeyDown(e);
    this.onVisibilityBound = () => this.handleVisibilityChange();

    this.init();
  }

  async init() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.container.appendChild(this.renderer.domElement);

    this.setupCamera();
    this.setupLights();
    this.setupGameSystems();

    window.addEventListener('resize', this.onResizeBound);
    document.addEventListener('keydown', this.onKeyDownBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    this.emitState();
    this.animate();

    try {
      await Promise.all([
        this.roadManager.initPromise,
        this.playerController.initPromise,
        this.trafficManager.initPromise,
        this.pickupManager.initPromise,
        this.debrisEffect.initPromise,
      ]);
    } catch (err) {
      console.error('Error cargando recursos 3D:', err);
    }

    if (this.disposed) return;

    this.setupGui();
    this.state = 'menu';
    this.cameraController.setMode('menu');
    this.cameraController.snapToTarget(this.playerController);
    this.emitState();
  }

  setupCamera() {
    this.cameraController = new CameraController(this.renderer);
    this.camera = this.cameraController.getCamera();
  }

  setupLights() {
    // Iluminación cálida y vibrante de hora dorada (OutRun / Horizon Chase)
    this.hemiLight = new THREE.HemisphereLight(0x87ceff, 0xffb36b, 1.35);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffeacc, 0.55);
    this.scene.add(this.ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xfff1cc, 2.25);
    this.directionalLight.position.set(-45, 65, -65);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.mapSize.width = 2048;
    this.directionalLight.shadow.mapSize.height = 2048;
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 180;
    this.directionalLight.shadow.camera.left = -55;
    this.directionalLight.shadow.camera.right = 55;
    this.directionalLight.shadow.camera.top = 55;
    this.directionalLight.shadow.camera.bottom = -55;
    this.directionalLight.shadow.bias = -0.00008;
    this.directionalLight.shadow.normalBias = 0.015;
    this.scene.add(this.directionalLight);
    this.scene.add(this.directionalLight.target);
  }

  setupGameSystems() {
    const startBiome = BIOMES[0];
    this.scene.background = new THREE.Color(startBiome.fogColor);
    this.scene.fog = new THREE.Fog(startBiome.fogColor, 160, 490);

    this.skyEnvironment = new SkyEnvironment(this.scene);
    this.roadManager = new RoadManager(this.scene);
    this.playerController = new PlayerController(
      this.scene,
      this.roadManager,
      this.previewCarId,
      this.audioManager,
    );
    this.trafficManager = new TrafficManager(this.scene, this.roadManager);
    this.pickupManager = new PickupManager(
      this.scene,
      this.roadManager,
      this.trafficManager,
    );
    this.debrisEffect = new DebrisEffect(this.scene);
    this.speedLinesEffect = new SpeedLinesEffect(this.scene);

    if (this.camera && this.renderer) {
      this.postProcessing = new PostProcessingManager(
        this.renderer,
        this.scene,
        this.camera,
      );
    }
  }

  setupGui() {
    if (!this.playerController?.carModel) return;
    this.guiManager = new GuiManager(
      this.scene,
      this.playerController.carModel,
      this.directionalLight,
      this.ambientLight,
      this.roadManager,
      this.playerController,
    );
    this.guiManager.setCamera(this.camera);
    if (this.postProcessing) {
      this.guiManager.setPostProcessing(this.postProcessing);
    }
  }

  updateSunShadowRig(playerPos) {
    if (!this.directionalLight) return;
    this.directionalLight.position.set(playerPos.x - 42, 62, playerPos.z - 68);
    this.directionalLight.target.position.set(playerPos.x, 0, playerPos.z - 22);
    this.directionalLight.target.updateMatrixWorld();
  }

  handleGlobalKeyDown(event) {
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (this.state === 'playing') {
        event.preventDefault();
        this.pauseGame();
      } else if (this.state === 'paused' && event.code === 'KeyP') {
        event.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if ((event.code === 'KeyR' || event.code === 'Enter') && this.state === 'gameover') {
      event.preventDefault();
      this.startGame();
    }
  }

  handleVisibilityChange() {
    if (document.hidden && this.state === 'playing') {
      this.pauseGame();
    }
  }

  selectCar(carId) {
    this.previewCarId = carId;
    this.playerController.setCar(carId);
    if (this.storageManager.isCarUnlocked(carId)) {
      this.storageManager.setSelectedCar(carId);
    }
    this.audioManager.play('uiClick');
    this.emitState();
  }

  startGame() {
    if (this.state === 'loading') return;

    this.audioManager.init();
    this.audioManager.play('uiClick');

    const save = this.storageManager.getData();
    const activeCarId = this.storageManager.isCarUnlocked(this.previewCarId)
      ? this.previewCarId
      : save.selectedCarId;

    this.previewCarId = activeCarId;
    this.storageManager.setSelectedCar(activeCarId);
    this.playerController.setCar(activeCarId);

    this.currentBiomeIndex = 0;
    this.roadManager.reset();
    this.skyEnvironment.reset();
    this.trafficManager.reset();
    this.pickupManager.reset();
    this.debrisEffect.clear();
    this.speedLinesEffect.clear();
    this.playerController.reset({ lane: 2 });
    this.playerController.setControlsEnabled(true);

    this.score = 0;
    this.distanceMeters = 0;
    this.nearMissCount = 0;
    this.nearMissCombo = 1;
    this.comboTimer = 0;
    this.wrongWayTime = 0;
    this.wrongWayActive = false;
    this.topSpeedKmh = this.playerController.getKmh();
    this.durability = GAME_CONSTANTS.MAX_DURABILITY;
    this.wreckTimer = 0;
    this.wreckReason = '';
    this.isNewHighScore = false;
    this.newlyUnlockedCars = [];
    this.activeToast = null;
    this.toastTimer = 0;

    this.showBiomeBanner(BIOMES[0].badge);

    this.state = 'playing';
    this.cameraController.setMode('playing');
    this.cameraController.snapToTarget(this.playerController);

    this.audioManager.startBgm();
    this.audioManager.startEngine();
    this.clock.getDelta();
    this.emitState();
  }

  showBiomeBanner(text) {
    this.toastCounter += 1;
    this.biomeBanner = { id: this.toastCounter, text };
    this.biomeBannerTimer = 2.6;
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.playerController.setControlsEnabled(false);
    this.audioManager.stopEngine();
    this.emitState();
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.playerController.setControlsEnabled(true);
    this.audioManager.startEngine();
    this.clock.getDelta();
    this.emitState();
  }

  returnToMenu() {
    this.audioManager.play('uiClick');
    this.audioManager.stopEngine();
    this.audioManager.stopBgm();

    this.currentBiomeIndex = 0;
    this.roadManager.reset();
    this.skyEnvironment.reset();
    this.trafficManager.reset();
    this.pickupManager.reset();
    this.debrisEffect.clear();
    this.speedLinesEffect.clear();

    const save = this.storageManager.getData();
    this.previewCarId = save.selectedCarId;
    this.playerController.setCar(this.previewCarId);
    this.playerController.reset({ lane: 2 });
    this.playerController.setControlsEnabled(false);

    this.state = 'menu';
    this.cameraController.setMode('menu');
    this.cameraController.snapToTarget(this.playerController);
    this.emitState();
  }

  toggleMute() {
    const next = !this.audioManager.isMuted();
    this.audioManager.setMuted(next);
    this.storageManager.setMuted(next);
    this.emitState();
  }

  emitToast(text, tone = 'info') {
    this.toastCounter += 1;
    this.activeToast = { id: this.toastCounter, text, tone };
    this.toastTimer = 1.65;
  }

  triggerWreck(reason, hitCar) {
    this.state = 'wrecking';
    this.wreckTimer = GAME_CONSTANTS.WRECK_DURATION_SEC;
    this.wreckReason = reason;

    const playerPos = this.playerController.getPosition();
    const forwardWorldSpeed =
      this.playerController.getVelocity() * GAME_CONSTANTS.WORLD_SPEED_FACTOR;

    this.playerController.setControlsEnabled(false);
    this.playerController.setWrecked(true);
    this.speedLinesEffect.clear();

    if (hitCar) {
      this.trafficManager.removeCar(hitCar);
    }

    this.debrisEffect.spawnWreckExplosion(playerPos, forwardWorldSpeed);
    this.cameraController.triggerShake(2.0);

    this.audioManager.stopEngine();
    this.audioManager.stopBgm();
    this.audioManager.play('collisionWreck');

    const result = this.storageManager.recordRun({
      score: this.score,
      distanceKm: this.distanceMeters / 1000,
    });
    this.isNewHighScore = result.isNewHighScore;
    this.newlyUnlockedCars = result.newlyUnlockedCars;

    if (this.newlyUnlockedCars.length > 0) {
      this.audioManager.play('carUnlock');
    }

    this.emitState();
  }

  onWindowResize() {
    if (this.cameraController) {
      this.cameraController.onWindowResize();
    }
    if (this.renderer) {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    if (this.postProcessing) {
      this.postProcessing.resize();
    }
  }

  animate() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.05);

    if (this.state === 'loading') {
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
      return;
    }

    if (this.state === 'menu') {
      this.playerController.update(delta, { autopilot: true });
      const playerPos = this.playerController.getPosition();
      this.roadManager.update(delta);
      this.skyEnvironment.update(delta, playerPos.z, BIOMES[0]);
      this.updateSunShadowRig(playerPos);
      this.trafficManager.update(delta, playerPos.z, {
        difficulty: 0,
        excludeLane: 2,
      });
      this.cameraController.updateCamera(this.playerController, delta);
    } else if (this.state === 'playing') {
      this.updatePlaying(delta);
    } else if (this.state === 'wrecking') {
      const playerPos = this.playerController.getPosition();
      this.debrisEffect.update(delta);
      this.skyEnvironment.update(delta, playerPos.z, BIOMES[this.currentBiomeIndex]);
      this.trafficManager.update(delta, playerPos.z, {
        difficulty: 0.4,
      });
      this.cameraController.updateCamera(this.playerController, delta);
      this.wreckTimer -= delta;
      if (this.wreckTimer <= 0) {
        this.state = 'gameover';
        this.emitState();
      }
    }

    if (this.postProcessing) {
      this.postProcessing.update(this.playerController);
    } else if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  updatePlaying(delta) {
    const prevZ = this.playerController.getPosition().z;

    this.playerController.update(delta, { autopilot: false });
    const playerPos = this.playerController.getPosition();
    const dz = Math.max(0, prevZ - playerPos.z);
    const metersGained = dz * 1.1;
    this.distanceMeters += metersGained;

    // Cambio dinámico de bioma cada 1.2 km
    const nextBiomeIdx =
      Math.floor(this.distanceMeters / GAME_CONSTANTS.BIOME_LENGTH_METERS) %
      BIOMES.length;
    if (nextBiomeIdx !== this.currentBiomeIndex) {
      this.currentBiomeIndex = nextBiomeIdx;
      const biome = BIOMES[this.currentBiomeIndex];
      this.roadManager.setBiome(biome);
      this.showBiomeBanner(biome.badge);
      this.emitState();
    }

    const activeBiome = BIOMES[this.currentBiomeIndex];
    this.roadManager.update(delta);
    this.skyEnvironment.update(delta, playerPos.z, activeBiome);
    this.updateSunShadowRig(playerPos);

    const difficulty = Math.min(1, this.distanceMeters / 5000);
    this.trafficManager.update(delta, playerPos.z, { difficulty });
    this.pickupManager.update(delta, playerPos.z, this.durability);
    this.debrisEffect.update(delta);

    const kmh = this.playerController.getKmh();
    if (kmh > this.topSpeedKmh) {
      this.topSpeedKmh = kmh;
    }

    const inWrongWayLane =
      playerPos.x < -0.5 ||
      (!this.playerController.movingLane && this.playerController.currentLane <= 1);

    if (inWrongWayLane) {
      this.wrongWayTime += delta;
      if (this.wrongWayTime >= GAME_CONSTANTS.WRONG_WAY_ACTIVATION_SEC) {
        this.wrongWayActive = true;
        this.playerController.addNitro(10 * delta);
      }
    } else {
      this.wrongWayTime = 0;
      this.wrongWayActive = false;
    }

    if (this.nearMissCombo > 1) {
      this.comboTimer -= delta;
      if (this.comboTimer <= 0) {
        this.nearMissCombo = 1;
        this.comboTimer = 0;
      }
    }

    const speedRatio = this.playerController.getSpeedRatio();
    const totalMult =
      (this.wrongWayActive ? 2 : 1) *
      (this.playerController.nitroActive ? 2 : 1) *
      this.nearMissCombo;

    this.score += metersGained * (0.7 + speedRatio * 1.5) * totalMult;

    this.audioManager.updateEngine(speedRatio, this.playerController.nitroActive);

    const playerBounds = this.playerController.getCollisionBounds();
    const cars = this.trafficManager.getTrafficCars();

    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i];
      const dx = Math.abs(playerPos.x - car.model.position.x);
      const dzCar = Math.abs(playerPos.z - car.model.position.z);

      const hit =
        dx < playerBounds.halfWidth + car.halfWidth &&
        dzCar < playerBounds.halfLength + car.halfLength;

      if (hit) {
        if (this.playerController.isInvulnerable()) continue;

        const isHeadOn =
          car.direction === 'incoming' &&
          (playerPos.x < 0 || this.playerController.currentLane <= 1) &&
          this.playerController.getVelocity() >= GAME_CONSTANTS.HEAD_ON_LETHAL_VELOCITY;

        if (isHeadOn) {
          this.triggerWreck('head_on', car);
          return;
        }

        this.durability -= 1;
        if (this.durability <= 0) {
          this.durability = 0;
          this.triggerWreck('durability', car);
          return;
        }

        this.trafficManager.removeCar(car);
        this.debrisEffect.spawnHitSparks(
          playerPos,
          this.playerController.getVelocity() * GAME_CONSTANTS.WORLD_SPEED_FACTOR,
        );
        this.playerController.applyHitPenalty();
        this.cameraController.triggerShake(1.1);
        this.nearMissCombo = 1;
        this.comboTimer = 0;
        this.audioManager.play('collisionHit');
        this.emitToast('¡IMPACTO! -1 Escudo', 'danger');
        this.emitState();
        continue;
      }

      const inPassWindow =
        car.model.position.z > playerPos.z - 0.8 &&
        car.model.position.z < playerPos.z + 5.2;
      if (
        !car.nearMissed &&
        inPassWindow &&
        dx < playerBounds.halfWidth + car.halfWidth + 1.65
      ) {
        car.nearMissed = true;
        this.nearMissCount += 1;
        this.nearMissCombo = Math.min(GAME_CONSTANTS.MAX_COMBO, this.nearMissCombo + 1);
        this.comboTimer = GAME_CONSTANTS.COMBO_DURATION_SEC;

        const bonus = Math.round(
          130 * this.nearMissCombo * (this.wrongWayActive ? 2 : 1),
        );
        this.score += bonus;
        this.playerController.addNitro(18);
        this.audioManager.play('nearMiss');
        this.emitToast(`¡CASI CHOQUE! +${bonus} (x${this.nearMissCombo})`, 'combo');
        this.emitState();
      }
    }

    if (this.pickupManager.checkPickup(playerPos, playerBounds)) {
      this.audioManager.play('pickupRepair');
      if (this.durability < GAME_CONSTANTS.MAX_DURABILITY) {
        this.durability += 1;
        this.emitToast('¡REPARACIÓN! +1 Escudo', 'heal');
      } else {
        this.score += 500;
        this.playerController.addNitro(35);
        this.emitToast('¡CAJA BONUS! +500 pts · +35% Nitro', 'bonus');
      }
      this.emitState();
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= delta;
      if (this.toastTimer <= 0) {
        this.activeToast = null;
        this.emitState();
      }
    }

    if (this.biomeBannerTimer > 0) {
      this.biomeBannerTimer -= delta;
      if (this.biomeBannerTimer <= 0) {
        this.biomeBanner = null;
        this.emitState();
      }
    }

    this.cameraController.updateCamera(this.playerController, delta);
    this.speedLinesEffect.update(
      delta,
      this.camera.position,
      speedRatio,
      this.playerController.nitroActive,
    );

    this.hudSyncTimer += delta;
    if (this.hudSyncTimer >= 0.04) {
      this.hudSyncTimer = 0;
      this.emitState();
    }
  }

  emitState() {
    if (!this.onStateChange) return;
    const save = this.storageManager.getData();
    const previewCar = getCarConfig(this.previewCarId);
    const activeBiome = BIOMES[this.currentBiomeIndex] || BIOMES[0];

    this.onStateChange({
      state: this.state,
      score: Math.floor(this.score),
      distanceKm: Number((this.distanceMeters / 1000).toFixed(2)),
      kmh: this.playerController ? this.playerController.getKmh() : 0,
      speedRatio: this.playerController ? this.playerController.getSpeedRatio() : 0,
      topSpeedKmh: this.topSpeedKmh,
      durability: this.durability,
      maxDurability: GAME_CONSTANTS.MAX_DURABILITY,
      nitro: this.playerController ? Math.round(this.playerController.nitro) : 0,
      nitroActive: this.playerController ? this.playerController.nitroActive : false,
      nitroReady: this.playerController
        ? this.playerController.nitro >= GAME_CONSTANTS.NITRO_MIN_ACTIVATE
        : false,
      nearMissCount: this.nearMissCount,
      nearMissCombo: this.nearMissCombo,
      wrongWayActive: this.wrongWayActive,
      biomeName: activeBiome.name,
      biomeBanner: this.biomeBanner,
      wreckReason: this.wreckReason,
      isNewHighScore: this.isNewHighScore,
      newlyUnlockedCars: this.newlyUnlockedCars,
      toast: this.activeToast,
      highScore: save.highScore,
      bestDistanceKm: save.bestDistanceKm,
      unlockedCars: save.unlockedCars,
      previewCar,
      previewCarUnlocked: save.unlockedCars.includes(previewCar.id),
      muted: save.muted,
    });
  }

  destroy() {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('keydown', this.onKeyDownBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.audioManager.stopEngine();
    this.audioManager.stopBgm();
    this.playerController?.destroy();
    this.cameraController?.destroy();
    this.guiManager?.destroy();
    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
