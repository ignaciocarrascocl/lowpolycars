<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import GameInit from './gameinit.js';
import MainMenu from './components/MainMenu.vue';
import GameHud from './components/GameHud.vue';
import PauseDialog from './components/PauseDialog.vue';
import GameOverDialog from './components/GameOverDialog.vue';
import { getCarConfig } from './gameConfig.js';

const gameContainer = ref(null);
const gameInstance = ref(null);
const isTouchDevice = ref(false);

const gameState = ref({
  state: 'loading',
  score: 0,
  distanceKm: 0,
  kmh: 0,
  speedRatio: 0,
  topSpeedKmh: 0,
  durability: 3,
  maxDurability: 3,
  nitro: 0,
  nitroActive: false,
  nitroReady: false,
  nearMissCount: 0,
  nearMissCombo: 1,
  wrongWayActive: false,
  biomeName: 'COSTA DORADA',
  biomeBanner: null,
  wreckReason: '',
  isNewHighScore: false,
  newlyUnlockedCars: [],
  toast: null,
  highScore: 0,
  bestDistanceKm: 0,
  unlockedCars: ['sedan', 'taxi'],
  previewCar: getCarConfig('sedan'),
  previewCarUnlocked: true,
  muted: false,
});

let swipeStartX = null;
let swipeStartY = null;
let pointerMediaQuery = null;

function updateTouchDetection() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  isTouchDevice.value = Boolean(coarse || (hasTouch && window.innerWidth < 1024));
}

function handleCanvasTouchStart(event) {
  if (gameState.value.state !== 'playing' || event.touches.length === 0) return;
  const touch = event.touches[0];
  swipeStartX = touch.clientX;
  swipeStartY = touch.clientY;
}

function handleCanvasTouchEnd(event) {
  if (
    gameState.value.state !== 'playing' ||
    swipeStartX === null ||
    event.changedTouches.length === 0
  ) {
    swipeStartX = null;
    swipeStartY = null;
    return;
  }

  const touch = event.changedTouches[0];
  const dx = touch.clientX - swipeStartX;
  const dy = touch.clientY - swipeStartY;
  swipeStartX = null;
  swipeStartY = null;

  if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) {
      gameInstance.value?.playerController?.steerLeft();
    } else {
      gameInstance.value?.playerController?.steerRight();
    }
  }
}

onMounted(() => {
  updateTouchDetection();
  pointerMediaQuery = window.matchMedia?.('(pointer: coarse)');
  pointerMediaQuery?.addEventListener?.('change', updateTouchDetection);
  window.addEventListener('resize', updateTouchDetection);

  gameInstance.value = new GameInit(gameContainer.value, {
    onStateChange: (snapshot) => {
      gameState.value = snapshot;
    },
  });
});

onBeforeUnmount(() => {
  pointerMediaQuery?.removeEventListener?.('change', updateTouchDetection);
  window.removeEventListener('resize', updateTouchDetection);
  gameInstance.value?.destroy();
});
</script>

<template>
  <main class="game-shell">
    <div
      ref="gameContainer"
      class="game-container"
      @touchstart.passive="handleCanvasTouchStart"
      @touchend.passive="handleCanvasTouchEnd"
    ></div>

    <div v-if="gameState.state === 'loading'" class="loading-overlay" role="status">
      <div class="loading-card">
        <div class="spinner" aria-hidden="true"></div>
        <h1>AUTOPISTA TURBO</h1>
        <p>Preparando autopista solar...</p>
      </div>
    </div>

    <MainMenu
      v-else-if="gameState.state === 'menu'"
      :game-state="gameState"
      @select-car="(id) => gameInstance?.selectCar(id)"
      @start-game="() => gameInstance?.startGame()"
      @toggle-mute="() => gameInstance?.toggleMute()"
    />

    <GameHud
      v-if="
        gameState.state === 'playing' ||
        gameState.state === 'paused' ||
        gameState.state === 'wrecking'
      "
      :game-state="gameState"
      :is-touch-device="isTouchDevice"
      @pause="() => gameInstance?.pauseGame()"
      @steer-left="() => gameInstance?.playerController?.steerLeft()"
      @steer-right="() => gameInstance?.playerController?.steerRight()"
      @accel-start="() => gameInstance?.playerController?.setAccelerating(true)"
      @accel-end="() => gameInstance?.playerController?.setAccelerating(false)"
      @brake-start="() => gameInstance?.playerController?.setBraking(true)"
      @brake-end="() => gameInstance?.playerController?.setBraking(false)"
      @nitro="() => gameInstance?.playerController?.triggerNitro()"
    />

    <PauseDialog
      :open="gameState.state === 'paused'"
      :muted="gameState.muted"
      @resume="() => gameInstance?.resumeGame()"
      @restart="() => gameInstance?.startGame()"
      @menu="() => gameInstance?.returnToMenu()"
      @toggle-mute="() => gameInstance?.toggleMute()"
    />

    <GameOverDialog
      :open="gameState.state === 'gameover'"
      :game-state="gameState"
      @retry="() => gameInstance?.startGame()"
      @menu="() => gameInstance?.returnToMenu()"
    />
  </main>
</template>

<style scoped>
.game-shell {
  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
}

.game-container {
  position: fixed;
  inset: 0;
  touch-action: none;
}

.loading-overlay {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at center, #3b1f5e 0%, #160f30 100%);
}

.loading-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 1.85rem 2.4rem;
  border-radius: 1.1rem;
  border: 2px solid rgba(255, 196, 77, 0.55);
  background: rgba(20, 14, 42, 0.9);
  text-align: center;
}

.loading-card h1 {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.7rem;
  letter-spacing: 0.06em;
  color: #ffe259;
}

.loading-card p {
  font-size: 0.92rem;
  color: #dcd6f7;
}

.spinner {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 3px solid rgba(255, 226, 89, 0.22);
  border-top-color: #ffe259;
  animation: spin 0.75s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
