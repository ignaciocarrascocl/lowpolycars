import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TireSmokeEffect, TireTrailEffect } from './effects.js';
import { CARS, GAME_CONSTANTS, getCarConfig } from './gameConfig.js';

export default class PlayerController {
  constructor(scene, roadManager, initialCarId = 'sedan', audioManager = null) {
    this.scene = scene;
    this.roadManager = roadManager;
    this.audioManager = audioManager;

    this.carModels = {};
    this.carBounds = {};
    this.carConfig = getCarConfig(initialCarId);
    this.selectedCarId = this.carConfig.id;
    this.carModel = null;

    this.currentLane = 2;
    this.targetLane = 2;
    this.laneChangeSpeed = this.carConfig.laneChangeSpeed;
    this.movingLane = false;
    this.laneDirection = 0;
    this.queuedLaneDelta = 0;
    this.roadSurfaceY = 0.2;
    this.carHeight = 0.2;

    this.defaultSpeed = this.carConfig.defaultSpeed;
    this.velocity = this.defaultSpeed;
    this.minSpeed = this.carConfig.minSpeed;
    this.maxSpeed = this.carConfig.maxSpeed;
    this.speedFactor = GAME_CONSTANTS.WORLD_SPEED_FACTOR;

    this.forwardDirection = Math.PI;
    this.steeringAngle = Math.PI / 8;
    this.changeLanePhase = 0;

    this.increaseSpeed = false;
    this.decreaseSpeed = false;
    this.controlsEnabled = false;

    this.nitro = 0;
    this.nitroActive = false;
    this.invulnerableTimer = 0;
    this.wrecked = false;

    this.tailLights = [];
    this.tailLightMat = null;
    this.nitroFlames = [];
    this.sirenLeft = null;
    this.sirenRight = null;
    this.sirenTimer = 0;

    this.tireTrail = new TireTrailEffect(scene, {
      wheelDistance: 0.55,
      wheelBase: 1.4,
      groundOffset: 0.008,
    });
    this.tireSmoke = new TireSmokeEffect(scene);
    this.contactShadow = this.createContactShadow();

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.setupInputs();

    this.initPromise = this.init();
  }

  async init() {
    await this.preloadAllCars();
    this.setCar(this.selectedCarId);
    this.positionCar();
  }

  loadGltf(loader, url) {
    return new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
  }

  async preloadAllCars() {
    const loader = new GLTFLoader();
    await Promise.all(
      CARS.map(async (car) => {
        const gltf = await this.loadGltf(loader, `/models/cars/${car.file}`);
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material) {
              child.material = child.material.clone();
              if ('roughness' in child.material) {
                child.material.roughness = Math.min(child.material.roughness, 0.38);
              }
              if ('metalness' in child.material) {
                child.material.metalness = Math.max(child.material.metalness, 0.14);
              }
            }
          }
        });
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);

        this.carModels[car.id] = model;
        this.carBounds[car.id] = {
          halfWidth: size.x / 2,
          halfLength: size.z / 2,
          minY: box.min.y,
          minZ: box.min.z,
          maxY: box.max.y,
        };
      }),
    );
  }

  createContactShadow() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = this.roadSurfaceY + 0.006;
    this.scene.add(mesh);
    return mesh;
  }

  setCar(carId) {
    const config = getCarConfig(carId);
    this.carConfig = config;
    this.selectedCarId = config.id;
    this.minSpeed = config.minSpeed;
    this.defaultSpeed = config.defaultSpeed;
    this.maxSpeed = config.maxSpeed;
    this.laneChangeSpeed = config.laneChangeSpeed;
    if (!this.controlsEnabled) {
      this.velocity = config.defaultSpeed;
    }

    const template = this.carModels[config.id];
    if (!template) return;

    const prevPos = this.carModel ? this.carModel.position.clone() : null;
    const prevRotY = this.carModel ? this.carModel.rotation.y : this.forwardDirection;
    const prevRotZ = this.carModel ? this.carModel.rotation.z : 0;

    if (this.carModel) {
      this.scene.remove(this.carModel);
    }

    const instance = template.clone();
    instance.rotation.y = prevRotY;
    instance.rotation.z = prevRotZ;
    instance.scale.set(1, 1, 1);

    const bounds = this.carBounds[config.id];
    this.carHeight = this.roadSurfaceY - (bounds ? bounds.minY : 0) - 0.012;

    if (prevPos) {
      instance.position.set(prevPos.x, this.carHeight, prevPos.z);
    }

    if (this.contactShadow && bounds) {
      this.contactShadow.scale.set(bounds.halfWidth * 2.35, 1, bounds.halfLength * 2.25);
    }

    this.attachCarExtras(instance, config.id);
    this.carModel = instance;
    this.carModel.visible = !this.wrecked;
    if (this.contactShadow) {
      this.contactShadow.visible = !this.wrecked;
    }
    this.scene.add(this.carModel);
  }

  attachCarExtras(model, carId) {
    const bounds = this.carBounds[carId] || {
      halfWidth: 0.65,
      halfLength: 1.3,
      minZ: -1.3,
      maxY: 1.0,
    };

    this.tailLights = [];
    this.nitroFlames = [];
    this.sirenLeft = null;
    this.sirenRight = null;

    this.tailLightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 0.12, 0.2),
      toneMapped: false,
    });
    const tailGeo = new THREE.BoxGeometry(0.24, 0.11, 0.06);

    const leftTail = new THREE.Mesh(tailGeo, this.tailLightMat);
    leftTail.position.set(-bounds.halfWidth * 0.64, 0.34, bounds.minZ - 0.01);
    const rightTail = new THREE.Mesh(tailGeo, this.tailLightMat);
    rightTail.position.set(bounds.halfWidth * 0.64, 0.34, bounds.minZ - 0.01);
    model.add(leftTail, rightTail);
    this.tailLights.push(leftTail, rightTail);

    const flameGeo = new THREE.ConeGeometry(0.16, 0.9, 8);
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 1.85, 2.4),
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
    });

    const leftFlame = new THREE.Mesh(flameGeo, flameMat);
    leftFlame.position.set(-bounds.halfWidth * 0.36, 0.16, bounds.minZ - 0.42);
    leftFlame.visible = false;

    const rightFlame = new THREE.Mesh(flameGeo, flameMat);
    rightFlame.position.set(bounds.halfWidth * 0.36, 0.16, bounds.minZ - 0.42);
    rightFlame.visible = false;

    model.add(leftFlame, rightFlame);
    this.nitroFlames.push(leftFlame, rightFlame);

    if (carId === 'police') {
      const sirenGeo = new THREE.BoxGeometry(0.28, 0.1, 0.16);
      this.sirenLeft = new THREE.Mesh(
        sirenGeo,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(1.8, 0.15, 0.3),
          toneMapped: false,
        }),
      );
      this.sirenLeft.position.set(-0.22, bounds.maxY + 0.03, 0);

      this.sirenRight = new THREE.Mesh(
        sirenGeo,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.15, 0.85, 2.0),
          toneMapped: false,
        }),
      );
      this.sirenRight.position.set(0.22, bounds.maxY + 0.03, 0);

      model.add(this.sirenLeft, this.sirenRight);
    }
  }

  setupInputs() {
    document.addEventListener('keydown', this.onKeyDownBound);
    document.addEventListener('keyup', this.onKeyUpBound);
  }

  handleKeyDown(event) {
    if (!this.controlsEnabled) return;

    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        event.preventDefault();
        this.steerLeft();
        break;
      case 'ArrowRight':
      case 'KeyD':
        event.preventDefault();
        this.steerRight();
        break;
      case 'ArrowUp':
      case 'KeyW':
        event.preventDefault();
        this.increaseSpeed = true;
        break;
      case 'ArrowDown':
      case 'KeyS':
        event.preventDefault();
        this.decreaseSpeed = true;
        break;
      case 'Space':
      case 'ShiftLeft':
      case 'ShiftRight':
        event.preventDefault();
        this.triggerNitro();
        break;
    }
  }

  handleKeyUp(event) {
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        this.increaseSpeed = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.decreaseSpeed = false;
        break;
    }
  }

  setControlsEnabled(enabled) {
    this.controlsEnabled = Boolean(enabled);
    if (!this.controlsEnabled) {
      this.increaseSpeed = false;
      this.decreaseSpeed = false;
      this.queuedLaneDelta = 0;
    }
  }

  steerLeft() {
    if (!this.controlsEnabled || this.wrecked) return;
    if (this.movingLane) {
      if (this.changeLanePhase >= 0.32) {
        this.queuedLaneDelta = -1;
      }
      return;
    }
    this.changeToLane(Math.max(0, this.currentLane - 1));
  }

  steerRight() {
    if (!this.controlsEnabled || this.wrecked) return;
    if (this.movingLane) {
      if (this.changeLanePhase >= 0.32) {
        this.queuedLaneDelta = 1;
      }
      return;
    }
    this.changeToLane(Math.min(3, this.currentLane + 1));
  }

  setAccelerating(active) {
    this.increaseSpeed = Boolean(active) && this.controlsEnabled;
  }

  setBraking(active) {
    this.decreaseSpeed = Boolean(active) && this.controlsEnabled;
  }

  triggerNitro() {
    if (!this.controlsEnabled || this.wrecked || this.nitroActive) return false;
    if (this.nitro >= GAME_CONSTANTS.NITRO_MIN_ACTIVATE) {
      this.nitroActive = true;
      this.audioManager?.play('nitroStart');
      return true;
    }
    return false;
  }

  addNitro(amount) {
    this.nitro = Math.min(100, Math.max(0, this.nitro + amount * this.carConfig.nitroGain));
  }

  changeToLane(laneIndex) {
    const clamped = Math.max(0, Math.min(3, laneIndex));
    if (clamped === this.currentLane) return;

    this.laneDirection = clamped > this.currentLane ? 1 : -1;
    this.targetLane = clamped;
    this.movingLane = true;
    this.changeLanePhase = 0;
    this.audioManager?.play('laneChange');
  }

  positionCar() {
    if (!this.carModel) return;
    const xPos = this.roadManager.getLanePosition(this.currentLane);
    this.carModel.position.set(xPos, this.carHeight, 0);
    this.carModel.rotation.set(0, this.forwardDirection, 0);
    if (this.contactShadow) {
      this.contactShadow.position.set(xPos, this.roadSurfaceY + 0.006, 0);
      this.contactShadow.rotation.y = this.forwardDirection;
    }
    this.roadManager.setPlayerZPosition(0);
  }

  syncContactShadow() {
    if (!this.contactShadow || !this.carModel) return;
    this.contactShadow.visible = this.carModel.visible && !this.wrecked;
    this.contactShadow.position.set(
      this.carModel.position.x,
      this.roadSurfaceY + 0.006,
      this.carModel.position.z,
    );
    this.contactShadow.rotation.y = this.carModel.rotation.y;
  }

  update(deltaTime, { autopilot = false } = {}) {
    if (!this.carModel) return;

    if (this.wrecked) {
      this.carModel.visible = false;
      if (this.contactShadow) this.contactShadow.visible = false;
      this.tireSmoke.update(deltaTime);
      return;
    }

    if (autopilot) {
      this.velocity = THREE.MathUtils.lerp(
        this.velocity,
        this.carConfig.defaultSpeed * 0.88,
        Math.min(1, deltaTime * 3),
      );
      this.updateForwardMovement(deltaTime);
      this.updateCarVisuals(deltaTime);
      this.syncContactShadow();
      this.updateTrail();
      this.tireSmoke.update(deltaTime);
      return;
    }

    this.updateVelocity(deltaTime);
    this.updateForwardMovement(deltaTime);
    this.updateLanePosition(deltaTime);
    this.updateInvulnerability(deltaTime);
    this.updateCarVisuals(deltaTime);
    this.syncContactShadow();
    this.updateTrail();

    if (this.movingLane || this.nitroActive) {
      this.tireSmoke.emitFromCar(this.carModel, deltaTime, this.nitroActive ? 1.4 : 1.0);
    }
    this.tireSmoke.update(deltaTime);
  }

  updateVelocity(deltaTime) {
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - this.carConfig.nitroDrain * deltaTime);
      const targetNitroSpeed = this.carConfig.maxSpeed * GAME_CONSTANTS.NITRO_SPEED_MULT;
      this.velocity = THREE.MathUtils.lerp(
        this.velocity,
        targetNitroSpeed,
        Math.min(1, deltaTime * 5.0),
      );
      if (this.nitro <= 0) {
        this.nitroActive = false;
      }
      return;
    }

    if (this.increaseSpeed) {
      this.velocity = Math.min(
        this.velocity + this.carConfig.accelRate * deltaTime,
        this.carConfig.maxSpeed,
      );
    } else if (this.decreaseSpeed) {
      this.velocity = Math.max(
        this.velocity - this.carConfig.brakeRate * deltaTime,
        this.carConfig.minSpeed,
      );
    } else if (this.velocity > this.carConfig.defaultSpeed) {
      this.velocity = Math.max(
        this.carConfig.defaultSpeed,
        this.velocity - 75 * deltaTime,
      );
    } else if (this.velocity < this.carConfig.defaultSpeed) {
      this.velocity = Math.min(
        this.carConfig.defaultSpeed,
        this.velocity + 110 * deltaTime,
      );
    }
  }

  updateForwardMovement(deltaTime) {
    const moveAmount = this.velocity * this.speedFactor * deltaTime;
    this.carModel.position.z -= moveAmount;
    this.roadManager.setPlayerZPosition(this.carModel.position.z);
  }

  updateLanePosition(deltaTime) {
    if (this.movingLane) {
      const targetX = this.roadManager.getLanePosition(this.targetLane);
      const currentX = this.carModel.position.x;
      const originX = this.roadManager.getLanePosition(this.currentLane);
      const span = Math.max(0.01, Math.abs(targetX - originX));

      const direction = targetX > currentX ? 1 : -1;
      const moveAmount = this.laneChangeSpeed * deltaTime * 60;

      this.changeLanePhase = Math.min(1, this.changeLanePhase + moveAmount / span);

      if (Math.abs(targetX - currentX) <= moveAmount) {
        this.carModel.position.x = targetX;
        this.currentLane = this.targetLane;
        this.movingLane = false;
        this.laneDirection = 0;
        this.changeLanePhase = 0;
        this.carModel.rotation.y = this.forwardDirection;
        this.carModel.rotation.z = 0;

        if (this.queuedLaneDelta !== 0) {
          const nextLane = Math.max(0, Math.min(3, this.currentLane + this.queuedLaneDelta));
          this.queuedLaneDelta = 0;
          if (nextLane !== this.currentLane) {
            this.changeToLane(nextLane);
          }
        }
      } else {
        this.carModel.position.x += direction * moveAmount;

        let steeringFactor = 0;
        if (this.changeLanePhase < 0.3) {
          steeringFactor = this.changeLanePhase / 0.3;
        } else if (this.changeLanePhase < 0.7) {
          steeringFactor = 1 - (this.changeLanePhase - 0.3) / 0.4;
        } else {
          const endPhase = (this.changeLanePhase - 0.7) / 0.3;
          steeringFactor = -0.3 * Math.sin(endPhase * Math.PI);
        }

        this.carModel.rotation.y =
          this.forwardDirection - direction * this.steeringAngle * steeringFactor;
        this.carModel.rotation.z = direction * 0.11 * Math.sin(this.changeLanePhase * Math.PI);
      }
    } else if (
      Math.abs(this.carModel.rotation.z) > 0.001 ||
      Math.abs(this.carModel.rotation.y - this.forwardDirection) > 0.001
    ) {
      const t = Math.min(1, deltaTime * 12);
      this.carModel.rotation.z = THREE.MathUtils.lerp(this.carModel.rotation.z, 0, t);
      this.carModel.rotation.y = THREE.MathUtils.lerp(
        this.carModel.rotation.y,
        this.forwardDirection,
        t,
      );
    }
  }

  getLateralSteerFactor() {
    if (!this.movingLane) return 0;
    return this.laneDirection * Math.sin(this.changeLanePhase * Math.PI);
  }

  updateInvulnerability(deltaTime) {
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - deltaTime);
      this.carModel.visible = Math.floor(this.invulnerableTimer * 20) % 4 !== 0;
      if (this.invulnerableTimer === 0) {
        this.carModel.visible = true;
      }
    } else {
      this.carModel.visible = true;
    }
  }

  updateCarVisuals(deltaTime) {
    if (this.tailLightMat) {
      const braking = this.decreaseSpeed && this.controlsEnabled;
      if (braking) {
        this.tailLightMat.color.setRGB(2.2, 0.2, 0.25);
      } else {
        this.tailLightMat.color.setRGB(0.95, 0.1, 0.16);
      }
      const s = braking ? 1.3 : 1.0;
      for (const light of this.tailLights) {
        light.scale.set(s, s, 1);
      }
    }

    for (const flame of this.nitroFlames) {
      flame.visible = this.nitroActive;
      if (this.nitroActive) {
        const pulse = 0.9 + Math.random() * 0.55;
        flame.scale.set(1, 1, pulse);
      }
    }

    if (this.sirenLeft && this.sirenRight) {
      this.sirenTimer += deltaTime * 8;
      const phase = Math.floor(this.sirenTimer) % 2 === 0;
      this.sirenLeft.visible = phase;
      this.sirenRight.visible = !phase;
    }
  }

  applyHitPenalty() {
    this.nitroActive = false;
    this.velocity = Math.max(this.carConfig.minSpeed, this.velocity * 0.62);
    this.invulnerableTimer = GAME_CONSTANTS.INVULNERABILITY_SEC;
  }

  setWrecked(wrecked) {
    this.wrecked = Boolean(wrecked);
    this.nitroActive = false;
    if (this.carModel) {
      this.carModel.visible = !this.wrecked;
    }
  }

  isInvulnerable() {
    return this.invulnerableTimer > 0;
  }

  getCollisionBounds() {
    const bounds = this.carBounds[this.selectedCarId] || {
      halfWidth: 0.65,
      halfLength: 1.3,
    };
    return {
      halfWidth: bounds.halfWidth * 0.82,
      halfLength: bounds.halfLength * 0.82,
    };
  }

  updateTrail() {
    if (this.carModel && !this.wrecked) {
      this.tireTrail.update(this.carModel);
    }
  }

  toggleTrail() {
    this.tireTrail.toggle();
  }

  getPosition() {
    return this.carModel ? this.carModel.position.clone() : new THREE.Vector3(0, 0, 0);
  }

  getVelocity() {
    return this.velocity;
  }

  getSpeedRatio() {
    const range = Math.max(1, this.maxSpeed - this.minSpeed);
    return Math.min(1, Math.max(0, (this.velocity - this.minSpeed) / range));
  }

  getKmh() {
    return Math.round(this.velocity * GAME_CONSTANTS.KMH_DISPLAY_FACTOR);
  }

  reset({ lane = 2 } = {}) {
    this.currentLane = lane;
    this.targetLane = lane;
    this.movingLane = false;
    this.laneDirection = 0;
    this.queuedLaneDelta = 0;
    this.velocity = this.carConfig.defaultSpeed;
    this.increaseSpeed = false;
    this.decreaseSpeed = false;
    this.nitro = 0;
    this.nitroActive = false;
    this.invulnerableTimer = 0;
    this.wrecked = false;

    this.tireTrail.clear();
    this.tireSmoke.clear();

    if (this.carModel) {
      this.carModel.visible = true;
      this.positionCar();
    }
  }

  destroy() {
    document.removeEventListener('keydown', this.onKeyDownBound);
    document.removeEventListener('keyup', this.onKeyUpBound);
    if (this.contactShadow) {
      this.scene.remove(this.contactShadow);
    }
    this.tireTrail.dispose();
    this.tireSmoke.clear();
  }
}
