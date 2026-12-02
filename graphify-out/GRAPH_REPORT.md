# Graph Report - lowpolycars  (2026-12-02)

## Corpus Check
- 27 files · ~15,512 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 120 file(s) not represented in the graph (top: .glb 117, (none) 2, .ico 1)
- WARNING: 120 of 151 files seen (79%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 294 nodes · 595 edges · 15 communities (9 shown, 6 thin omitted)
- Extraction: 81% EXTRACTED · 19% INFERRED · 0% AMBIGUOUS · INFERRED: 113 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `42489dc9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PlayerController
- package.json
- StorageManager
- TrafficManager
- gameinit.js
- GuiManager
- RoadManager
- .setupGameSystems
- microgaming
- .prettierrc.json
- jsconfig.json
- .updatePlaying
- App.vue
- DebrisEffect
- PickupManager

## God Nodes (most connected - your core abstractions)
1. `PlayerController` - 44 edges
2. `GameInit` - 28 edges
3. `RoadManager` - 23 edges
4. `TrafficManager` - 18 edges
5. `AudioManager` - 13 edges
6. `CameraController` - 13 edges
7. `GuiManager` - 12 edges
8. `three` - 12 edges
9. `DebrisEffect` - 11 edges
10. `StorageManager` - 11 edges

## Surprising Connections (you probably didn't know these)
- `three@^0.176.0` --declares--> `three`  [EXTRACTED]
  package.json → package.json  _Bridges community 1 → community 4_
- `vue@^3.5.13` --declares--> `vue`  [EXTRACTED]
  package.json → package.json  _Bridges community 1 → community 12_

## Import Cycles
- None detected.

## Communities (15 total, 6 thin omitted)

### Community 0 - "PlayerController"
Cohesion: 0.08
Nodes (3): TireSmokeEffect, TireTrailEffect, PlayerController

### Community 1 - "package.json"
Cohesion: 0.10
Nodes (23): dependencies, three@^0.176.0, vue@^3.5.13, devDependencies, lil-gui@^0.20.0, prettier@3.5.3, vite@^6.2.4, vite-plugin-vue-devtools@^7.7.2 (+15 more)

### Community 4 - "gameinit.js"
Cohesion: 0.19
Nodes (9): three, AUDIO_ASSETS_READY, SOUND_MANIFEST, DEBRIS_FILES, BIOMES, CARS, GAME_CONSTANTS, getCarConfig() (+1 more)

### Community 7 - ".setupGameSystems"
Cohesion: 0.14
Nodes (3): SpeedLinesEffect, PostProcessingManager, SkyEnvironment

### Community 8 - "microgaming"
Cohesion: 0.29
Nodes (6): Compile and Hot-Reload for Development, Compile and Minify for Production, Customize configuration, microgaming, Project Setup, Recommended IDE Setup

### Community 9 - ".prettierrc.json"
Cohesion: 0.40
Nodes (4): printWidth, $schema, semi, singleQuote

### Community 10 - "jsconfig.json"
Cohesion: 0.50
Nodes (3): compilerOptions, paths, exclude

### Community 11 - ".updatePlaying"
Cohesion: 0.08
Nodes (3): AudioManager, CameraController, GameInit

### Community 12 - "App.vue"
Cohesion: 0.07
Nodes (20): vue, gameContainer, gameInstance, gameState, isTouchDevice, emit, props, rpmSegments (+12 more)

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PlayerController` connect `PlayerController` to `.updatePlaying`, `gameinit.js`, `.setupGameSystems`?**
  _High betweenness centrality (0.199) - this node is a cross-community bridge._
- **Should `PlayerController` be split into smaller, more focused modules?**
  _Cohesion score 0.08080808080808081 - nodes in this community are weakly interconnected._
- **Why does `GameInit` connect `.updatePlaying` to `StorageManager`, `gameinit.js`, `GuiManager`, `.setupGameSystems`, `App.vue`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09538461538461539 - nodes in this community are weakly interconnected._
- **Why does `three` connect `gameinit.js` to `package.json`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **Should `.setupGameSystems` be split into smaller, more focused modules?**
  _Cohesion score 0.1437908496732026 - nodes in this community are weakly interconnected._
- **Should `.updatePlaying` be split into smaller, more focused modules?**
  _Cohesion score 0.07595628415300547 - nodes in this community are weakly interconnected._