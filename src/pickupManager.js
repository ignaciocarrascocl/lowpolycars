import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export default class PickupManager {
  constructor(scene, roadManager, trafficManager) {
    this.scene = scene;
    this.roadManager = roadManager;
    this.trafficManager = trafficManager;

    this.boxModel = null;
    this.pickups = [];
    this.spawnTimer = 8;
    this.nextSpawnInterval = 14;
    this.elapsed = 0;

    this.ringGeo = new THREE.TorusGeometry(0.92, 0.075, 8, 24);
    this.ringGeo.rotateX(Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.2, 1.9, 1.1),
      toneMapped: false,
    });

    this.initPromise = this.init();
  }

  async init() {
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load('/models/cars/box.glb', resolve, undefined, reject);
    });
    this.boxModel = gltf.scene;
    this.boxModel.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
      }
    });
  }

  update(deltaTime, playerZPosition, durability = 3) {
    if (!this.boxModel) return;
    this.elapsed += deltaTime;

    this.spawnTimer += deltaTime;
    const targetInterval = durability < 3 ? 11 + Math.random() * 4 : this.nextSpawnInterval;

    if (this.spawnTimer >= targetInterval) {
      this.spawnTimer = 0;
      this.nextSpawnInterval = 16 + Math.random() * 8;
      this.trySpawnPickup(playerZPosition);
    }

    let i = this.pickups.length;
    while (i--) {
      const p = this.pickups[i];
      p.group.rotation.y += deltaTime * 2.4;
      p.group.position.y = 0.55 + Math.sin(this.elapsed * 3.5 + p.phase) * 0.16;

      if (p.group.position.z > playerZPosition + 25) {
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
      }
    }
  }

  trySpawnPickup(playerZPosition) {
    if (!this.boxModel) return;

    const spawnZ = playerZPosition - 360;
    const traffic = this.trafficManager.getTrafficCars();
    const safeLanes = [0, 1, 2, 3].filter((lane) => {
      return !traffic.some(
        (car) => car.lane === lane && Math.abs(car.model.position.z - spawnZ) < 18,
      );
    });

    if (safeLanes.length === 0) return;

    const lane = safeLanes[Math.floor(Math.random() * safeLanes.length)];
    const group = new THREE.Group();

    const crate = this.boxModel.clone();
    crate.scale.set(1.35, 1.35, 1.35);
    group.add(crate);

    const ring = new THREE.Mesh(this.ringGeo, this.ringMat);
    ring.position.y = -0.1;
    group.add(ring);

    group.position.set(this.roadManager.getLanePosition(lane), 0.55, spawnZ);
    this.scene.add(group);

    this.pickups.push({
      group,
      lane,
      phase: Math.random() * Math.PI * 2,
      halfWidth: 0.75,
      halfLength: 0.75,
    });
  }

  checkPickup(playerPos, playerBounds) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const dx = Math.abs(playerPos.x - p.group.position.x);
      const dz = Math.abs(playerPos.z - p.group.position.z);

      if (dx < playerBounds.halfWidth + p.halfWidth && dz < playerBounds.halfLength + p.halfLength) {
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  reset() {
    for (const p of this.pickups) {
      this.scene.remove(p.group);
    }
    this.pickups = [];
    this.spawnTimer = 6;
    this.nextSpawnInterval = 14;
  }
}
