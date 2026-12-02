import { CARS } from './gameConfig.js';

const STORAGE_KEY = 'lowpolycars_save_v1';

const DEFAULT_SAVE = {
  highScore: 0,
  bestDistanceKm: 0,
  totalRuns: 0,
  selectedCarId: 'sedan',
  unlockedCars: ['sedan', 'taxi'],
  muted: false,
};

export default class StorageManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE, unlockedCars: [...DEFAULT_SAVE.unlockedCars] };
      const parsed = JSON.parse(raw);
      const unlocked = new Set([
        ...DEFAULT_SAVE.unlockedCars,
        ...(Array.isArray(parsed.unlockedCars) ? parsed.unlockedCars : []),
      ]);
      const highScore = Number.isFinite(parsed.highScore) ? Math.max(0, parsed.highScore) : 0;

      for (const car of CARS) {
        if (car.unlockScore <= highScore) {
          unlocked.add(car.id);
        }
      }

      const selectedCarId = CARS.some((c) => c.id === parsed.selectedCarId)
        ? parsed.selectedCarId
        : DEFAULT_SAVE.selectedCarId;

      return {
        highScore,
        bestDistanceKm: Number.isFinite(parsed.bestDistanceKm)
          ? Math.max(0, parsed.bestDistanceKm)
          : 0,
        totalRuns: Number.isFinite(parsed.totalRuns) ? Math.max(0, parsed.totalRuns) : 0,
        selectedCarId: unlocked.has(selectedCarId) ? selectedCarId : DEFAULT_SAVE.selectedCarId,
        unlockedCars: Array.from(unlocked),
        muted: Boolean(parsed.muted),
      };
    } catch {
      return { ...DEFAULT_SAVE, unlockedCars: [...DEFAULT_SAVE.unlockedCars] };
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignorar si localStorage no está disponible (modo privado o cuota excedida)
    }
  }

  getData() {
    return {
      ...this.data,
      unlockedCars: [...this.data.unlockedCars],
    };
  }

  isCarUnlocked(carId) {
    return this.data.unlockedCars.includes(carId);
  }

  setSelectedCar(carId) {
    if (this.isCarUnlocked(carId)) {
      this.data.selectedCarId = carId;
      this.save();
    }
  }

  setMuted(muted) {
    this.data.muted = Boolean(muted);
    this.save();
  }

  recordRun({ score, distanceKm }) {
    const cleanScore = Math.max(0, Math.floor(score));
    const cleanDist = Math.max(0, Number(distanceKm) || 0);
    const isNewHighScore = cleanScore > this.data.highScore;

    if (isNewHighScore) {
      this.data.highScore = cleanScore;
    }
    if (cleanDist > this.data.bestDistanceKm) {
      this.data.bestDistanceKm = Number(cleanDist.toFixed(2));
    }
    this.data.totalRuns += 1;

    const thresholdScore = Math.max(this.data.highScore, cleanScore);
    const newlyUnlockedCars = [];

    for (const car of CARS) {
      if (car.unlockScore <= thresholdScore && !this.data.unlockedCars.includes(car.id)) {
        this.data.unlockedCars.push(car.id);
        newlyUnlockedCars.push(car);
      }
    }

    this.save();

    return {
      isNewHighScore,
      newlyUnlockedCars,
      highScore: this.data.highScore,
      bestDistanceKm: this.data.bestDistanceKm,
    };
  }
}
