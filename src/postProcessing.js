import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export default class PostProcessingManager {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.params = {
      enabled: true,
      exposure: 1.1,
      bloomStrength: 0.25,
      bloomRadius: 0.5,
      bloomThreshold: 0.88,
    };

    this.renderTarget = null;
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.outputPass = null;

    this.init();
  }

  init() {
    const pixelRatio = this.renderer.getPixelRatio();
    const width = Math.max(1, Math.floor(window.innerWidth * pixelRatio));
    const height = Math.max(1, Math.floor(window.innerHeight * pixelRatio));

    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(window.innerWidth, window.innerHeight);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      this.params.bloomStrength,
      this.params.bloomRadius,
      this.params.bloomThreshold,
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.renderer.toneMappingExposure = this.params.exposure;
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  update(playerController = null) {
    if (this.bloomPass) {
      const targetStrength = playerController?.nitroActive
        ? 0.42
        : this.params.bloomStrength;
      this.bloomPass.strength = THREE.MathUtils.lerp(
        this.bloomPass.strength,
        targetStrength,
        0.1,
      );
    }

    if (this.composer && this.params.enabled) {
      this.composer.render();
    } else if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  setEnabled(enabled) {
    this.params.enabled = enabled;
  }

  setExposure(exposure) {
    this.params.exposure = exposure;
    if (this.renderer) {
      this.renderer.toneMappingExposure = exposure;
    }
  }

  getDofParams() {
    return {
      enabled: this.params.enabled,
      exposure: this.params.exposure,
    };
  }
}
