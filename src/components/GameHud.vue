<script setup>
import { computed } from 'vue';

const props = defineProps({
  gameState: { type: Object, required: true },
  isTouchDevice: { type: Boolean, default: false },
});

const emit = defineEmits([
  'pause',
  'steer-left',
  'steer-right',
  'accel-start',
  'accel-end',
  'brake-start',
  'brake-end',
  'nitro',
]);

const rpmSegments = computed(() => {
  const activeCount = props.gameState.nitroActive
    ? 12
    : Math.max(2, Math.round((props.gameState.speedRatio || 0) * 12));
  return Array.from({ length: 12 }, (_, idx) => ({
    idx,
    active: idx < activeCount,
    zone: idx < 5 ? 'low' : idx < 9 ? 'mid' : 'high',
  }));
});

function formatNumber(n) {
  return Number(n || 0).toLocaleString('es-ES');
}
</script>

<template>
  <section class="hud-shell" aria-label="Panel de carrera">
    <div class="hud-inner">
      <div class="hud-top">
        <div class="score-cluster">
          <div class="score-card">
            <span class="cluster-label">PUNTUACIÓN</span>
            <strong class="score-big">{{ formatNumber(gameState.score) }}</strong>
            <div class="dist-biome-row">
              <span class="dist-badge">{{ gameState.distanceKm.toFixed(2) }} KM</span>
              <span class="biome-chip">{{ gameState.biomeName }}</span>
            </div>
          </div>

          <div class="multiplier-stack">
            <span v-if="gameState.nearMissCombo > 1" class="arcade-pill combo">
              ★ COMBO x{{ gameState.nearMissCombo }}
            </span>
            <span v-if="gameState.wrongWayActive" class="arcade-pill wrongway">
              ⚠ CONTRAMANO x2
            </span>
            <span v-if="gameState.nitroActive" class="arcade-pill nitro">
              ⚡ TURBO x2
            </span>
          </div>
        </div>

        <div class="status-cluster">
          <div class="shield-card" aria-label="Escudo del vehículo">
            <span class="cluster-label">ESCUDO</span>
            <div class="shield-bars">
              <span
                v-for="i in gameState.maxDurability"
                :key="i"
                class="shield-seg"
                :class="{ active: i <= gameState.durability }"
              ></span>
            </div>
          </div>

          <button
            type="button"
            class="pause-btn"
            aria-label="Pausar partida"
            title="Pausa (P / Esc)"
            @click="emit('pause')"
          >
            ❚❚
          </button>
        </div>
      </div>

      <div class="center-banners">
        <div
          v-if="gameState.biomeBanner"
          :key="'biome-' + gameState.biomeBanner.id"
          class="biome-banner"
        >
          <span class="biome-sub">ENTRANDO EN ZONA</span>
          <strong>{{ gameState.biomeBanner.text }}</strong>
        </div>

        <div
          v-if="gameState.toast"
          :key="'toast-' + gameState.toast.id"
          class="toast-banner"
          :class="gameState.toast.tone"
        >
          {{ gameState.toast.text }}
        </div>
      </div>

      <div class="hud-bottom">
        <div class="cockpit-bar" :class="{ 'nitro-on': gameState.nitroActive }">
          <div class="speedo-block">
            <strong class="speed-digits">{{ gameState.kmh }}</strong>
            <span class="speed-unit">KM/H</span>
          </div>

          <div class="gauges-col">
            <div class="rpm-strip" aria-hidden="true">
              <span
                v-for="seg in rpmSegments"
                :key="seg.idx"
                class="rpm-seg"
                :class="[seg.zone, { active: seg.active }]"
              ></span>
            </div>

            <div class="nitro-meter">
              <div class="nitro-header">
                <span>TURBO NITRO</span>
                <span v-if="gameState.nitroActive" class="nitro-status active">
                  ⚡ ¡MÁXIMA POTENCIA!
                </span>
                <span v-else-if="gameState.nitroReady" class="nitro-status ready">
                  ¡LISTO! [ESPACIO]
                </span>
                <span v-else class="nitro-status">{{ gameState.nitro }}%</span>
              </div>
              <div class="nitro-track">
                <div
                  class="nitro-fill"
                  :class="{ ready: gameState.nitroReady, active: gameState.nitroActive }"
                  :style="{ width: gameState.nitro + '%' }"
                ></div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="isTouchDevice" class="touch-controls">
          <div class="touch-group">
            <button
              type="button"
              class="touch-btn steer"
              aria-label="Mover a carril izquierdo"
              @pointerdown.prevent="emit('steer-left')"
            >
              ◀
            </button>
            <button
              type="button"
              class="touch-btn steer"
              aria-label="Mover a carril derecho"
              @pointerdown.prevent="emit('steer-right')"
            >
              ▶
            </button>
          </div>

          <div class="touch-group">
            <button
              type="button"
              class="touch-btn nitro"
              :disabled="!gameState.nitroReady && !gameState.nitroActive"
              aria-label="Activar Turbo Nitro"
              @pointerdown.prevent="emit('nitro')"
            >
              TURBO
            </button>
            <button
              type="button"
              class="touch-btn brake"
              aria-label="Frenar"
              @pointerdown.prevent="emit('brake-start')"
              @pointerup.prevent="emit('brake-end')"
              @pointercancel.prevent="emit('brake-end')"
              @pointerleave="emit('brake-end')"
            >
              FRENO
            </button>
            <button
              type="button"
              class="touch-btn gas"
              aria-label="Acelerar"
              @pointerdown.prevent="emit('accel-start')"
              @pointerup.prevent="emit('accel-end')"
              @pointercancel.prevent="emit('accel-end')"
              @pointerleave="emit('accel-end')"
            >
              GAS
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hud-shell {
  position: fixed;
  inset: 0;
  z-index: 10;
  pointer-events: none;
  display: flex;
  justify-content: center;
}

.hud-inner {
  width: 100%;
  max-width: 1280px;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: max(1rem, env(safe-area-inset-top, 0px))
    max(1.4rem, env(safe-area-inset-right, 0px))
    max(1rem, env(safe-area-inset-bottom, 0px))
    max(1.4rem, env(safe-area-inset-left, 0px));
}

.hud-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.score-cluster {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.score-card {
  background: rgba(20, 14, 42, 0.8);
  backdrop-filter: blur(10px);
  border: 2px solid rgba(255, 196, 77, 0.55);
  border-radius: 0.9rem;
  padding: 0.6rem 1.15rem;
  transform: skewX(-8deg);
  box-shadow: 0 10px 26px rgba(10, 6, 26, 0.45);
  display: flex;
  flex-direction: column;
}

.cluster-label {
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.15em;
  color: #ffd37a;
}

.score-big {
  font-family: var(--font-display);
  font-style: italic;
  font-size: clamp(2.05rem, 4.4vw, 3.1rem);
  line-height: 1.02;
  font-variant-numeric: tabular-nums;
  background: linear-gradient(180deg, #ffffff 15%, #ffe270 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 3px 0 rgba(16, 8, 34, 0.95));
}

.dist-biome-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.18rem;
}

.dist-badge {
  font-size: 0.95rem;
  font-weight: 800;
  color: #48dbfb;
  font-variant-numeric: tabular-nums;
}

.biome-chip {
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  background: rgba(255, 184, 48, 0.2);
  color: #ffe599;
  border: 1px solid rgba(255, 184, 48, 0.45);
}

.multiplier-stack {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.arcade-pill {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 0.82rem;
  letter-spacing: 0.05em;
  padding: 0.25rem 0.72rem;
  border-radius: 0.5rem;
  transform: skewX(-10deg);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.35);
}

.arcade-pill.combo {
  background: linear-gradient(135deg, #00d2d3, #1dd1a1);
  color: #092226;
}

.arcade-pill.wrongway {
  background: linear-gradient(135deg, #ffb830, #ff5252);
  color: #1f0a12;
}

.arcade-pill.nitro {
  background: linear-gradient(135deg, #48dbfb, #ffffff);
  color: #081c2e;
}

.status-cluster {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  pointer-events: auto;
}

.shield-card {
  background: rgba(20, 14, 42, 0.8);
  backdrop-filter: blur(10px);
  border: 2px solid rgba(255, 196, 77, 0.5);
  border-radius: 0.85rem;
  padding: 0.58rem 0.95rem;
  transform: skewX(-8deg);
  display: flex;
  flex-direction: column;
  gap: 0.34rem;
}

.shield-bars {
  display: flex;
  gap: 0.4rem;
}

.shield-seg {
  width: 36px;
  height: 13px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  transition: background 180ms ease;
}

.shield-seg.active {
  background: linear-gradient(90deg, #1dd1a1, #ffe259);
  box-shadow: 0 0 12px rgba(29, 209, 161, 0.65);
}

.pause-btn {
  min-inline-size: 48px;
  min-block-size: 48px;
  border-radius: 0.85rem;
  border: 2px solid rgba(255, 196, 77, 0.55);
  background: rgba(20, 14, 42, 0.84);
  color: #ffe89e;
  font-size: 1rem;
  font-weight: 900;
  cursor: pointer;
}

.center-banners {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
}

.biome-banner {
  background: linear-gradient(90deg, rgba(20, 14, 44, 0.88), rgba(52, 22, 68, 0.88));
  border: 2px solid #ffcc4d;
  border-radius: 0.85rem;
  padding: 0.48rem 1.4rem;
  transform: skewX(-10deg);
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  animation: banner-slide 280ms ease-out;
}

.biome-sub {
  font-size: 0.64rem;
  font-weight: 800;
  letter-spacing: 0.2em;
  color: #ffd37a;
}

.biome-banner strong {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.25rem;
  letter-spacing: 0.06em;
  color: #ffffff;
}

.toast-banner {
  padding: 0.5rem 1.25rem;
  border-radius: 0.75rem;
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.05rem;
  letter-spacing: 0.04em;
  transform: skewX(-10deg);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  animation: banner-slide 180ms ease-out;
}

.toast-banner.combo {
  background: rgba(18, 22, 52, 0.88);
  border: 2px solid #48dbfb;
  color: #9ef3ff;
}

.toast-banner.heal {
  background: rgba(14, 42, 36, 0.9);
  border: 2px solid #1dd1a1;
  color: #9effdf;
}

.toast-banner.bonus {
  background: rgba(46, 28, 12, 0.9);
  border: 2px solid #ffe259;
  color: #fff3b0;
}

.toast-banner.danger {
  background: rgba(58, 12, 26, 0.92);
  border: 2px solid #ff476c;
  color: #ffd6de;
}

@keyframes banner-slide {
  from {
    opacity: 0;
    transform: skewX(-10deg) translateY(10px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: skewX(-10deg) translateY(0) scale(1);
  }
}

.hud-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
}

.cockpit-bar {
  display: flex;
  align-items: center;
  gap: 1.15rem;
  padding: 0.68rem 1.25rem;
  width: min(100%, 530px);
  background: rgba(20, 14, 42, 0.84);
  backdrop-filter: blur(12px);
  border: 2px solid rgba(255, 196, 77, 0.55);
  border-radius: 1rem;
  transform: skewX(-8deg);
  box-shadow: 0 14px 32px rgba(8, 5, 22, 0.55);
}

.cockpit-bar.nitro-on {
  border-color: #48dbfb;
  box-shadow: 0 0 28px rgba(72, 219, 251, 0.55);
}

.speedo-block {
  display: flex;
  align-items: baseline;
  gap: 0.32rem;
  min-inline-size: 7.4rem;
}

.speed-digits {
  font-family: var(--font-display);
  font-style: italic;
  font-size: clamp(2.15rem, 4.4vw, 2.95rem);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  text-shadow: 0 3px 0 rgba(0, 0, 0, 0.7);
}

.speed-unit {
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #ffd37a;
}

.gauges-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.rpm-strip {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
}

.rpm-seg {
  height: 8px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
}

.rpm-seg.active.low {
  background: #1dd1a1;
}

.rpm-seg.active.mid {
  background: #ffb830;
}

.rpm-seg.active.high {
  background: #ff476c;
  box-shadow: 0 0 8px rgba(255, 71, 108, 0.7);
}

.nitro-meter {
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
}

.nitro-header {
  display: flex;
  justify-content: space-between;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #e6deff;
}

.nitro-status {
  font-variant-numeric: tabular-nums;
}

.nitro-status.ready {
  color: #ffe259;
}

.nitro-status.active {
  color: #48dbfb;
}

.nitro-track {
  height: 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.nitro-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ff9f43, #ffe259);
  transition: width 80ms linear;
}

.nitro-fill.ready {
  background: linear-gradient(90deg, #00d2d3, #ffe259);
}

.nitro-fill.active {
  background: linear-gradient(90deg, #48dbfb, #ffffff);
}

.touch-controls {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 0.75rem;
  pointer-events: auto;
}

.touch-group {
  display: flex;
  gap: 0.5rem;
}

.touch-btn {
  min-inline-size: 58px;
  min-block-size: 54px;
  padding: 0 0.95rem;
  border-radius: 0.9rem;
  border: 2px solid rgba(255, 196, 77, 0.45);
  background: rgba(20, 14, 42, 0.82);
  color: #fffaf2;
  font-size: 0.86rem;
  font-weight: 800;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.touch-btn.gas {
  border-color: #1dd1a1;
  background: rgba(29, 209, 161, 0.25);
}

.touch-btn.brake {
  border-color: #ff476c;
  background: rgba(255, 71, 108, 0.25);
}

.touch-btn.nitro {
  border-color: #48dbfb;
  background: rgba(72, 219, 251, 0.25);
}

.touch-btn:disabled {
  opacity: 0.35;
}
</style>
