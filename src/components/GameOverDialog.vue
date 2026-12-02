<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  gameState: { type: Object, required: true },
});

const emit = defineEmits(['retry', 'menu']);
const dialogRef = ref(null);

const crashTitle = computed(() =>
  props.gameState.wreckReason === 'head_on'
    ? '¡CHOQUE FRONTAL!'
    : '¡VEHÍCULO DESTRUIDO!',
);

watch(
  () => props.open,
  (isOpen) => {
    const el = dialogRef.value;
    if (!el) return;
    if (isOpen && !el.open) {
      el.showModal();
    } else if (!isOpen && el.open) {
      el.close();
    }
  },
  { immediate: true },
);

function formatNumber(n) {
  return Number(n || 0).toLocaleString('es-ES');
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="game-dialog"
    closedby="none"
    aria-labelledby="gameover-title"
    @cancel.prevent="emit('menu')"
  >
    <div class="dialog-card">
      <div class="header-block">
        <h1 id="gameover-title" class="crash-title">{{ crashTitle }}</h1>
        <span v-if="gameState.isNewHighScore" class="record-badge">
          ★ ¡NUEVO RÉCORD DE PUNTOS! ★
        </span>
      </div>

      <div class="final-score-box">
        <span class="label">PUNTUACIÓN FINAL</span>
        <strong class="value">{{ formatNumber(gameState.score) }}</strong>
      </div>

      <div class="summary-grid">
        <div class="summary-item">
          <span>Distancia</span>
          <strong>{{ gameState.distanceKm.toFixed(2) }} km</strong>
        </div>
        <div class="summary-item">
          <span>Casi choques</span>
          <strong>{{ gameState.nearMissCount }}</strong>
        </div>
        <div class="summary-item">
          <span>Vel. máxima</span>
          <strong>{{ gameState.topSpeedKmh }} km/h</strong>
        </div>
        <div class="summary-item">
          <span>Mejor marca</span>
          <strong>{{ formatNumber(gameState.highScore) }}</strong>
        </div>
      </div>

      <div v-if="gameState.newlyUnlockedCars?.length" class="unlock-banner">
        <strong>🔓 ¡Nuevo vehículo desbloqueado!</strong>
        <span>
          {{ gameState.newlyUnlockedCars.map((c) => c.name).join(', ') }}
        </span>
      </div>

      <div class="dialog-actions">
        <button type="button" class="btn-primary" autofocus @click="emit('retry')">
          Jugar de Nuevo (Enter / R)
        </button>
        <button type="button" class="btn-secondary" @click="emit('menu')">
          Ir al Garaje
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.game-dialog {
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: #fffaf2;
  max-width: min(92vw, 440px);
  width: 100%;
}

.game-dialog:modal {
  overscroll-behavior: contain;
}

.game-dialog::backdrop {
  background: rgba(16, 10, 34, 0.72);
  backdrop-filter: blur(8px);
  overflow: hidden;
  overscroll-behavior: contain;
}

.dialog-card {
  background: rgba(22, 16, 46, 0.95);
  border: 2px solid rgba(255, 94, 98, 0.65);
  border-radius: 1.1rem;
  padding: 1.5rem;
  box-shadow: 0 24px 56px rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  text-align: center;
}

.header-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
}

.crash-title {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.7rem;
  letter-spacing: 0.05em;
  color: #ff6b6b;
  text-wrap: balance;
}

.record-badge {
  background: rgba(255, 226, 89, 0.2);
  border: 1px solid rgba(255, 226, 89, 0.65);
  color: #ffe259;
  font-size: 0.76rem;
  font-weight: 800;
  padding: 0.22rem 0.75rem;
  border-radius: 999px;
  letter-spacing: 0.08em;
}

.final-score-box {
  background: rgba(255, 184, 48, 0.12);
  border: 1px solid rgba(255, 196, 77, 0.4);
  border-radius: 0.85rem;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
}

.final-score-box .label {
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.15em;
  color: #ffd37a;
}

.final-score-box .value {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 2.35rem;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.55rem;
}

.summary-item {
  background: rgba(255, 255, 255, 0.06);
  border-radius: 0.7rem;
  padding: 0.52rem 0.68rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.summary-item span {
  font-size: 0.74rem;
  color: #dcd6f7;
}

.summary-item strong {
  font-size: 1.04rem;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.unlock-banner {
  background: rgba(29, 209, 161, 0.18);
  border: 1px solid rgba(29, 209, 161, 0.55);
  border-radius: 0.75rem;
  padding: 0.6rem 0.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  color: #a8ffdf;
  font-size: 0.88rem;
}

.dialog-actions {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.dialog-actions button {
  min-block-size: 48px;
  border-radius: 0.8rem;
  font-size: 0.98rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-primary {
  border: none;
  font-family: var(--font-display);
  font-style: italic;
  letter-spacing: 0.05em;
  background: linear-gradient(135deg, #ffe259, #ff5e62);
  color: #1c0f2e;
}

.btn-secondary {
  border: 1px solid rgba(255, 196, 77, 0.4);
  background: rgba(255, 255, 255, 0.08);
  color: #fffaf2;
}
</style>
