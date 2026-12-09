import type { EraDef } from '../types'
import { explorable, growTasksMaxed, has, inventedAll, invented, owns } from './helpers'

const ERA3_INVENTIONS = ['three_field', 'manor', 'guild', 'university', 'mechanical_clock']

export const era3: EraDef = {
  id: 'era3',
  name: '中世',
  gate: { equipment: 'water_wheel', amount: 1, message: '水車が回り始めた！人手を介さない動力を初めて手にした——中世クリア。ここから冶金・織物・印刷が機械化されていく。' },

  resources: [
    { id: 'coal', name: '石炭' },
    { id: 'iron_ore', name: '鉄鉱石' },
    { id: 'iron', name: '鉄' },
    { id: 'cast_iron', name: '鋳鉄' },
    { id: 'steel', name: '鋼' },
    { id: 'wool', name: '羊毛' },
    { id: 'thread', name: '毛糸' },
    { id: 'wool_cloth', name: '毛織物' },
    { id: 'fine_clothes', name: '毛織の服' },
    { id: 'paper', name: '紙' },
    { id: 'book', name: '書物' },
  ],

  equipment: [
    { id: 'water_wheel', name: '水車' },
    { id: 'iron_axe', name: '鉄斧' },
    { id: 'steel_axe', name: '鋼の斧' },
    { id: 'iron_pick', name: '鉄のつるはし' },
    { id: 'steel_pick', name: '鋼のつるはし' },
    { id: 'heavy_plow', name: '重量犂' },
    { id: 'blast_furnace', name: '高炉' },
    { id: 'trip_hammer', name: '鍛造ハンマー' },
    { id: 'sheep', name: '羊' },
    { id: 'spinning_wheel', name: '糸車' },
    { id: 'treadle_loom', name: '足踏み織機' },
    { id: 'printing_press', name: '印刷機' },
  ],

  nodeModes: [
    {
      nodeId: 'mine',
      modes: [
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
            { weight: 25, outputs: { coal: 1 }, requires: (s) => s.gatesCleared >= 2 },
            { weight: 15, outputs: { iron_ore: 1 }, requires: (s) => s.gatesCleared >= 2 },
          ],
        },
        {
          id: 'iron_pick',
          name: '採掘（鉄のつるはし）',
          tools: ['iron_pick'],
          minCrew: 1,
          workDuration: 5,
          workFoodCost: 3,
          drops: [
            { weight: 40, outputs: { iron_ore: 1 } },
            { weight: 35, outputs: { coal: 1 } },
            { weight: 15, outputs: { stone: 1 } },
            { weight: 10, outputs: { copper_ore: 1 } },
          ],
        },
        {
          id: 'steel_pick',
          name: '採掘（鋼のつるはし）',
          tools: ['steel_pick'],
          minCrew: 1,
          workDuration: 5,
          workFoodCost: 3,
          drops: [
            { weight: 35, outputs: { iron_ore: 2 } },
            { weight: 30, outputs: { coal: 2 } },
            { weight: 20, outputs: { stone: 2 } },
            { weight: 15, outputs: { copper_ore: 1 } },
          ],
        },
      ],
    },
    {
      nodeId: 'forest',
      modes: [
        {
          id: 'iron_axe',
          name: '伐採（鉄斧）',
          tools: ['iron_axe'],
          minCrew: 1,
          workDuration: 4,
          workFoodCost: 3,
          drops: [{ weight: 100, outputs: { wood: 8 } }],
        },
        {
          id: 'steel_axe',
          name: '伐採（鋼斧）',
          tools: ['steel_axe'],
          minCrew: 1,
          workDuration: 4,
          workFoodCost: 3,
          drops: [{ weight: 100, outputs: { wood: 12 } }],
        },
      ],
    },
    {
      nodeId: 'plains',
      modes: [
        {
          id: 'heavy_plow',
          name: '重量農耕（重量犂）',
          tools: ['draft_animal', 'heavy_plow'],
          minCrew: 1,
          workDuration: 75,
          workFoodCost: 12,
          inputs: { grain: 10 },
          drops: [{ weight: 100, outputs: { grain: 150 } }],
        },
      ],
    },
  ],

  tasks: [
    { id: 'smelt_iron', name: '鉄を製錬', tool: 'furnace', crew: 2, duration: 18, foodCost: 8, inputs: { iron_ore: 2, coal: 2 }, outputs: { iron: 1 }, unlock: (s, content) => owns(s, 'furnace') && explorable(s, content, 'iron_ore') },
    { id: 'build_iron_axe', name: '鉄斧を作る', duration: 8, foodCost: 5, inputs: { iron: 3, branch: 2 }, buildEquipment: 'iron_axe', unlock: (s) => has(s, 'iron') },
    { id: 'build_iron_pick', name: '鉄のつるはしを作る', duration: 8, foodCost: 5, inputs: { iron: 3, branch: 2 }, buildEquipment: 'iron_pick', unlock: (s) => has(s, 'iron') },
    { id: 'build_water_wheel', name: '水車を作る', crew: 2, duration: 15, foodCost: 8, inputs: { iron: 5, wood: 15, stone: 10 }, buildEquipment: 'water_wheel', unlock: (s) => has(s, 'iron') },

    { id: 'water_smelt_iron', name: '水車で製鉄', tool: 'water_wheel', crew: 0, duration: 12, foodCost: 0, inputs: { iron_ore: 2, coal: 2 }, outputs: { iron: 1 }, unlock: (s) => owns(s, 'water_wheel') },
    { id: 'water_mill_flour', name: '水車で製粉', tool: 'water_wheel', crew: 0, duration: 8, foodCost: 0, inputs: { grain: 3 }, outputs: { flour: 3 }, unlock: (s) => owns(s, 'water_wheel') },

    { id: 'build_blast_furnace', name: '高炉を作る', crew: 3, duration: 25, foodCost: 15, inputs: { iron: 15, stone: 30, wood: 15 }, buildEquipment: 'blast_furnace', unlock: (s) => has(s, 'iron') && owns(s, 'water_wheel') },
    { id: 'smelt_cast_iron', name: '高炉で精錬', tool: 'blast_furnace', crew: 0, duration: 16, foodCost: 0, inputs: { iron_ore: 4, coal: 4 }, outputs: { cast_iron: 3 }, unlock: (s) => owns(s, 'blast_furnace') },

    { id: 'build_trip_hammer', name: '鍛造ハンマーを作る', crew: 2, duration: 20, foodCost: 12, inputs: { cast_iron: 5, wood: 20, stone: 12 }, buildEquipment: 'trip_hammer', unlock: (s) => has(s, 'cast_iron') && owns(s, 'water_wheel') },
    { id: 'refine_steel', name: '鋼を鍛える', tool: 'trip_hammer', crew: 0, duration: 18, foodCost: 0, inputs: { cast_iron: 3, coal: 2 }, outputs: { steel: 1 }, unlock: (s) => owns(s, 'trip_hammer') },

    { id: 'build_steel_axe', name: '鋼の斧を作る', duration: 8, foodCost: 5, inputs: { steel: 3, wood: 2 }, buildEquipment: 'steel_axe', unlock: (s) => has(s, 'steel') },
    { id: 'build_steel_pick', name: '鋼のつるはしを作る', duration: 8, foodCost: 5, inputs: { steel: 3, wood: 2 }, buildEquipment: 'steel_pick', unlock: (s) => has(s, 'steel') },
    { id: 'build_heavy_plow', name: '重量犂を作る', duration: 8, foodCost: 5, inputs: { steel: 4, wood: 3 }, buildEquipment: 'heavy_plow', unlock: (s) => has(s, 'steel') },

    { id: 'raise_sheep', name: '羊を飼う', crew: 1, duration: 20, foodCost: 20, inputs: { grain: 5, rope: 2 }, buildEquipment: 'sheep', unlock: (s, content) => s.gatesCleared >= 2 && explorable(s, content, 'grain') },
    { id: 'shear_wool', name: '羊毛を刈る', tool: 'sheep', duration: 15, foodCost: 4, inputs: { grain: 2 }, outputs: { wool: 4 }, unlock: (s) => owns(s, 'sheep') },
    { id: 'build_spinning_wheel', name: '糸車を作る', duration: 8, foodCost: 4, inputs: { wood: 8, iron: 2, rope: 2 }, buildEquipment: 'spinning_wheel', unlock: (s) => s.gatesCleared >= 2 && has(s, 'wool') },
    { id: 'spin_thread', name: '毛糸を紡ぐ', tool: 'spinning_wheel', duration: 5, foodCost: 2, inputs: { wool: 3 }, outputs: { thread: 2 }, unlock: (s) => owns(s, 'spinning_wheel') },
    { id: 'build_treadle_loom', name: '足踏み織機を作る', duration: 10, foodCost: 5, inputs: { wood: 10, iron: 3, rope: 3 }, buildEquipment: 'treadle_loom', unlock: (s) => s.gatesCleared >= 2 && has(s, 'thread') },
    { id: 'weave_wool', name: '毛織物を織る', tool: 'treadle_loom', duration: 7, foodCost: 3, inputs: { thread: 4 }, outputs: { wool_cloth: 1 }, unlock: (s) => owns(s, 'treadle_loom') },
    { id: 'full_cloth', name: '縮絨で仕上げる', tool: 'water_wheel', crew: 0, duration: 10, foodCost: 0, inputs: { wool_cloth: 2 }, outputs: { fine_clothes: 1 }, unlock: (s) => owns(s, 'water_wheel') && has(s, 'wool_cloth') },

    { id: 'make_paper', name: '紙を漉く', duration: 5, foodCost: 2, inputs: { cloth: 2 }, outputs: { paper: 3 }, unlock: (s) => s.gatesCleared >= 2 && has(s, 'cloth') },
    { id: 'build_printing_press', name: '印刷機を作る', crew: 2, duration: 15, foodCost: 8, inputs: { iron: 8, wood: 12 }, buildEquipment: 'printing_press', unlock: (s) => has(s, 'paper') },
    { id: 'print_book', name: '本を刷る', tool: 'printing_press', duration: 8, foodCost: 3, inputs: { paper: 5 }, outputs: { book: 2 }, unlock: (s) => owns(s, 'printing_press') },
    { id: 'study_books', name: '書物で学ぶ', duration: 12, foodCost: 3, inputs: { book: 1 }, outputs: { research: 10 }, unlock: (s) => has(s, 'book') },

    { id: 'grow_population_medieval', name: '人を育てる（中世）', duration: 14, foodCost: 35, inputs: { fine_clothes: 1, book: 1 }, growth: { baseCap: 0, initial: 0 }, unlock: (s) => invented(s, 'manor') },

    { id: 'inv_three_field', name: '【発明】三圃式農業', invention: 'three_field', duration: 20, foodCost: 0, inputs: { research: 80, iron: 15 }, addFoodMax: 300, unlock: (s) => has(s, 'iron') },
    { id: 'inv_manor', name: '【発明】荘園制', invention: 'manor', duration: 20, foodCost: 0, inputs: { research: 100, iron: 20, stone: 40 }, raiseGrowCap: { task: 'grow_population_medieval', amount: 12 }, unlock: (s) => has(s, 'iron') },
    { id: 'inv_guild', name: '【発明】同業組合（ギルド）', invention: 'guild', duration: 25, foodCost: 0, inputs: { research: 180, iron: 30 }, raiseGrowCap: { task: 'grow_population_medieval', amount: 18 }, unlock: (s) => invented(s, 'manor') },
    { id: 'inv_university', name: '【発明】大学', invention: 'university', duration: 30, foodCost: 0, inputs: { research: 300, book: 20, steel: 10 }, raiseGrowCap: { task: 'grow_population_medieval', amount: 20 }, unlock: (s) => has(s, 'book') },
    { id: 'inv_mechanical_clock', name: '【発明】機械式時計', invention: 'mechanical_clock', duration: 25, foodCost: 30, inputs: { research: 220, steel: 15, iron: 20 }, setTravelFactor: 0.2, unlock: (s) => has(s, 'steel') },

    { id: 'monument_era3', name: '大聖堂（中世のモニュメント）', monument: 'era3', duration: 40, foodCost: 60, inputs: { stone: 60, steel: 30, wood: 60, book: 20, fine_clothes: 10 }, unlock: (s) => inventedAll(s, ERA3_INVENTIONS) && growTasksMaxed(s, ['grow_population', 'grow_population_ancient', 'grow_population_medieval']) },
  ],
}
