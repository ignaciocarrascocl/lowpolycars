import * as THREE from 'three';
import { BIOMES } from './gameConfig.js';

export default class SkyEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    const initialBiome = BIOMES[0];
    this.currentTop = new THREE.Color(initialBiome.skyTop);
    this.currentMid = new THREE.Color(initialBiome.skyMid);
    this.currentHorizon = new THREE.Color(initialBiome.skyHorizon);
    this.targetTop = new THREE.Color(initialBiome.skyTop);
    this.targetMid = new THREE.Color(initialBiome.skyMid);
    this.targetHorizon = new THREE.Color(initialBiome.skyHorizon);
    this.targetFog = new THREE.Color(initialBiome.fogColor);

    this.skyUniforms = null;
    this.clouds = [];

    this.createSkyDome();
    this.createOutRunSun();
    this.createHorizonSilhouette();
    this.createClouds();
  }

  createSkyDome() {
    const skyGeo = new THREE.SphereGeometry(680, 32, 20);
    this.skyUniforms = {
      uTopColor: { value: this.currentTop.clone() },
      uMidColor: { value: this.currentMid.clone() },
      uHorizonColor: { value: this.currentHorizon.clone() },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        varying vec3 vDir;

        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
          col = mix(col, uTopColor, smoothstep(0.20, 0.72, h));

          // Halo cálido alrededor del sol en el horizonte norte (-Z)
          vec3 sunDir = normalize(vec3(0.0, 0.11, -1.0));
          float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.72, 0.32) * pow(sunAmt, 10.0) * 0.45;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const dome = new THREE.Mesh(skyGeo, skyMat);
    dome.renderOrder = -2;
    this.skyGroup.add(dome);
  }

  createOutRunSun() {
    const sunGeo = new THREE.CircleGeometry(62, 48);
    const sunMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          // Recortes estilo OutRun en la mitad inferior del sol
          if (vUv.y < 0.52) {
            float band = fract(vUv.y * 13.0);
            float cutThickness = mix(0.42, 0.06, vUv.y / 0.52);
            if (band < cutThickness) discard;
          }

          vec3 bottomCol = vec3(1.28, 0.30, 0.44);
          vec3 topCol = vec3(1.55, 1.35, 0.68);
          vec3 col = mix(bottomCol, topCol, smoothstep(0.08, 0.92, vUv.y));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.set(0, 52, -500);
    sunMesh.renderOrder = -1;
    this.skyGroup.add(sunMesh);
  }

  createHorizonSilhouette() {
    // Silueta lejana de montañas low-poly en el horizonte para dar profundidad épica
    const silhouetteGroup = new THREE.Group();
    const peakMat = new THREE.MeshBasicMaterial({
      color: 0x3b234a,
      transparent: true,
      opacity: 0.55,
      fog: false,
      depthWrite: false,
    });
    const coneGeo = new THREE.ConeGeometry(1, 1, 5);

    const peaks = [
      { x: -320, w: 120, h: 68 },
      { x: -210, w: 95, h: 52 },
      { x: -115, w: 85, h: 42 },
      { x: 115, w: 85, h: 44 },
      { x: 215, w: 105, h: 58 },
      { x: 330, w: 125, h: 72 },
    ];

    for (const p of peaks) {
      const mesh = new THREE.Mesh(coneGeo, peakMat);
      mesh.scale.set(p.w, p.h, 35);
      mesh.position.set(p.x, p.h * 0.42 - 4, -485);
      mesh.renderOrder = -0.5;
      silhouetteGroup.add(mesh);
    }

    this.skyGroup.add(silhouetteGroup);
  }

  createClouds() {
    const puffGeo = new THREE.IcosahedronGeometry(1, 0);
    const puffMat = new THREE.MeshLambertMaterial({
      color: 0xfff5eb,
      emissive: 0xffb88c,
      emissiveIntensity: 0.28,
      flatShading: true,
      fog: false,
    });

    for (let i = 0; i < 18; i++) {
      const cluster = new THREE.Group();
      const puffCount = 3 + (i % 3);
      for (let j = 0; j < puffCount; j++) {
        const puff = new THREE.Mesh(puffGeo, puffMat);
        const rx = 5 + Math.random() * 6;
        const ry = 2.6 + Math.random() * 2.5;
        const rz = 4 + Math.random() * 4;
        puff.scale.set(rx, ry, rz);
        puff.position.set((j - 1) * 5.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.5);
        cluster.add(puff);
      }

      const side = i % 2 === 0 ? -1 : 1;
      cluster.position.set(
        side * (35 + Math.random() * 220),
        44 + Math.random() * 34,
        -i * 32 + 40,
      );
      this.scene.add(cluster);
      this.clouds.push({
        group: cluster,
        driftX: (Math.random() - 0.5) * 1.6,
      });
    }
  }

  update(deltaTime, playerZPosition, biome = BIOMES[0]) {
    this.skyGroup.position.z = playerZPosition;

    this.targetTop.setHex(biome.skyTop);
    this.targetMid.setHex(biome.skyMid);
    this.targetHorizon.setHex(biome.skyHorizon);
    this.targetFog.setHex(biome.fogColor);

    const t = Math.min(1, 1 - Math.exp(-1.4 * deltaTime));
    this.currentTop.lerp(this.targetTop, t);
    this.currentMid.lerp(this.targetMid, t);
    this.currentHorizon.lerp(this.targetHorizon, t);

    this.skyUniforms.uTopColor.value.copy(this.currentTop);
    this.skyUniforms.uMidColor.value.copy(this.currentMid);
    this.skyUniforms.uHorizonColor.value.copy(this.currentHorizon);

    if (this.scene.fog) {
      this.scene.fog.color.lerp(this.targetFog, t);
    }

    for (const c of this.clouds) {
      c.group.position.x += c.driftX * deltaTime;
      if (c.group.position.z > playerZPosition + 65) {
        c.group.position.z = playerZPosition - 490 - Math.random() * 60;
        const side = Math.random() < 0.5 ? -1 : 1;
        c.group.position.x = side * (30 + Math.random() * 230);
      }
    }
  }

  reset() {
    for (let i = 0; i < this.clouds.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.clouds[i].group.position.set(
        side * (35 + Math.random() * 220),
        44 + Math.random() * 34,
        -i * 32 + 40,
      );
    }
  }
}
