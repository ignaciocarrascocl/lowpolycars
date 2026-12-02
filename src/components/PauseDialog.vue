<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  muted: { type: Boolean, default: false },
});

const emit = defineEmits(['resume', 'restart', 'menu', 'toggle-mute']);
const dialogRef = ref(null);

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
</script>

<template>
  <dialog
    ref="dialogRef"
    class="game-dialog"
    aria-labelledby="pause-title"
    @cancel.prevent="emit('resume')"
  >
    <div class="dialog-card">
      <h1 id="pause-title" class="dialog-title">CARRERA EN PAUSA</h1>
      <p class="dialog-subtitle">La autopista solar te espera.</p>

      <div class="dialog-actions">
        <button type="button" class="btn-primary" autofocus @click="emit('resume')">
          Continuar Carrera
        </button>
        <button type="button" class="btn-secondary" @click="emit('restart')">
          Reiniciar Partida
        </button>
        <button type="button" class="btn-secondary" @click="emit('toggle-mute')">
          {{ muted ? '🔇 Sonido: Desactivado' : '🔊 Sonido: Activado' }}
        </button>
        <button type="button" class="btn-ghost" @click="emit('menu')">
          Volver al Garaje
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
  max-width: min(92vw, 400px);
  width: 100%;
}

.game-dialog:modal {
  overscroll-behavior: contain;
}

.game-dialog::backdrop {
  background: rgba(16, 10, 34, 0.68);
  backdrop-filter: blur(6px);
  overflow: hidden;
  overscroll-behavior: contain;
}

.dialog-card {
  background: rgba(22, 16, 46, 0.94);
  border: 2px solid rgba(255, 196, 77, 0.6);
  border-radius: 1.1rem;
  padding: 1.55rem;
  box-shadow: 0 24px 52px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  text-align: center;
}

.dialog-title {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 1.65rem;
  letter-spacing: 0.05em;
  color: #ffe259;
  text-wrap: balance;
}

.dialog-subtitle {
  font-size: 0.9rem;
  color: #dcd6f7;
  text-wrap: pretty;
}

.dialog-actions {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-top: 0.35rem;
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
  background: linear-gradient(135deg, #ffe259, #ff6b6b);
  color: #1c0f2e;
}

.btn-secondary {
  border: 1px solid rgba(255, 196, 77, 0.4);
  background: rgba(255, 255, 255, 0.08);
  color: #fffaf2;
}

.btn-ghost {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: #dcd6f7;
}
</style>
