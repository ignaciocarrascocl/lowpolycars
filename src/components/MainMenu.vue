<script setup>
import { computed } from 'vue';
import { CARS } from '../gameConfig.js';

const props = defineProps({
  gameState: { type: Object, required: true },
});

const emit = defineEmits(['select-car', 'start-game', 'toggle-mute']);

const currentIndex = computed(() => {
  const idx = CARS.findIndex((c) => c.id === props.gameState.previewCar?.id);
  return idx >= 0 ? idx : 0;
});

function prevCar() {
  const nextIdx = (currentIndex.value - 1 + CARS.length) % CARS.length;
  emit('select-car', CARS[nextIdx].id);
}

function nextCar() {
  const nextIdx = (currentIndex.value + 1) % CARS.length;
  emit('select-car', CARS[nextIdx].id);
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('es-ES');
}
</script>

<template>
  <section class="menu-overlay" aria-label="Menú principal">
    <div class="menu-inner">
      <header class="menu-topbar">
        <div class="brand-block">
          <span class="brand-tag">★ EDICIÓN ARCADE OUTRUN ★</span>
          <h1 class="brand-title">AUTOPISTA TURBO</h1>
        </div>

        <div class="records-row">
          <div class="record-pill">
            <span class="record-label">MEJOR PUNTUACIÓN</span>
            <strong class="record-value">{{ formatNumber(gameState.highScore) }}</strong>
          </div>
          <div class="record-pill">
            <span class="record-label">RÉCORD DISTANCIA</span>
            <strong class="record-value">{{ gameState.bestDistanceKm.toFixed(2) }} KM</strong>
          </div>
          <button
            type="button"
            class="icon-pill-btn"
            :aria-label="gameState.muted ? 'Activar sonido' : 'Silenciar sonido'"
            :title="gameState.muted ? 'Sonido desactivado' : 'Sonido activado'"
            @click="emit('toggle-mute')"
          >
            {{ gameState.muted ? '🔇' : '🔊' }}
          </button>
        </div>
      </header>

      <div class="garage-dock">
        <div class="garage-card">
          <div class="garage-header">
            <button
              type="button"
              class="nav-arrow-btn"
              aria-label="Vehículo anterior"
              @click="prevCar"
            >
              ◀
            </button>

            <div class="car-identity">
              <div class="car-meta-row">
                <span class="car-counter">COCHE {{ currentIndex + 1 }} / {{ CARS.length }}</span>
                <span v-if="!gameState.previewCarUnlocked" class="lock-badge">
                  🔒 {{ formatNumber(gameState.previewCar.unlockScore) }} PTS
                </span>
                <span v-else class="unlocked-badge">DISPONIBLE</span>
              </div>
              <h2 class="car-name">{{ gameState.previewCar.name }}</h2>
              <p class="car-desc">{{ gameState.previewCar.desc }}</p>
            </div>

            <button
              type="button"
              class="nav-arrow-btn"
              aria-label="Siguiente vehículo"
              @click="nextCar"
            >
              ▶
            </button>
          </div>

          <div class="stats-grid">
            <div class="stat-row">
              <span>VELOCIDAD</span>
              <div class="stat-track">
                <div
                  class="stat-fill speed"
                  :style="{ width: gameState.previewCar.statBars.speed + '%' }"
                ></div>
              </div>
            </div>
            <div class="stat-row">
              <span>MANEJO</span>
              <div class="stat-track">
                <div
                  class="stat-fill handling"
                  :style="{ width: gameState.previewCar.statBars.handling + '%' }"
                ></div>
              </div>
            </div>
            <div class="stat-row">
              <span>TURBO</span>
              <div class="stat-track">
                <div
                  class="stat-fill nitro"
                  :style="{ width: gameState.previewCar.statBars.nitro + '%' }"
                ></div>
              </div>
            </div>
          </div>

          <button
            type="button"
            class="play-btn"
            :disabled="!gameState.previewCarUnlocked"
            @click="emit('start-game')"
          >
            <template v-if="gameState.previewCarUnlocked">¡ACELERAR A FONDO!</template>
            <template v-else>
              🔒 DESBLOQUEA CON {{ formatNumber(gameState.previewCar.unlockScore) }} PTS
            </template>
          </button>
        </div>

        <p class="controls-hint">
          <span><kbd>WASD</kbd> / <kbd>Flechas</kbd> Conducir</span>
          <span><kbd>Espacio</kbd> Turbo Nitro</span>
          <span><kbd>P</kbd> / <kbd>Esc</kbd> Pausa</span>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.menu-overlay {
  position: fixed;
  inset: 0;
  z-index: 10;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(22, 14, 44, 0.55) 0%,
    rgba(22, 14, 44, 0) 28%,
    rgba(22, 14, 44, 0) 58%,
    rgba(18, 12, 38, 0.78) 100%
  );
  display: flex;
  justify-content: center;
}

.menu-inner {
  width: 100%;
  max-width: 1280px;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: max(1.1rem, env(safe-area-inset-top, 0px))
    max(1.5rem, env(safe-area-inset-right, 0px))
    max(1.1rem, env(safe-area-inset-bottom, 0px))
    max(1.5rem, env(safe-area-inset-left, 0px));
}

.menu-topbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.9rem;
  pointer-events: auto;
}

.brand-block {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.brand-tag {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.18em;
  color: #ffe259;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.65);
}

.brand-title {
  font-family: var(--font-display);
  font-style: italic;
  font-size: clamp(2.2rem, 5vw, 3.6rem);
  letter-spacing: 0.04em;
  line-height: 1;
  background: linear-gradient(180deg, #fff7b0 0%, #ffb830 52%, #ff476c 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 5px 0 rgba(28, 14, 48, 0.9))
    drop-shadow(0 10px 22px rgba(255, 75, 108, 0.45));
  text-wrap: balance;
}

.records-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.record-pill {
  background: rgba(20, 15, 44, 0.82);
  backdrop-filter: blur(12px);
  border: 2px solid rgba(255, 196, 77, 0.5);
  border-radius: 0.8rem;
  padding: 0.48rem 0.95rem;
  display: flex;
  flex-direction: column;
  transform: skewX(-8deg);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
}

.record-label {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #ffd37a;
}

.record-value {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.2rem;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.icon-pill-btn {
  min-inline-size: 46px;
  min-block-size: 46px;
  border-radius: 0.8rem;
  border: 2px solid rgba(255, 196, 77, 0.45);
  background: rgba(20, 15, 44, 0.84);
  color: #fffaf2;
  font-size: 1.2rem;
  cursor: pointer;
}

.garage-dock {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.65rem;
  pointer-events: auto;
}

.garage-card {
  width: min(100%, 510px);
  background: rgba(20, 15, 44, 0.85);
  backdrop-filter: blur(14px);
  border: 2px solid rgba(255, 196, 77, 0.55);
  border-radius: 1.1rem;
  padding: 1rem 1.15rem;
  box-shadow: 0 20px 44px rgba(10, 6, 24, 0.65);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.garage-header {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 0.75rem;
}

.nav-arrow-btn {
  min-inline-size: 46px;
  min-block-size: 46px;
  border-radius: 0.75rem;
  border: 2px solid rgba(255, 196, 77, 0.55);
  background: rgba(255, 184, 48, 0.16);
  color: #ffe89e;
  font-size: 1.05rem;
  font-weight: 800;
  cursor: pointer;
}

.nav-arrow-btn:hover {
  background: rgba(255, 184, 48, 0.32);
}

.car-identity {
  text-align: center;
  min-inline-size: 0;
}

.car-meta-row {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.2rem;
}

.car-counter {
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #ffd37a;
  font-variant-numeric: tabular-nums;
}

.unlocked-badge,
.lock-badge {
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  padding: 0.14rem 0.52rem;
  border-radius: 999px;
}

.unlocked-badge {
  background: rgba(29, 209, 161, 0.22);
  color: #55efc4;
  border: 1px solid rgba(85, 239, 196, 0.5);
}

.lock-badge {
  background: rgba(255, 107, 107, 0.22);
  color: #ff9f7f;
  border: 1px solid rgba(255, 135, 115, 0.5);
}

.car-name {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.45rem;
  letter-spacing: 0.03em;
  color: #ffffff;
  text-wrap: balance;
}

.car-desc {
  font-size: 0.85rem;
  color: #dcd6f7;
  text-wrap: pretty;
}

.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.stat-row {
  display: grid;
  grid-template-columns: 5.8rem 1fr;
  align-items: center;
  gap: 0.65rem;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #ffe5ad;
}

.stat-track {
  height: 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.stat-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 220ms ease-out;
}

.stat-fill.speed {
  background: linear-gradient(90deg, #ffb830, #ff476c);
}

.stat-fill.handling {
  background: linear-gradient(90deg, #00d2d3, #1dd1a1);
}

.stat-fill.nitro {
  background: linear-gradient(90deg, #48dbfb, #ffe259);
}

.play-btn {
  width: 100%;
  min-block-size: 52px;
  border: none;
  border-radius: 0.85rem;
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.15rem;
  letter-spacing: 0.07em;
  color: #1c0f2e;
  background: linear-gradient(135deg, #ffe259 0%, #ffa751 55%, #ff5e62 100%);
  box-shadow: 0 8px 26px rgba(255, 140, 66, 0.5);
  cursor: pointer;
}

.play-btn:hover:not(:disabled) {
  filter: brightness(1.08);
}

.play-btn:disabled {
  background: rgba(255, 255, 255, 0.14);
  color: #ffcc80;
  box-shadow: none;
  cursor: not-allowed;
  font-size: 0.9rem;
}

.controls-hint {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.9rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: #fff6df;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.85);
}

.controls-hint kbd {
  background: rgba(20, 15, 44, 0.88);
  border: 1px solid rgba(255, 204, 102, 0.45);
  border-radius: 0.35rem;
  padding: 0.12rem 0.45rem;
  font-family: inherit;
  font-size: 0.76rem;
  color: #ffe259;
}

@media (pointer: coarse) {
  .controls-hint {
    display: none;
  }
}
</style>
