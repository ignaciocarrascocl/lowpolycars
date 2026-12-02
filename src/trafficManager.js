import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export default class TrafficManager {
  constructor(scene, roadManager) {
    this.scene = scene;
    this.roadManager = roadManager;
    this.trafficCars = [];
    this.carModels = {};
    this.carBounds = {};

    this.carTypes = [
      'delivery.glb',
      'firetruck.glb',
      'garbage-truck.glb',
      'hatchback-sports.glb',
      'police.glb',
      'race-future.glb',
      'race.glb',
      'sedan-sports.glb',
      'sedan.glb',
      'suv-luxury.glb',
      'suv.glb',
      'taxi.glb',
      'tractor-police.glb',
      'tractor-shovel.glb',
      'tractor.glb',
      'truck-flat.glb',
      'truck.glb',
      'van.glb',
    ];

    this.incomingLanes = [0, 1];
    this.outgoingLanes = [2, 3];

    this.incomingConfig = {
      spawnDistance: 440,
      despawnDistance: 130,
      minSpeed: 24,
      maxSpeed: 35,
      density: 0.58,
      minSpawnInterval: 0.4,
      maxSpawnInterval: 1.65,
    };

    this.outgoingConfig = {
      spawnDistance: 440,
      despawnDistance: 130,
      minSpeed: 16,
      maxSpeed: 24,
      density: 0.62,
      minSpawnInterval: 0.48,
      maxSpawnInterval: 1.8,
    };

    this.lastIncomingSpawnTime = 0;
    this.lastOutgoingSpawnTime = 0;
    this.nextIncomingSpawnInterval = 0.15;
    this.nextOutgoingSpawnInterval = 0.1;

    this.lightQuadGeo = new THREE.BoxGeometry(0.24, 0.11, 0.06);
    this.headlightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 1.32, 1.05),
      toneMapped: false,
    });
    this.taillightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.35, 0.14, 0.2),
      toneMapped: false,
    });

    this.contactShadowGeo = new THREE.PlaneGeometry(1, 1);
    this.contactShadowGeo.rotateX(-Math.PI / 2);
    this.contactShadowMat = this.createContactShadowMaterial();

    this.initPromise = this.init();
  }

  createContactShadowMaterial() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.3)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
  }

  async init() {
    await this.preloadCarModels();
  }

  loadGltf(loader, url) {
    return new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
  }

  async preloadCarModels() {
    const loader = new GLTFLoader();
    await Promise.all(
      this.carTypes.map(async (carType) => {
        const gltf = await this.loadGltf(loader, `/models/cars/${carType}`);
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material) {
              if ('roughness' in child.material) {
                child.material.roughness = Math.min(child.material.roughness, 0.42);
              }
              if ('metalness' in child.material) {
                child.material.metalness = Math.max(child.material.metalness, 0.1);
              }
            }
          }
        });

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);

        this.carModels[carType] = model;
        this.carBounds[carType] = {
          halfWidth: size.x / 2,
          halfLength: size.z / 2,
          minY: box.min.y,
          minZ: box.min.z,
          maxZ: box.max.z,
        };
      }),
    );
  }

  update(deltaTime, playerZPosition, { difficulty = 0, excludeLane = null } = {}) {
    const clampedDiff = Math.min(1, Math.max(0, difficulty));

    this.lastIncomingSpawnTime += deltaTime;
    if (this.lastIncomingSpawnTime >= this.nextIncomingSpawnInterval) {
      this.spawnTrafficCar(playerZPosition, 'incoming', clampedDiff, excludeLane);
      this.lastIncomingSpawnTime = 0;
      this.nextIncomingSpawnInterval = this.getRandomIncomingSpawnInterval(clampedDiff);
    }

    this.lastOutgoingSpawnTime += deltaTime;
    if (this.lastOutgoingSpawnTime >= this.nextOutgoingSpawnInterval) {
      this.spawnTrafficCar(playerZPosition, 'outgoing', clampedDiff, excludeLane);
      this.lastOutgoingSpawnTime = 0;
      this.nextOutgoingSpawnInterval = this.getRandomOutgoingSpawnInterval(clampedDiff);
    }

    this.updateTrafficCars(deltaTime);
    this.cleanupTrafficCars(playerZPosition);
  }

  attachTrafficLights(carModel, direction, bounds) {
    if (direction === 'incoming') {
      const leftHead = new THREE.Mesh(this.lightQuadGeo, this.headlightMat);
      leftHead.position.set(-bounds.halfWidth * 0.62, 0.35, bounds.maxZ + 0.02);
      const rightHead = new THREE.Mesh(this.lightQuadGeo, this.headlightMat);
      rightHead.position.set(bounds.halfWidth * 0.62, 0.35, bounds.maxZ + 0.02);
      carModel.add(leftHead, rightHead);
    } else {
      const leftTail = new THREE.Mesh(this.lightQuadGeo, this.taillightMat);
      leftTail.position.set(-bounds.halfWidth * 0.62, 0.35, bounds.minZ - 0.02);
      const rightTail = new THREE.Mesh(this.lightQuadGeo, this.taillightMat);
      rightTail.position.set(bounds.halfWidth * 0.62, 0.35, bounds.minZ - 0.02);
      carModel.add(leftTail, rightTail);
    }
  }

  spawnTrafficCar(playerZPosition, direction, difficulty = 0, excludeLane = null) {
    if (Object.keys(this.carModels).length === 0) return;

    const maxCarsPerDirection = 28;
    const currentCarsInDirection = this.trafficCars.filter(
      (car) => car.direction === direction,
    ).length;

    if (currentCarsInDirection >= maxCarsPerDirection) {
      let farthestCarIndex = -1;
      let farthestDistance = -Infinity;
      for (let i = 0; i < this.trafficCars.length; i++) {
        const car = this.trafficCars[i];
        if (car.direction !== direction) continue;
        const dist =
          direction === 'incoming'
            ? playerZPosition - car.model.position.z
            : car.model.position.z - playerZPosition;
        if (dist > farthestDistance) {
          farthestDistance = dist;
          farthestCarIndex = i;
        }
      }
      if (farthestCarIndex >= 0) {
        this.scene.remove(this.trafficCars[farthestCarIndex].model);
        this.trafficCars.splice(farthestCarIndex, 1);
      }
    }

    const lanes = direction === 'incoming' ? this.incomingLanes : this.outgoingLanes;
    const config = direction === 'incoming' ? this.incomingConfig : this.outgoingConfig;
    const spawnZ = playerZPosition - config.spawnDistance;

    // Garantizar al menos 1 carril libre en una ventana de 30 unidades en Z
    const occupiedWindowLanes = new Set();
    const blockedSameDirectionLanes = new Set();

    for (const car of this.trafficCars) {
      const dz = Math.abs(car.model.position.z - spawnZ);
      if (dz < 30) {
        occupiedWindowLanes.add(car.lane);
      }
      if (car.direction === direction && dz < 22) {
        blockedSameDirectionLanes.add(car.lane);
      }
    }

    const availableLanes = lanes.filter(
      (lane) =>
        lane !== excludeLane &&
        !blockedSameDirectionLanes.has(lane) &&
        !(occupiedWindowLanes.size >= 3 && !occupiedWindowLanes.has(lane)),
    );

    if (availableLanes.length === 0) return;

    const laneIndex = availableLanes[Math.floor(Math.random() * availableLanes.length)];
    const modelType = this.carTypes[Math.floor(Math.random() * this.carTypes.length)];
    const originalModel = this.carModels[modelType];
    const baseBounds = this.carBounds[modelType];
    if (!originalModel || !baseBounds) return;

    const carModel = originalModel.clone();
    const scale = 0.94 + Math.random() * 0.14;
    carModel.scale.set(scale, scale, scale);

    const xPos = this.roadManager.getLanePosition(laneIndex);
    const roadSurfaceY = 0.2;
    const groundedY = roadSurfaceY - baseBounds.minY * scale - 0.012;
    carModel.position.set(xPos, groundedY, spawnZ);
    carModel.rotation.y = direction === 'incoming' ? 0 : Math.PI;

    const shadow = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
    shadow.scale.set(baseBounds.halfWidth * 2.3, 1, baseBounds.halfLength * 2.2);
    shadow.position.set(0, baseBounds.minY + 0.018 / scale, 0);
    carModel.add(shadow);

    this.attachTrafficLights(carModel, direction, baseBounds);

    const diffMultiplier = 1 + difficulty * 0.42;
    const baseSpeed =
      config.minSpeed + Math.random() * (config.maxSpeed - config.minSpeed);
    const speed = baseSpeed * diffMultiplier;

    this.scene.add(carModel);
    this.trafficCars.push({
      model: carModel,
      lane: laneIndex,
      speed,
      direction,
      nearMissed: false,
      halfWidth: baseBounds.halfWidth * scale * 0.85,
      halfLength: baseBounds.halfLength * scale * 0.85,
    });
  }

  updateTrafficCars(deltaTime) {
    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      let effectiveSpeed = car.speed;

      for (let j = 0; j < this.trafficCars.length; j++) {
        if (i === j) continue;
        const other = this.trafficCars[j];
        if (other.lane !== car.lane || other.direction !== car.direction) continue;

        const aheadDist =
          car.direction === 'incoming'
            ? other.model.position.z - car.model.position.z
            : car.model.position.z - other.model.position.z;

        if (aheadDist > 0 && aheadDist < 11) {
          effectiveSpeed = Math.min(effectiveSpeed, other.speed);
        }
      }

      if (car.direction === 'incoming') {
        car.model.position.z += effectiveSpeed * deltaTime;
      } else {
        car.model.position.z -= effectiveSpeed * deltaTime;
      }
    }
  }

  cleanupTrafficCars(playerZPosition) {
    let i = this.trafficCars.length;
    while (i--) {
      const car = this.trafficCars[i];
      const config =
        car.direction === 'incoming' ? this.incomingConfig : this.outgoingConfig;

      const tooFarBehind = car.model.position.z > playerZPosition + config.despawnDistance;
      const tooFarAhead =
        car.direction === 'outgoing' &&
        car.model.position.z < playerZPosition - config.spawnDistance * 1.8;

      if (tooFarBehind || tooFarAhead) {
        this.scene.remove(car.model);
        this.trafficCars.splice(i, 1);
      }
    }
  }

  removeCar(carObj) {
    const idx = this.trafficCars.indexOf(carObj);
    if (idx !== -1) {
      this.scene.remove(carObj.model);
      this.trafficCars.splice(idx, 1);
    }
  }

  getRandomIncomingSpawnInterval(difficulty = 0) {
    const c = this.incomingConfig;
    const densityBoost = Math.min(0.92, c.density + difficulty * 0.3);
    const interval =
      c.maxSpawnInterval - (c.maxSpawnInterval - c.minSpawnInterval) * densityBoost;
    return Math.max(0.24, interval * (0.65 + Math.random() * 0.5));
  }

  getRandomOutgoingSpawnInterval(difficulty = 0) {
    const c = this.outgoingConfig;
    const densityBoost = Math.min(0.92, c.density + difficulty * 0.28);
    const interval =
      c.maxSpawnInterval - (c.maxSpawnInterval - c.minSpawnInterval) * densityBoost;
    return Math.max(0.28, interval * (0.75 + Math.random() * 0.5));
  }

  getTrafficCars() {
    return this.trafficCars;
  }

  reset() {
    for (const car of this.trafficCars) {
      this.scene.remove(car.model);
    }
    this.trafficCars = [];
    this.lastIncomingSpawnTime = 0;
    this.lastOutgoingSpawnTime = 0;
    this.nextIncomingSpawnInterval = 0.15;
    this.nextOutgoingSpawnInterval = 0.1;
  }
}
