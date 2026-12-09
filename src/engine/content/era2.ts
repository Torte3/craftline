import type { EraDef } from '../types'
import { explorable, growTasksMaxed, has, inventedAll, invented, owns } from './helpers'

const ERA2_INVENTIONS = ['domestication', 'granary', 'city', 'writing', 'wheel']

export const era2: EraDef = {
  id: 'era2',
  name: '古代',
  gate: { equipment: 'bronze_axe', amount: 1, message: '青銅器を量産できるようになった！次は「鉄と自然動力」の時代へ——古代クリア。' },

  resources: [
    { id: 'grain', name: '穀物' },
    { id: 'flour', name: '小麦粉' },
    { id: 'bread', name: 'パン' },
    { id: 'charcoal', name: '木炭' },
    { id: 'copper_ore', name: '銅鉱石' },
    { id: 'tin_ore', name: '錫鉱石' },
    { id: 'bronze', name: '青銅' },
    { id: 'hardwood', name: '堅木' },
    { id: 'cloth', name: '布' },
    { id: 'clothes', name: '服' },
    { id: 'beer', name: 'ビール' },
  ],

  equipment: [
    { id: 'hoe', name: '農具' },
    { id: 'draft_animal', name: '役牛' },
    { id: 'furnace', name: '溶炉' },
    { id: 'bronze_axe', name: '青銅斧' },
    { id: 'bronze_spear', name: '青銅の槍' },
    { id: 'stone_pick', name: '石のつるはし' },
    { id: 'loom', name: '織機' },
    { id: 'bread_oven', name: 'パン窯' },
  ],

  nodes: [
    {
      id: 'mine',
      name: '鉱山',
      x: -100,
      y: -40,
      distance: 7,
      travelFood: 1,
      unlock: (s) => has(s, 'charcoal'),
      modes: [
        {
          id: 'hand',
          name: '採取',
          minCrew: 1,
          workDuration: 6,
          workFoodCost: 3,
          drops: [
            { weight: 70, outputs: { stone: 1 } },
            { weight: 20, outputs: { copper_ore: 1 } },
            { weight: 10, outputs: { tin_ore: 1 } },
          ],
        },
        {
          id: 'pick',
          name: '採掘（石のつるはし）',
          tools: ['stone_pick'],
          minCrew: 1,
          workDuration: 5,
          workFoodCost: 3,
          drops: [
            { weight: 40, outputs: { copper_ore: 1 } },
            { weight: 20, outputs: { tin_ore: 1 } },
            { weight: 40, outputs: { stone: 1 } },
          ],
        },
      ],
    },
    {
      id: 'deep_forest',
      name: '森の深部',
      x: 40,
      y: -108,
      distance: 22,
      travelFood: 2,
      unlock: (s) => s.gatesCleared >= 1,
      modes: [
        {
          id: 'hand',
          name: '採取',
          minCrew: 1,
          workDuration: 3,
          workFoodCost: 0,
          drops: [
            { weight: 45, outputs: { berry: 1 } },
            { weight: 35, outputs: { branch: 1 } },
            { weight: 20, outputs: { fiber: 1 } },
          ],
        },
        {
          id: 'bronze_axe',
          name: '大木を伐る（青銅斧）',
          tools: ['bronze_axe'],
          minCrew: 1,
          workDuration: 5,
          workFoodCost: 4,
          drops: [
            { weight: 65, outputs: { wood: 8 } },
            { weight: 35, outputs: { hardwood: 1 } },
          ],
        },
        {
          id: 'bronze_hunt',
          name: '大型獣を狩る（青銅の槍）',
          tools: ['bronze_spear'],
          minCrew: 2,
          workDuration: 6,
          workFoodCost: 6,
          drops: [{ weight: 100, outputs: { raw_meat: 10, hide: 5 } }],
        },
      ],
    },
  ],

  nodeModes: [
    {
      nodeId: 'forest',
      modes: [
        {
          id: 'bronze_axe',
          name: '伐採（青銅斧）',
          tools: ['bronze_axe'],
          minCrew: 1,
          workDuration: 4,
          workFoodCost: 3,
          drops: [{ weight: 100, outputs: { wood: 5 } }],
        },
        {
          id: 'bronze_hunt',
          name: '狩り（青銅の槍）',
          tools: ['bronze_spear'],
          minCrew: 2,
          workDuration: 6,
          workFoodCost: 6,
          drops: [{ weight: 100, outputs: { raw_meat: 8, hide: 4 } }],
        },
      ],
    },
    {
      nodeId: 'plains',
      modes: [
        {
          id: 'hand',
          name: '採取',
          minCrew: 1,
          workDuration: 3,
          workFoodCost: 0,
          drops: [
            { weight: 55, outputs: { fiber: 1 } },
            { weight: 35, outputs: { stone: 1 } },
            { weight: 10 },
            { weight: 8, outputs: { grain: 1 }, requires: (s) => s.gatesCleared >= 1 },
          ],
        },
        {
          id: 'farm',
          name: '農作業（農具）',
          tools: ['hoe'],
          minCrew: 1,
          workDuration: 90,
          workFoodCost: 8,
          inputs: { grain: 2 },
          drops: [{ weight: 100, outputs: { grain: 20 } }],
        },
        {
          id: 'plow',
          name: '大農耕（役畜）',
          tools: ['draft_animal', 'hoe'],
          minCrew: 1,
          workDuration: 90,
          workFoodCost: 10,
          inputs: { grain: 8 },
          drops: [{ weight: 100, outputs: { grain: 90 } }],
        },
      ],
    },
  ],

  tasks: [
    { id: 'build_hoe', name: '農具を作る', duration: 6, foodCost: 4, inputs: { wood: 3, branch: 2, stone: 2, rope: 1 }, buildEquipment: 'hoe', unlock: (s, content) => explorable(s, content, 'grain') },
    { id: 'build_bread_oven', name: 'パン窯を作る', duration: 8, foodCost: 4, inputs: { clay: 6, stone: 4 }, buildEquipment: 'bread_oven', unlock: (s, content) => explorable(s, content, 'grain') },
    { id: 'grind_flour', name: '粉を挽く', duration: 4, foodCost: 1, inputs: { grain: 3 }, outputs: { flour: 3 }, unlock: (s, content) => explorable(s, content, 'grain') },
    { id: 'bake_bread', name: 'パンを焼く', tool: 'bread_oven', duration: 4, foodCost: 2, inputs: { flour: 2 }, outputs: { bread: 3 }, unlock: (s) => owns(s, 'bread_oven') },
    { id: 'eat_bread', name: 'パンを食べる', duration: 1, foodCost: 0, inputs: { bread: 1 }, foodGain: 20, unlock: (s) => has(s, 'bread') },
    { id: 'brew_beer', name: 'ビールを醸造する', duration: 10, foodCost: 2, inputs: { grain: 15 }, outputs: { beer: 5 }, unlock: (s, content) => explorable(s, content, 'grain') },

    { id: 'build_loom', name: '織機を作る', duration: 10, foodCost: 5, inputs: { wood: 6, stone: 4, rope: 3 }, buildEquipment: 'loom', unlock: (s) => s.gatesCleared >= 1 },
    { id: 'weave_cloth', name: '布を織る', tool: 'loom', duration: 6, foodCost: 3, inputs: { fiber: 8 }, outputs: { cloth: 1 }, unlock: (s) => owns(s, 'loom') },
    { id: 'make_clothes', name: '服を作る', duration: 8, foodCost: 4, inputs: { hide: 6, cloth: 5, bronze: 1 }, outputs: { clothes: 1 }, unlock: (s, content) => explorable(s, content, 'hide') && has(s, 'bronze') },
    { id: 'grow_population_ancient', name: '人を育てる（古代）', duration: 12, foodCost: 30, inputs: { clothes: 1, beer: 3 }, growth: { baseCap: 0, initial: 0 }, unlock: (s) => invented(s, 'city') },

    { id: 'tame_animal', name: '牛を飼い慣らす', crew: 2, duration: 25, foodCost: 40, inputs: { grain: 6, rope: 3 }, buildEquipment: 'draft_animal', unlock: (s) => invented(s, 'domestication') },
    { id: 'butcher_animal', name: '役牛を捌く', duration: 8, foodCost: 0, consumeEquipment: 'draft_animal', outputs: { raw_meat: 4, hide: 2 }, unlock: (s) => owns(s, 'draft_animal') },

    { id: 'burn_charcoal', name: '炭焼き', tool: 'campfire', duration: 6, foodCost: 3, inputs: { wood: 3 }, outputs: { charcoal: 2 }, unlock: (s, content) => owns(s, 'campfire') && explorable(s, content, 'clay') },
    { id: 'build_stone_pick', name: '石のつるはしを作る', duration: 5, foodCost: 4, inputs: { stone: 4, branch: 2, rope: 1 }, buildEquipment: 'stone_pick', unlock: (s) => has(s, 'charcoal') },
    { id: 'build_furnace', name: '溶炉を作る', crew: 3, duration: 15, foodCost: 12, inputs: { clay: 8, stone: 8 }, buildEquipment: 'furnace', unlock: (s, content) => explorable(s, content, 'copper_ore') },
    { id: 'smelt_bronze', name: '青銅を製錬', tool: 'furnace', crew: 2, duration: 20, foodCost: 10, inputs: { copper_ore: 3, tin_ore: 1, charcoal: 2 }, outputs: { bronze: 1 }, unlock: (s) => owns(s, 'furnace') },

    { id: 'build_bronze_axe', name: '青銅斧を作る', duration: 8, foodCost: 5, inputs: { bronze: 2, branch: 1 }, buildEquipment: 'bronze_axe', unlock: (s) => has(s, 'bronze') },
    { id: 'build_bronze_spear', name: '青銅の槍を作る', duration: 8, foodCost: 5, inputs: { bronze: 2, branch: 2 }, buildEquipment: 'bronze_spear', unlock: (s) => has(s, 'bronze') },

    { id: 'inv_domestication', name: '【発明】家畜化', invention: 'domestication', duration: 15, foodCost: 0, inputs: { research: 30, grain: 30, rope: 5 }, unlock: (s, content) => explorable(s, content, 'grain') },
    { id: 'inv_granary', name: '【発明】穀物庫', invention: 'granary', duration: 10, foodCost: 0, inputs: { research: 25, grain: 200, wood: 20 }, addFoodMax: 150, unlock: (s, content) => explorable(s, content, 'grain') },
    { id: 'inv_city', name: '【発明】都市', invention: 'city', duration: 15, foodCost: 0, inputs: { research: 40, stone: 30, wood: 30, bronze: 5 }, raiseGrowCap: { task: 'grow_population_ancient', amount: 10 }, unlock: (s) => has(s, 'bronze') },
    { id: 'inv_writing', name: '【発明】文字', invention: 'writing', crew: 3, duration: 30, foodCost: 50, inputs: { research: 80, clay: 20 }, raiseGrowCap: { task: 'grow_population_ancient', amount: 15 }, unlock: (s) => invented(s, 'city') },
    { id: 'inv_wheel', name: '【発明】車輪', invention: 'wheel', duration: 20, foodCost: 30, inputs: { research: 120, wood: 20, bronze: 8, hardwood: 5 }, setTravelFactor: 0.35, unlock: (s) => invented(s, 'writing') },

    { id: 'monument_era2', name: '古代のモニュメント', monument: 'era2', duration: 30, foodCost: 40, inputs: { bronze: 20, grain: 150, hardwood: 10 }, unlock: (s) => inventedAll(s, ERA2_INVENTIONS) && growTasksMaxed(s, ['grow_population', 'grow_population_ancient']) },
  ],
}
