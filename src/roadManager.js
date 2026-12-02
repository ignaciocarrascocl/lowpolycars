import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BIOMES } from './gameConfig.js';

function hash01(n, salt = 0) {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export default class RoadManager {
  constructor(scene) {
    this.scene = scene;
    this.roadSegments = [];
    this.signModel = null;

    this.visibleSegments = 34;
    this.roadWidth = 1;
    this.scaleFactor = { x: 20, y: 20, z: 20 };
    this.actualSegmentLength = 20;
    this.laneAreaPercentage = 0.8;
    this.playerZPosition = 0;

    this.currentBiome = BIOMES[0];
    this.leftGroundColor = new THREE.Color(this.currentBiome.groundLeft);
    this.rightGroundColor = new THREE.Color(this.currentBiome.groundRight);
    this.targetLeftColor = new THREE.Color(this.currentBiome.groundLeft);
    this.targetRightColor = new THREE.Color(this.currentBiome.groundRight);

    this.leftGround = null;
    this.rightGround = null;
    this.beachStrip = null;
    this.foamStrip = null;

    this.shared = this.createSharedAssets();
    this.initPromise = this.init();
  }

  createRoadTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Base de asfalto iluminado por el sol con contraste limpio
    ctx.fillStyle = '#323946';
    ctx.fillRect(0, 0, 512, 512);

    // Huellas sutiles de rodadura en el centro de los 4 carriles
    ctx.fillStyle = 'rgba(20, 24, 32, 0.24)';
    for (const lanePx of [102, 205, 307, 410]) {
      ctx.fillRect(lanePx - 18, 0, 12, 512);
      ctx.fillRect(lanePx + 6, 0, 12, 512);
    }

    // Grano fino de asfalto para flujo óptico a alta velocidad
    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(hash01(i, 1) * 512);
      const y = Math.floor(hash01(i, 2) * 512);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, y, 2, 3);
    }

    // Pianos / bordillos arcade rojo y blanco en ambos márgenes (8 bloques cada 20m)
    const curbBlocks = 8;
    const blockH = 512 / curbBlocks;
    for (let i = 0; i < curbBlocks; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ff334b' : '#f8fafc';
      ctx.fillRect(0, i * blockH, 26, blockH);
      ctx.fillRect(512 - 26, i * blockH, 26, blockH);
    }

    // Líneas blancas continuas de arcén
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(44, 0, 6, 512);
    ctx.fillRect(512 - 50, 0, 6, 512);

    // Doble línea central amarilla brillante (separa sentido contrario 0-1 de avance 2-3)
    ctx.fillStyle = '#ffd32a';
    ctx.fillRect(249, 0, 5, 512);
    ctx.fillRect(258, 0, 5, 512);

    // Líneas discontinuas blancas de carril (4 trazos cada 20m = cada 5m)
    ctx.fillStyle = '#ffffff';
    const dashes = 4;
    const stride = 512 / dashes;
    for (let i = 0; i < dashes; i++) {
      const y = i * stride + 18;
      const dashLen = 72;
      ctx.fillRect(151, y, 6, dashLen);
      ctx.fillRect(355, y, 6, dashLen);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  createSharedAssets() {
    const roadTexture = this.createRoadTexture();
    const roadGeo = new THREE.PlaneGeometry(20, 20);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTexture,
      roughness: 0.78,
      metalness: 0.05,
    });

    // Guardarraíl metálico bajo (no bloquea la vista lateral)
    const railBeamGeo = new THREE.BoxGeometry(0.14, 0.16, 20);
    const railPostGeo = new THREE.BoxGeometry(0.16, 0.45, 0.18);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4ee,
      roughness: 0.35,
      metalness: 0.55,
    });

    // Geometrías low-poly compartidas para los 3 biomas
    const trunkSegGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.35, 6);
    const palmFrondGeo = new THREE.BoxGeometry(0.45, 0.08, 2.3);
    const palmWoodMat = new THREE.MeshLambertMaterial({ color: 0x8d5b3c, flatShading: true });
    const palmLeafMatA = new THREE.MeshLambertMaterial({ color: 0x2ecc71, flatShading: true });
    const palmLeafMatB = new THREE.MeshLambertMaterial({ color: 0x20bf6b, flatShading: true });

    const hillGeo = new THREE.ConeGeometry(1, 1, 6);
    const coastHillMat = new THREE.MeshLambertMaterial({ color: 0x6ab04c, flatShading: true });
    const villaMats = [
      new THREE.MeshLambertMaterial({ color: 0xfff3e0 }),
      new THREE.MeshLambertMaterial({ color: 0xff7f6b }),
      new THREE.MeshLambertMaterial({ color: 0x48dbfb }),
    ];
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xeb4d4b, flatShading: true });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cityMats = [
      new THREE.MeshLambertMaterial({ color: 0xff7675 }),
      new THREE.MeshLambertMaterial({ color: 0x54a0ff }),
      new THREE.MeshLambertMaterial({ color: 0xffeaa7 }),
      new THREE.MeshLambertMaterial({ color: 0x1dd1a1 }),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
    ];
    const windowBandMat = new THREE.MeshBasicMaterial({ color: 0x273c75 });
    const treeCrownGeo = new THREE.IcosahedronGeometry(1.3, 0);

    const mesaGeo = new THREE.CylinderGeometry(0.65, 1.0, 1, 6);
    const canyonMats = [
      new THREE.MeshLambertMaterial({ color: 0xc44536, flatShading: true }),
      new THREE.MeshLambertMaterial({ color: 0xe06d44, flatShading: true }),
      new THREE.MeshLambertMaterial({ color: 0xeb984e, flatShading: true }),
    ];
    const cactusGeo = new THREE.CylinderGeometry(0.24, 0.28, 1, 6);
    const cactusMat = new THREE.MeshLambertMaterial({ color: 0x27ae60, flatShading: true });

    const gantryBoardGeo = new THREE.BoxGeometry(11.5, 2.2, 0.25);
    const gantryBoardMat = new THREE.MeshLambertMaterial({ color: 0x009463 });
    const gantryStripeGeo = new THREE.BoxGeometry(10.8, 0.25, 0.28);
    const gantryStripeMat = new THREE.MeshBasicMaterial({ color: 0xffeaa7 });

    return {
      roadGeo,
      roadMat,
      railBeamGeo,
      railPostGeo,
      railMat,
      trunkSegGeo,
      palmFrondGeo,
      palmWoodMat,
      palmLeafMatA,
      palmLeafMatB,
      hillGeo,
      coastHillMat,
      villaMats,
      roofMat,
      boxGeo,
      cityMats,
      windowBandMat,
      treeCrownGeo,
      mesaGeo,
      canyonMats,
      cactusGeo,
      cactusMat,
      gantryBoardGeo,
      gantryBoardMat,
      gantryStripeGeo,
      gantryStripeMat,
    };
  }

  async init() {
    this.createGroundPlanes();
    await this.loadModels();
    this.createInitialRoad();
  }

  createGroundPlanes() {
    const sideGeo = new THREE.PlaneGeometry(340, 1000);
    sideGeo.rotateX(-Math.PI / 2);

    this.leftGroundMat = new THREE.MeshLambertMaterial({ color: this.leftGroundColor });
    this.leftGround = new THREE.Mesh(sideGeo, this.leftGroundMat);
    this.leftGround.position.set(-180, 0.04, -180);
    this.scene.add(this.leftGround);

    this.rightGroundMat = new THREE.MeshLambertMaterial({ color: this.rightGroundColor });
    this.rightGround = new THREE.Mesh(sideGeo, this.rightGroundMat);
    this.rightGround.position.set(180, 0.04, -180);
    this.scene.add(this.rightGround);

    // Franja de arena dorada y espuma de olas para la Costa Dorada
    const beachGeo = new THREE.PlaneGeometry(13, 1000);
    beachGeo.rotateX(-Math.PI / 2);
    this.beachMat = new THREE.MeshLambertMaterial({
      color: 0xf6d78e,
      transparent: true,
      opacity: 1,
    });
    this.beachStrip = new THREE.Mesh(beachGeo, this.beachMat);
    this.beachStrip.position.set(-16.2, 0.07, -180);
    this.scene.add(this.beachStrip);

    const foamGeo = new THREE.PlaneGeometry(1.3, 1000);
    foamGeo.rotateX(-Math.PI / 2);
    this.foamMat = new THREE.MeshBasicMaterial({
      color: 0xe8fbff,
      transparent: true,
      opacity: 0.9,
    });
    this.foamStrip = new THREE.Mesh(foamGeo, this.foamMat);
    this.foamStrip.position.set(-22.8, 0.08, -180);
    this.scene.add(this.foamStrip);
  }

  async loadModels() {
    const loader = new GLTFLoader();
    try {
      const signGltf = await new Promise((resolve, reject) => {
        loader.load('/models/roads/sign-highway-wide.glb', resolve, undefined, reject);
      });
      this.signModel = signGltf.scene;
    } catch {
      this.signModel = null;
    }
  }

  setBiome(biome) {
    if (!biome) return;
    this.currentBiome = biome;
    this.targetLeftColor.setHex(biome.groundLeft);
    this.targetRightColor.setHex(biome.groundRight);
  }

  buildPalmTree(leanDir = 1, scale = 1) {
    const s = this.shared;
    const palm = new THREE.Group();
    let curX = 0;
    let curY = 0;

    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(s.trunkSegGeo, s.palmWoodMat);
      const tilt = leanDir * (0.06 + i * 0.055);
      seg.position.set(curX, curY + 0.62, 0);
      seg.rotation.z = -tilt;
      seg.scale.setScalar(1 - i * 0.08);
      palm.add(seg);
      curX += Math.sin(tilt) * 1.22;
      curY += Math.cos(tilt) * 1.22;
    }

    const crown = new THREE.Group();
    crown.position.set(curX, curY + 0.1, 0);
    for (let f = 0; f < 6; f++) {
      const frondPivot = new THREE.Group();
      frondPivot.rotation.y = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(
        s.palmFrondGeo,
        f % 2 === 0 ? s.palmLeafMatA : s.palmLeafMatB,
      );
      frond.position.set(0, -0.15, 1.15);
      frond.rotation.x = 0.38;
      frondPivot.add(frond);
      crown.add(frondPivot);
    }
    palm.add(crown);
    palm.scale.setScalar(scale);
    return palm;
  }

  buildBuilding(seed, side) {
    const s = this.shared;
    const group = new THREE.Group();
    const w = 6.5 + hash01(seed, 10) * 6;
    const d = 7 + hash01(seed, 11) * 7;
    const h = 13 + hash01(seed, 12) * 32;
    const mat = s.cityMats[Math.floor(hash01(seed, 13) * s.cityMats.length)];

    const body = new THREE.Mesh(s.boxGeo, mat);
    body.scale.set(w, h, d);
    body.position.y = h / 2;
    group.add(body);

    const bands = Math.min(6, Math.floor(h / 5));
    for (let b = 1; b <= bands; b++) {
      const win = new THREE.Mesh(s.boxGeo, s.windowBandMat);
      win.scale.set(w + 0.16, 0.65, d + 0.16);
      win.position.y = b * 4.2;
      group.add(win);
    }

    group.position.x = side * (17 + w / 2 + hash01(seed, 14) * 26);
    return group;
  }

  buildCanyonMesa(seed, side) {
    const s = this.shared;
    const group = new THREE.Group();
    const r = 7 + hash01(seed, 20) * 12;
    const h1 = 9 + hash01(seed, 21) * 18;
    const mat1 = s.canyonMats[Math.floor(hash01(seed, 22) * s.canyonMats.length)];

    const base = new THREE.Mesh(s.mesaGeo, mat1);
    base.scale.set(r, h1, r * 0.85);
    base.position.y = h1 / 2;
    group.add(base);

    if (hash01(seed, 23) > 0.35) {
      const h2 = 6 + hash01(seed, 24) * 14;
      const mat2 = s.canyonMats[(Math.floor(hash01(seed, 22) * 3) + 1) % s.canyonMats.length];
      const top = new THREE.Mesh(s.mesaGeo, mat2);
      top.scale.set(r * 0.58, h2, r * 0.52);
      top.position.y = h1 + h2 / 2 - 0.5;
      group.add(top);
    }

    group.position.x = side * (22 + r * 0.6 + hash01(seed, 25) * 34);
    group.rotation.y = hash01(seed, 26) * Math.PI;
    return group;
  }

  buildCactus(scale = 1) {
    const s = this.shared;
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(s.cactusGeo, s.cactusMat);
    trunk.scale.set(1, 3.8, 1);
    trunk.position.y = 1.9;
    group.add(trunk);

    const armL = new THREE.Mesh(s.cactusGeo, s.cactusMat);
    armL.scale.set(0.75, 1.5, 0.75);
    armL.position.set(-0.65, 2.3, 0);
    armL.rotation.z = 0.45;
    group.add(armL);

    const armR = new THREE.Mesh(s.cactusGeo, s.cactusMat);
    armR.scale.set(0.75, 1.4, 0.75);
    armR.position.set(0.65, 1.9, 0);
    armR.rotation.z = -0.45;
    group.add(armR);

    group.scale.setScalar(scale);
    return group;
  }

  populateBiomeProps(group, segIndex, zPosition, biomeId) {
    const s = this.shared;

    if (biomeId === 'coast') {
      // Palmeras a ambos lados de la carretera costera
      const leftPalm = this.buildPalmTree(-1, 1.05 + hash01(segIndex, 1) * 0.35);
      leftPalm.position.set(-12.4 - hash01(segIndex, 2) * 3.2, 0.08, zPosition);
      leftPalm.rotation.y = hash01(segIndex, 3) * Math.PI * 2;
      group.add(leftPalm);

      const rightPalm = this.buildPalmTree(1, 1.1 + hash01(segIndex, 4) * 0.35);
      rightPalm.position.set(12.2 + hash01(segIndex, 5) * 3.5, 0.08, zPosition + 4);
      rightPalm.rotation.y = hash01(segIndex, 6) * Math.PI * 2;
      group.add(rightPalm);

      // Villas costeras y colinas verdes en el lado derecho
      if (Math.abs(segIndex) % 2 === 0) {
        const villa = new THREE.Group();
        const mat = s.villaMats[Math.abs(segIndex) % s.villaMats.length];
        const house = new THREE.Mesh(s.boxGeo, mat);
        house.scale.set(6.5, 5.2, 7.5);
        house.position.y = 2.6;
        const roof = new THREE.Mesh(s.hillGeo, s.roofMat);
        roof.scale.set(5.4, 2.6, 6.2);
        roof.position.y = 6.5;
        roof.rotation.y = Math.PI / 4;
        villa.add(house, roof);
        villa.position.set(22 + hash01(segIndex, 7) * 10, 0.05, zPosition);
        group.add(villa);
      }

      if (Math.abs(segIndex) % 3 === 0) {
        const hill = new THREE.Mesh(s.hillGeo, s.coastHillMat);
        const r = 18 + hash01(segIndex, 8) * 16;
        const h = 14 + hash01(segIndex, 9) * 18;
        hill.scale.set(r, h, r);
        hill.position.set(52 + hash01(segIndex, 10) * 28, h * 0.45, zPosition);
        group.add(hill);
      }
    } else if (biomeId === 'city') {
      // Edificios coloridos iluminados por el sol + árboles de bulevar
      const leftBldg = this.buildBuilding(segIndex * 2, -1);
      leftBldg.position.z = zPosition;
      const rightBldg = this.buildBuilding(segIndex * 2 + 1, 1);
      rightBldg.position.z = zPosition;
      group.add(leftBldg, rightBldg);

      for (const side of [-1, 1]) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(s.trunkSegGeo, s.palmWoodMat);
        trunk.scale.set(1, 1.6, 1);
        trunk.position.y = 1.1;
        const crown = new THREE.Mesh(s.treeCrownGeo, s.palmLeafMatA);
        crown.scale.setScalar(1.2 + hash01(segIndex, side + 5) * 0.4);
        crown.position.y = 3.2;
        tree.add(trunk, crown);
        tree.position.set(side * 12.2, 0.05, zPosition);
        group.add(tree);
      }
    } else {
      // Cañón del Sol: mesas de roca roja escalonadas + cactus saguaro
      if (Math.abs(segIndex) % 2 === 0) {
        const leftMesa = this.buildCanyonMesa(segIndex * 3, -1);
        leftMesa.position.z = zPosition;
        group.add(leftMesa);

        const rightMesa = this.buildCanyonMesa(segIndex * 3 + 1, 1);
        rightMesa.position.z = zPosition;
        group.add(rightMesa);
      }

      for (const side of [-1, 1]) {
        const cactus = this.buildCactus(0.95 + hash01(segIndex, side + 30) * 0.5);
        cactus.position.set(
          side * (12.4 + hash01(segIndex, side + 32) * 5.5),
          0.05,
          zPosition + (side * 4),
        );
        cactus.rotation.y = hash01(segIndex, side + 34) * Math.PI;
        group.add(cactus);
      }
    }
  }

  createInitialRoad() {
    const segmentsForward = Math.floor(this.visibleSegments * 0.78);
    const segmentsBackward = this.visibleSegments - segmentsForward;

    for (let i = 0; i < segmentsForward; i++) {
      this.addRoadSegment(-i * this.actualSegmentLength);
    }

    for (let i = 1; i <= segmentsBackward; i++) {
      this.addRoadSegment(i * this.actualSegmentLength);
    }
  }

  addRoadSegment(zPosition) {
    const s = this.shared;
    const group = new THREE.Group();

    // Calzada de 4 carriles con textura nítida y sombras proyectadas
    const roadMesh = new THREE.Mesh(s.roadGeo, s.roadMat);
    roadMesh.position.set(0, 0.2, zPosition);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Guardarraíles bajos plateados a izquierda y derecha
    for (const side of [-1, 1]) {
      const beam = new THREE.Mesh(s.railBeamGeo, s.railMat);
      beam.position.set(side * 9.65, 0.56, zPosition);
      const postA = new THREE.Mesh(s.railPostGeo, s.railMat);
      postA.position.set(side * 9.65, 0.42, zPosition - 5);
      const postB = new THREE.Mesh(s.railPostGeo, s.railMat);
      postB.position.set(side * 9.65, 0.42, zPosition + 5);
      group.add(beam, postA, postB);
    }

    const segIndex = Math.round(zPosition / this.actualSegmentLength);

    // Pórtico elevado de autopista cada 9 segmentos (180m)
    if (this.signModel && segIndex !== 0 && Math.abs(segIndex) % 9 === 0) {
      const sign = this.signModel.clone();
      sign.position.set(0, 0.15, zPosition);
      sign.scale.set(20, 20, 20);
      sign.rotation.y = Math.PI / 2;
      group.add(sign);
    }

    this.populateBiomeProps(group, segIndex, zPosition, this.currentBiome.id);

    this.scene.add(group);
    this.roadSegments.push({
      model: group,
      roadMesh,
      position: zPosition,
    });

    return group;
  }

  update(deltaTime = 0.016) {
    const groundZ = this.playerZPosition - 220;
    if (this.leftGround) this.leftGround.position.z = groundZ;
    if (this.rightGround) this.rightGround.position.z = groundZ;
    if (this.beachStrip) this.beachStrip.position.z = groundZ;
    if (this.foamStrip) this.foamStrip.position.z = groundZ;

    const t = Math.min(1, 1 - Math.exp(-1.8 * deltaTime));
    this.leftGroundColor.lerp(this.targetLeftColor, t);
    this.rightGroundColor.lerp(this.targetRightColor, t);
    this.leftGroundMat.color.copy(this.leftGroundColor);
    this.rightGroundMat.color.copy(this.rightGroundColor);

    const targetBeachOpacity = this.currentBiome.id === 'coast' ? 1 : 0;
    this.beachMat.opacity = THREE.MathUtils.lerp(this.beachMat.opacity, targetBeachOpacity, t);
    this.foamMat.opacity = THREE.MathUtils.lerp(
      this.foamMat.opacity,
      targetBeachOpacity * 0.9,
      t,
    );
    this.beachStrip.visible = this.beachMat.opacity > 0.02;
    this.foamStrip.visible = this.foamMat.opacity > 0.02;

    this.updateRoadSegments();
  }

  updateRoadSegments() {
    const segmentsForward = Math.floor(this.visibleSegments * 0.78);
    const segmentsBackward = this.visibleSegments - segmentsForward;

    const targetForwardZ = this.playerZPosition - segmentsForward * this.actualSegmentLength;
    const targetBackwardZ = this.playerZPosition + segmentsBackward * this.actualSegmentLength;

    while (this.roadSegments.length > 0 && this.roadSegments[0].position > targetBackwardZ) {
      const oldSegment = this.roadSegments.shift();
      this.scene.remove(oldSegment.model);
    }

    while (
      this.roadSegments.length > 0 &&
      this.roadSegments[this.roadSegments.length - 1].position < targetForwardZ
    ) {
      const oldSegment = this.roadSegments.pop();
      this.scene.remove(oldSegment.model);
    }

    this.roadSegments.sort((a, b) => b.position - a.position);

    if (this.roadSegments.length > 0) {
      let frontmostZ = this.roadSegments[this.roadSegments.length - 1].position;
      while (frontmostZ > targetForwardZ) {
        frontmostZ -= this.actualSegmentLength;
        this.addRoadSegment(frontmostZ);
      }
    } else {
      let frontmostZ = this.playerZPosition;
      for (let i = 0; i < segmentsForward; i++) {
        frontmostZ -= this.actualSegmentLength;
        this.addRoadSegment(frontmostZ);
      }
    }

    if (this.roadSegments.length > 0) {
      let backmostZ = this.roadSegments[0].position;
      while (backmostZ < targetBackwardZ) {
        backmostZ += this.actualSegmentLength;
        this.addRoadSegment(backmostZ);
      }
    } else {
      let backmostZ = this.playerZPosition;
      for (let i = 0; i < segmentsBackward; i++) {
        backmostZ += this.actualSegmentLength;
        this.addRoadSegment(backmostZ);
      }
    }
  }

  setPlayerZPosition(zPosition) {
    this.playerZPosition = zPosition;
  }

  getPlayerZPosition() {
    return this.playerZPosition;
  }

  getLanePosition(laneIndex) {
    const scaledRoadWidth = this.roadWidth * this.scaleFactor.x;
    const usableRoadWidth = scaledRoadWidth * this.laneAreaPercentage;
    const scaledLaneWidth = usableRoadWidth / 4;
    const sideMargin = (scaledRoadWidth - usableRoadWidth) / 2;
    const laneStartX = -scaledRoadWidth / 2 + sideMargin;
    return laneStartX + scaledLaneWidth * (laneIndex + 0.5);
  }

  reset() {
    for (const segment of this.roadSegments) {
      this.scene.remove(segment.model);
    }
    this.roadSegments = [];
    this.playerZPosition = 0;
    this.setBiome(BIOMES[0]);
    this.leftGroundColor.setHex(BIOMES[0].groundLeft);
    this.rightGroundColor.setHex(BIOMES[0].groundRight);
    this.leftGroundMat.color.copy(this.leftGroundColor);
    this.rightGroundMat.color.copy(this.rightGroundColor);
    this.beachMat.opacity = 1;
    this.foamMat.opacity = 0.9;
    this.beachStrip.visible = true;
    this.foamStrip.visible = true;
    this.createInitialRoad();
  }
}
