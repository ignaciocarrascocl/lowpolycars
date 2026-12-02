import GUI from 'lil-gui';
import * as THREE from 'three';

export default class GuiManager {
  constructor(scene, car, directionalLight, ambientLight, roadManager, playerController) {
    this.scene = scene;
    this.car = car;
    this.directionalLight = directionalLight;
    this.ambientLight = ambientLight;
    this.roadManager = roadManager;
    this.playerController = playerController;
    this.camera = null;
    this.postProcessing = null;

    this.gui = new GUI({ title: 'Debug Autopista' });

    const showByDefault = window.location.search.includes('debug=1');
    if (!showByDefault) {
      this.gui.hide();
    }

    this.onToggleKeyBound = (e) => {
      if (e.code === 'Backquote') {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        if (this.gui._hidden) {
          this.gui.show();
        } else {
          this.gui.hide();
        }
      }
    };
    document.addEventListener('keydown', this.onToggleKeyBound);

    this.init();
  }

  setCamera(camera) {
    this.camera = camera;
  }

  setPostProcessing(postProcessing) {
    this.postProcessing = postProcessing;
    this.setupPostProcessingFolder();
  }

  init() {
    this.setupRoadFolder();
    this.setupEnvironmentFolder();
  }

  setupRoadFolder() {
    const roadFolder = this.gui.addFolder('Carretera y Vehículo');

    if (this.playerController) {
      const speedFolder = roadFolder.addFolder('Velocidad');
      speedFolder
        .add(this.playerController, 'velocity', 150, 1200)
        .name('Velocidad actual')
        .listen();
      speedFolder.add(this.playerController, 'speedFactor', 0.01, 0.2).name('Factor mundo');
    }

    roadFolder
      .add(this.roadManager, 'visibleSegments', 10, 40, 1)
      .name('Segmentos visibles')
      .onChange(() => {
        this.roadManager.reset();
      });
  }

  setupEnvironmentFolder() {
    const environmentFolder = this.gui.addFolder('Ambiente');
    const skySettings = {
      color: '#' + this.scene.background.getHexString(),
    };

    environmentFolder
      .addColor(skySettings, 'color')
      .name('Color del cielo')
      .onChange((value) => {
        this.scene.background = new THREE.Color(value);
        if (this.scene.fog) {
          this.scene.fog.color = new THREE.Color(value);
        }
      });

    const fogSettings = {
      enabled: !!this.scene.fog,
      near: this.scene.fog ? this.scene.fog.near : 50,
      far: this.scene.fog ? this.scene.fog.far : 250,
    };

    environmentFolder
      .add(fogSettings, 'enabled')
      .name('Activar niebla')
      .onChange((value) => {
        if (value) {
          this.scene.fog = new THREE.Fog(
            this.scene.background,
            fogSettings.near,
            fogSettings.far,
          );
        } else {
          this.scene.fog = null;
        }
      });

    environmentFolder
      .add(fogSettings, 'near', 0, 150)
      .name('Niebla cerca')
      .onChange((value) => {
        if (this.scene.fog) this.scene.fog.near = value;
      });

    environmentFolder
      .add(fogSettings, 'far', 50, 500)
      .name('Niebla lejos')
      .onChange((value) => {
        if (this.scene.fog) this.scene.fog.far = value;
      });
  }

  setupPostProcessingFolder() {
    if (!this.postProcessing) return;
    const postFolder = this.gui.addFolder('Post-Procesamiento');
    const params = this.postProcessing.getDofParams();

    postFolder
      .add(params, 'enabled')
      .name('Activar efectos')
      .onChange((value) => this.postProcessing.setEnabled(value));

    postFolder
      .add(params, 'exposure', 0, 2, 0.01)
      .name('Exposición')
      .onChange((value) => this.postProcessing.setExposure(value));
  }

  destroy() {
    document.removeEventListener('keydown', this.onToggleKeyBound);
    if (this.gui) this.gui.destroy();
  }
}
