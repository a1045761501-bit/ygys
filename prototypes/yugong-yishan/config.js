// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
// Units: m = metres in the world, s = seconds of play, 担 = one load of soil, 功 = merit to spend.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  mouseSens: { value: 0.0022, min: 0.0005, max: 0.006, step: 0.0001 }, // rad per mouse pixel

  // ---- Time: 寒暑易节，始一反焉 ----
  yearSeconds: { value: 40, min: 10, max: 120, step: 1 },     // s of play per in-game year
  generationYears: { value: 10, min: 2, max: 30, step: 1 },   // years as head of the family before 传位

  // ---- The player (愚公 and his heirs) ----
  walkSpeed: { value: 4.5, min: 2, max: 10, step: 0.1 },      // m/s
  runSpeed: { value: 7.5, min: 3, max: 16, step: 0.1 },       // m/s, Shift
  turnSpeed: { value: 2.2, min: 0.5, max: 5, step: 0.1 },     // rad/s, arrow keys
  swingTime: { value: 0.42, min: 0.15, max: 1, step: 0.01 },  // s per dig swing
  digPerSwing: { value: 0.25, min: 0.05, max: 2, step: 0.05 },// 担 per swing on topsoil, before tools
  reach: { value: 3.6, min: 2, max: 6, step: 0.1 },           // m, how far the hoe reaches
  dumpRange: { value: 6, min: 2, max: 12, step: 0.5 },        // m from the pier end or the canal dock

  // ---- The three sons (robots standing in for co-op players) ----
  sonSpeed: { value: 3.8, min: 1, max: 10, step: 0.1 },       // m/s on the footpath
  sonDig: { value: 0.4, min: 0.1, max: 3, step: 0.05 },       // 担/s when loading their own basket
  kenRate: { value: 0.25, min: 0.05, max: 3, step: 0.05 },    // 担/s one son on 垦壤 adds to the pile
  kouBonus: { value: 0.25, min: 0, max: 1, step: 0.05 },      // +dig speed for everyone, per son on 叩石

  // ---- Helpers ----
  firstKidAt: { value: 50, min: 10, max: 180, step: 5 },      // s: 京城氏遗男 jumps in to help
  kidCap: { value: 1, min: 0.2, max: 5, step: 0.1 },          // 担 per trip
  kidSpeed: { value: 5.2, min: 1, max: 12, step: 0.1 },       // m/s
  kidDig: { value: 0.5, min: 0.1, max: 5, step: 0.05 },       // 担/s
  kidCost: { value: 4, min: 1, max: 50, step: 1 },            // 功, first one bought
  botCap: { value: 15, min: 2, max: 60, step: 1 },
  botSpeed: { value: 4.2, min: 1, max: 12, step: 0.1 },
  botDig: { value: 6, min: 0.5, max: 30, step: 0.5 },
  botCost: { value: 90, min: 10, max: 1000, step: 5 },
  botUnlock: { value: 150, min: 0, max: 5000, step: 10 },     // 担 moved before 偃师 offers one
  turtleCap: { value: 1200, min: 100, max: 10000, step: 50 },
  turtleCrawl: { value: 2.2, min: 0.5, max: 8, step: 0.1 },   // m/s on land
  turtleSwim: { value: 9, min: 2, max: 30, step: 0.5 },       // m/s in the canal and the sea
  turtleDig: { value: 100, min: 10, max: 1000, step: 10 },
  turtleCost: { value: 3000, min: 200, max: 50000, step: 100 },
  turtleUnlock: { value: 3000, min: 0, max: 100000, step: 100 },
  giantCap: { value: 25000, min: 1000, max: 500000, step: 1000 },
  giantSpeed: { value: 28, min: 5, max: 80, step: 1 },        // m/s, a stride is about 14 m
  giantDig: { value: 6000, min: 500, max: 100000, step: 500 },
  giantCost: { value: 250000, min: 10000, max: 5000000, step: 10000 },
  giantUnlock: { value: 50000, min: 0, max: 1000000, step: 1000 },
  costGrowth: { value: 1.15, min: 1.02, max: 1.5, step: 0.01 }, // each helper of a kind costs this much more

  // ---- Tools (kept when the family passes on) ----
  biandanCost: { value: 3, min: 1, max: 50, step: 1 },     biandanCap: { value: 2.5, min: 1, max: 10, step: 0.5 },
  chaCost: { value: 20, min: 5, max: 200, step: 5 },       chaDig: { value: 2, min: 1, max: 5, step: 0.25 },
  cartCost: { value: 45, min: 10, max: 500, step: 5 },     cartCap: { value: 6, min: 2, max: 20, step: 0.5 },
  zaoCost: { value: 260, min: 50, max: 3000, step: 10 },   zaoDig: { value: 2, min: 1, max: 5, step: 0.25 },
  bigCartCost: { value: 1500, min: 200, max: 20000, step: 100 }, bigCartCap: { value: 16, min: 5, max: 60, step: 1 },

  // ---- Roads: speed for everyone on foot, and how many can walk it before it jams ----
  road0Room: { value: 8, min: 2, max: 40, step: 1 },        // walkers the footpath holds
  road1Cost: { value: 12, min: 2, max: 200, step: 1 },     road1Speed: { value: 1.5, min: 1, max: 4, step: 0.1 },  road1Room: { value: 16, min: 4, max: 80, step: 1 },
  road2Cost: { value: 250, min: 50, max: 5000, step: 10 }, road2Speed: { value: 2.2, min: 1, max: 6, step: 0.1 },  road2Room: { value: 40, min: 10, max: 200, step: 5 },
  road3Cost: { value: 5000, min: 500, max: 100000, step: 100 }, road3Speed: { value: 3.2, min: 1, max: 8, step: 0.1 }, road3Room: { value: 100, min: 20, max: 500, step: 10 },
  road4Cost: { value: 120000, min: 10000, max: 2000000, step: 5000 }, road4Speed: { value: 4.5, min: 1, max: 12, step: 0.1 }, road4Room: { value: 300, min: 50, max: 2000, step: 10 },

  // ---- Canal: boats take the load from the dock, so the walk is cut by this share ----
  canal1Cost: { value: 60, min: 10, max: 1000, step: 5 },        canal1Cut: { value: 0.35, min: 0.1, max: 0.9, step: 0.05 },
  canal2Cost: { value: 1200, min: 100, max: 20000, step: 50 },   canal2Cut: { value: 0.6, min: 0.1, max: 0.95, step: 0.05 },
  canal3Cost: { value: 25000, min: 1000, max: 500000, step: 1000 }, canal3Cut: { value: 0.8, min: 0.1, max: 0.95, step: 0.05 },
  canal4Cost: { value: 500000, min: 20000, max: 9000000, step: 10000 }, canal4Cut: { value: 0.92, min: 0.1, max: 0.98, step: 0.01 },

  // ---- Layers of the mountain: 表土, then 碎石, then 青石 ----
  gravelAt: { value: 400, min: 10, max: 20000, step: 10 },       // 担 moved when 碎石 shows
  stoneAt: { value: 2000, min: 50, max: 100000, step: 50 },      // 担 moved when 青石 shows
  gravelHard: { value: 0.75, min: 0.1, max: 1, step: 0.05 },     // dig speed on 碎石 with 铁锸
  gravelNoTool: { value: 0.2, min: 0.02, max: 1, step: 0.02 },   // ... without it
  stoneHard: { value: 0.55, min: 0.1, max: 1, step: 0.05 },      // dig speed on 青石 with 锤凿
  stoneNoTool: { value: 0.1, min: 0.02, max: 1, step: 0.02 },    // ... without it

  // ---- The goal: the mountain god's fear, and passing on ----
  fearMoveMax: { value: 65, min: 10, max: 100, step: 1 },        // % of fear moving soil alone can reach
  fearPerGen: { value: 35, min: 5, max: 100, step: 1 },          // % of fear each 传位 adds
  fearFullAt: { value: 1000000, min: 1000, max: 100000000, step: 1000 }, // 担 moved for the full moving share
  shrinkMax: { value: 0.5, min: 0.1, max: 0.9, step: 0.05 },     // share of height gone when fearFullAt is moved
  heirGain: { value: 1.2, min: 0.2, max: 5, step: 0.1 },         // 祖传 multiplier gain per log10 of a generation's soil
  gongPerDan: { value: 1, min: 0.1, max: 10, step: 0.1 },        // 功 earned per 担 dumped

  // ---- Away from the game ----
  offlineCapSeconds: { value: 1800, min: 0, max: 86400, step: 60 }, // the most time away that counts
  offlineRate: { value: 0.5, min: 0, max: 1, step: 0.05 },          // share of the family's pace while away
};
