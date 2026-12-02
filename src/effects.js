import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class TireTrailEffect {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.enabled = options.enabled ?? true;

    this.trailPoints = {
      left: [],
      right: [],
    };
    this.trailLength = options.trailLength ?? 90;
    this.trailInterval = options.trailInterval ?? 2;
    this.frameCounter = 0;
    this.tireWidth = options.tireWidth ?? 0.3;
    this.wheelDistance = options.wheelDistance ?? 0.6;
    this.wheelBase = options.wheelBase ?? 1.4;
    this.groundOffset = options.groundOffset ?? 0.02;

    this.trailMaterial = new THREE.MeshBasicMaterial({
      color: options.color ?? 0x1a1e26,
      transparent: true,
      opacity: options.opacity ?? 0.34,
      depthWrite: false,
    });

    this.leftTrailMeshes = [];
    this.rightTrailMeshes = [];
    this.lastLeftPoint = null;
    this.lastRightPoint = null;
  }

  update(vehicle) {
    if (!this.enabled || !vehicle) return;

    this.frameCounter++;
    if (this.frameCounter >= this.trailInterval) {
      this.frameCounter = 0;

      const vehiclePosition = vehicle.position.clone();
      const vehicleRotation = vehicle.rotation.y;

      const backwardOffset = new THREE.Vector3(0, 0, this.wheelBase / 2);
      backwardOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicleRotation);
      const rearPosition = vehiclePosition.clone().add(backwardOffset);

      const rightVector = new THREE.Vector3(1, 0, 0);
      rightVector.applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicleRotation);
      rightVector.multiplyScalar(this.wheelDistance);

      const leftWheelPos = rearPosition.clone().sub(rightVector);
      const rightWheelPos = rearPosition.clone().add(rightVector);

      leftWheelPos.y = 0.208;
      rightWheelPos.y = 0.208;

      if (this.lastLeftPoint) {
        this.createTrailSegment(this.lastLeftPoint, leftWheelPos, true);
      }
      if (this.lastRightPoint) {
        this.createTrailSegment(this.lastRightPoint, rightWheelPos, false);
      }

      this.lastLeftPoint = leftWheelPos;
      this.lastRightPoint = rightWheelPos;

      this.trailPoints.left.push(leftWheelPos);
      this.trailPoints.right.push(rightWheelPos);

      this.limitTrailLength();
    }
  }

  createTrailSegment(startPoint, endPoint, isLeft) {
    const direction = endPoint.clone().sub(startPoint);
    const length = direction.length();
    if (length < 0.1) return;

    direction.normalize();
    const perpendicular = new THREE.Vector3(-direction.z, 0, direction.x).normalize();

    const halfWidth = this.tireWidth / 2;
    const v1 = startPoint.clone().add(perpendicular.clone().multiplyScalar(halfWidth));
    const v2 = startPoint.clone().sub(perpendicular.clone().multiplyScalar(halfWidth));
    const v3 = endPoint.clone().sub(perpendicular.clone().multiplyScalar(halfWidth));
    const v4 = endPoint.clone().add(perpendicular.clone().multiplyScalar(halfWidth));

    const geometry = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      v1.x, v1.y, v1.z,
      v2.x, v2.y, v2.z,
      v3.x, v3.y, v3.z,
      v1.x, v1.y, v1.z,
      v3.x, v3.y, v3.z,
      v4.x, v4.y, v4.z,
    ]);

    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();

    const mesh = new THREE.Mesh(geometry, this.trailMaterial);
    this.scene.add(mesh);
    if (isLeft) {
      this.leftTrailMeshes.push(mesh);
    } else {
      this.rightTrailMeshes.push(mesh);
    }
  }

  limitTrailLength() {
    while (this.trailPoints.left.length > this.trailLength) {
      this.trailPoints.left.shift();
      if (this.leftTrailMeshes.length > this.trailLength) {
        const oldMesh = this.leftTrailMeshes.shift();
        this.scene.remove(oldMesh);
        oldMesh.geometry.dispose();
      }
    }

    while (this.trailPoints.right.length > this.trailLength) {
      this.trailPoints.right.shift();
      if (this.rightTrailMeshes.length > this.trailLength) {
        const oldMesh = this.rightTrailMeshes.shift();
        this.scene.remove(oldMesh);
        oldMesh.geometry.dispose();
      }
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    this.leftTrailMeshes.forEach((mesh) => {
      mesh.visible = this.enabled;
    });
    this.rightTrailMeshes.forEach((mesh) => {
      mesh.visible = this.enabled;
    });
    if (!this.enabled) {
      this.clear();
    }
  }

  clear() {
    this.trailPoints.left = [];
    this.trailPoints.right = [];
    this.lastLeftPoint = null;
    this.lastRightPoint = null;

    this.leftTrailMeshes.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    });
    this.rightTrailMeshes.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    });

    this.leftTrailMeshes = [];
    this.rightTrailMeshes = [];
  }

  dispose() {
    this.clear();
    if (this.trailMaterial) {
      this.trailMaterial.dispose();
    }
  }
}

export class SpeedLinesEffect {
  constructor(scene) {
    this.scene = scene;
    this.streaks = [];
    this.geo = new THREE.BoxGeometry(0.04, 0.04, 6.0);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xfff8e7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });

    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(this.geo, this.mat);
      mesh.visible = false;
      this.scene.add(mesh);

      const angle = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const radius = 5.2 + Math.random() * 6.5;
      this.streaks.push({
        mesh,
        offsetX: Math.cos(angle) * radius,
        offsetY: Math.max(0.7, 2.2 + Math.sin(angle) * radius * 0.55),
        relZ: -Math.random() * 58,
        speedScale: 0.85 + Math.random() * 0.45,
      });
    }
  }

  update(deltaTime, cameraPos, speedRatio = 0, nitroActive = false) {
    const active = nitroActive || speedRatio > 0.42;
    const targetOpacity = nitroActive
      ? 0.65
      : active
        ? Math.min(0.38, (speedRatio - 0.42) * 0.68)
        : 0;

    this.mat.opacity = THREE.MathUtils.lerp(this.mat.opacity, targetOpacity, 0.14);
    this.mat.color.setHex(nitroActive ? 0xb8ffff : 0xfff8e7);

    const visible = this.mat.opacity > 0.02;
    const streamSpeed = nitroActive ? 155 : 85 + speedRatio * 55;

    for (const s of this.streaks) {
      s.mesh.visible = visible;
      if (!visible) continue;

      s.relZ += streamSpeed * s.speedScale * deltaTime;
      if (s.relZ > 6) {
        s.relZ = -58 - Math.random() * 16;
      }

      s.mesh.position.set(
        cameraPos.x + s.offsetX,
        s.offsetY,
        cameraPos.z + s.relZ,
      );
      s.mesh.scale.z = nitroActive ? 1.55 : 1.0;
    }
  }

  clear() {
    this.mat.opacity = 0;
    for (const s of this.streaks) {
      s.mesh.visible = false;
    }
  }
}

export class TireSmokeEffect {
  constructor(scene) {
    this.scene = scene;
    this.puffs = [];
    this.puffGeo = new THREE.IcosahedronGeometry(0.22, 0);
    this.spawnAccumulator = 0;
  }

  emitFromCar(carModel, deltaTime, intensity = 1) {
    if (!carModel) return;
    this.spawnAccumulator += deltaTime * 34 * intensity;
    if (this.spawnAccumulator < 1) return;
    this.spawnAccumulator = 0;

    const rotY = carModel.rotation.y;
    const backward = new THREE.Vector3(0, 0, 0.95).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      rotY,
    );
    const right = new THREE.Vector3(0.58, 0, 0).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      rotY,
    );
    const baseRear = carModel.position.clone().add(backward);

    for (const side of [-1, 1]) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff7ed,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.puffGeo, mat);
      mesh.position
        .copy(baseRear)
        .addScaledVector(right, side)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.16,
            0.05,
            (Math.random() - 0.5) * 0.16,
          ),
        );
      this.scene.add(mesh);
      this.puffs.push({
        mesh,
        mat,
        life: 0.38,
        maxLife: 0.38,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.4 + Math.random() * 1.1, 2.5),
      });
    }
  }

  update(deltaTime) {
    let i = this.puffs.length;
    while (i--) {
      const p = this.puffs[i];
      p.life -= deltaTime;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.puffs.splice(i, 1);
        continue;
      }

      const progress = 1 - p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.vel, deltaTime);
      p.mesh.scale.setScalar(0.85 + progress * 2.1);
      p.mat.opacity = 0.52 * (1 - progress);
    }
  }

  clear() {
    for (const p of this.puffs) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.puffs = [];
  }
}

const DEBRIS_FILES = [
  'debris-bumper.glb',
  'debris-tire.glb',
  'debris-door.glb',
  'debris-spoiler-a.glb',
  'debris-plate-a.glb',
  'debris-bolt.glb',
];

export class DebrisEffect {
  constructor(scene) {
    this.scene = scene;
    this.templates = [];
    this.pieces = [];
    this.initPromise = this.preload();
  }

  loadGltf(loader, url) {
    return new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
  }

  async preload() {
    const loader = new GLTFLoader();
    const gltfs = await Promise.all(
      DEBRIS_FILES.map((file) => this.loadGltf(loader, `/models/cars/${file}`)),
    );
    this.templates = gltfs.map((gltf) => {
      gltf.scene.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
        }
      });
      return gltf.scene;
    });
  }

  spawnPiece(origin, velocity, scale = 1.0, life = 3.2) {
    if (this.templates.length === 0) return;
    const template = this.templates[Math.floor(Math.random() * this.templates.length)];
    const mesh = template.clone();
    mesh.position.copy(origin);
    mesh.scale.set(scale, scale, scale);
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI,
    );

    this.scene.add(mesh);
    this.pieces.push({
      mesh,
      vel: velocity,
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
      ),
      life,
    });
  }

  spawnHitSparks(position, forwardWorldSpeed = 28) {
    for (let i = 0; i < 6; i++) {
      const origin = position.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 0.8,
          0.35 + Math.random() * 0.4,
          (Math.random() - 0.5) * 0.8,
        ),
      );
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        4.5 + Math.random() * 6.5,
        -forwardWorldSpeed * (0.4 + Math.random() * 0.3),
      );
      this.spawnPiece(origin, vel, 0.8, 1.8);
    }
  }

  spawnWreckExplosion(position, forwardWorldSpeed = 36) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
      const radialSpeed = 5 + Math.random() * 11;
      const origin = position.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 1.1,
          0.35 + Math.random() * 0.6,
          (Math.random() - 0.5) * 1.4,
        ),
      );
      const vel = new THREE.Vector3(
        Math.cos(angle) * radialSpeed,
        6 + Math.random() * 11,
        Math.sin(angle) * radialSpeed - forwardWorldSpeed * (0.35 + Math.random() * 0.45),
      );
      this.spawnPiece(origin, vel, 0.95 + Math.random() * 0.35, 3.5);
    }
  }

  update(deltaTime) {
    const gravity = -26;
    let i = this.pieces.length;
    while (i--) {
      const piece = this.pieces[i];
      piece.life -= deltaTime;
      if (piece.life <= 0) {
        this.scene.remove(piece.mesh);
        this.pieces.splice(i, 1);
        continue;
      }

      piece.vel.y += gravity * deltaTime;
      piece.mesh.position.addScaledVector(piece.vel, deltaTime);

      if (piece.mesh.position.y < 0.21) {
        piece.mesh.position.y = 0.21;
        piece.vel.y = Math.abs(piece.vel.y) * 0.42;
        piece.vel.x *= 0.82;
        piece.vel.z *= 0.82;
      }

      piece.mesh.rotation.x += piece.angVel.x * deltaTime;
      piece.mesh.rotation.y += piece.angVel.y * deltaTime;
      piece.mesh.rotation.z += piece.angVel.z * deltaTime;
    }
  }

  clear() {
    for (const piece of this.pieces) {
      this.scene.remove(piece.mesh);
    }
    this.pieces = [];
  }
}
