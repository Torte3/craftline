import type { EraDef } from '../types'
import { explorable, firstGatherDone, growTasksMaxed, has, inventedAll, invented, owns } from './helpers'

const ERA1_INVENTIONS = ['village', 'control', 'drying', 'smoking', 'trail']

export const era1: EraDef = {
  id: 'era1',
  name: '原始時代',
  start: { food: 20, foodMax: 50 },
  gate: { resource: 'pottery', amount: 1, message: '土器を完成させた！「農耕・定住」研究が見えてきた——原始時代クリア。' },

  resources: [
    { id: 'branch', name: '木の枝' },
    { id: 'stone', name: '石' },
    { id: 'fiber', name: '植物繊維' },
    { id: 'rope', name: '縄' },
    { id: 'wood', name: '木材' },
    { id: 'raw_meat', name: '生肉' },
    { id: 'hide', name: '毛皮' },
    { id: 'berry', name: '木の実' },
    { id: 'cooked_meat', name: '焼き肉' },
    { id: 'clay', name: '粘土' },
    { id: 'pottery', name: '土器' },
    { id: 'research', name: '研究' },
  ],

  equipment: [
    { id: 'stone_axe', name: '石斧' },
    { id: 'spear', name: '槍' },
    { id: 'campfire', name: '焚き火' },
  ],

  nodes: [
    {
      id: 'base',
      name: '拠点',
      x: 0,
      y: 0,
      distance: 0,
      travelFood: 0,
      unlock: () => true,
      modes: [
        {
          id: 'hand',
          name: '採取',
          minCrew: 1,
          workDuration: 5,
          workFoodCost: 0,
          drops: [
            { weight: 25, outputs: { berry: 1 } },
            { weight: 25, outputs: { branch: 1 } },
            { weight: 25, outputs: { stone: 1 } },
            { weight: 25, outputs: { fiber: 1 } },
          ],
        },
      ],
    },
    {
      id: 'forest',
      name: '森',
      x: 0,
      y: -80,
      distance: 4,
      travelFood: 1,
      unlock: firstGatherDone,
      modes: [
        {
          id: 'hand',
          name: '採取',
          minCrew: 1,
          workDuration: 3,
          workFoodCost: 0,
          drops: [
            { weight: 45, outputs: { branch: 1 } },
            { weight: 50, outputs: { berry: 1 } },
            { weight: 5 },
          ],
        },
        {
          id: 'axe',
          name: '伐採（石斧）',
          tools: ['stone_axe'],
          minCrew: 1,
          workDuration: 8,
          workFoodCost: 4,
          drops: [{ weight: 100, outputs: { wood: 2 } }],
        },
        {
          id: 'hunt',
          name: '狩り（槍）',
          tools: ['spear'],
          minCrew: 3,
          workDuration: 7,
          workFoodCost: 8,
          drops: [{ weight: 100, outputs: { raw_meat: 4, hide: 2 } }],
        },
      ],
    },
    {
      id: 'plains',
      name: '平原',
      x: 90,
      y: 0,
      distance: 5,
      travelFood: 1,
      unlock: firstGatherDone,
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
          ],
        },
        {
          id: 'hunt',
          name: '狩り（槍）',
          tools: ['spear'],
          minCrew: 3,
          workDuration: 7,
          workFoodCost: 8,
          drops: [{ weight: 100, outputs: { raw_meat: 4, hide: 2 } }],
        },
      ],
    },
    {
      id: 'waterside',
      name: '水辺',
      x: -70,
      y: 50,
      distance: 6,
      travelFood: 1,
      unlock: (s) => owns(s, 'campfire'),
      modes: [
        {
          id: 'hand',
          name: '採取',
          minCrew: 1,
          workDuration: 4,
          workFoodCost: 0,
          drops: [
            { weight: 45, outputs: { stone: 1 } },
            { weight: 55, outputs: { clay: 1 } },
          ],
        },
      ],
    },
  ],

  tasks: [
    { id: 'eat_berry', name: '木の実を食べる', duration: 1, foodCost: 0, inputs: { berry: 1 }, foodGain: 4, unlock: firstGatherDone },
    { id: 'eat_cooked_meat', name: '焼き肉を食べる', duration: 1, foodCost: 0, inputs: { cooked_meat: 1 }, foodGain: 12, unlock: (s) => has(s, 'cooked_meat') },

    { id: 'grow_population', name: '人を育てる（原始）', duration: 10, foodCost: 25, growth: { baseCap: 4, initial: 2 }, unlock: firstGatherDone },

    { id: 'make_rope', name: '縄を綯う', duration: 3, foodCost: 2, inputs: { fiber: 3 }, outputs: { rope: 1 }, unlock: firstGatherDone },
    { id: 'build_stone_axe', name: '石斧を作る', duration: 5, foodCost: 4, inputs: { stone: 3, branch: 2, rope: 1 }, buildEquipment: 'stone_axe', unlock: (s) => has(s, 'rope') },
    { id: 'build_spear', name: '槍を作る', duration: 5, foodCost: 4, inputs: { branch: 3, stone: 2, rope: 2 }, buildEquipment: 'spear', unlock: (s) => has(s, 'rope') },
    { id: 'build_campfire', name: '焚き火を作る', crew: 2, duration: 6, foodCost: 5, inputs: { wood: 5, stone: 3 }, buildEquipment: 'campfire', unlock: (s, content) => explorable(s, content, 'wood') },
    { id: 'cook_meat', name: '肉を焼く', tool: 'campfire', duration: 3, foodCost: 2, inputs: { raw_meat: 1 }, outputs: { cooked_meat: 1 }, unlock: (s) => owns(s, 'campfire') },

    { id: 'fire_pottery', name: '土器を焼く', tool: 'campfire', crew: 2, duration: 7, foodCost: 5, inputs: { clay: 4 }, outputs: { pottery: 1 }, unlock: (s) => owns(s, 'campfire') },

    { id: 'research', name: '研究する', duration: 18, foodCost: 2, outputs: { research: 1 }, unlock: (s) => owns(s, 'campfire') },

    { id: 'inv_village', name: '【発明】集落をつくる', invention: 'village', duration: 5, foodCost: 0, inputs: { research: 6, wood: 10, rope: 3 }, raiseGrowCap: { task: 'grow_population', amount: 4 }, unlock: (s) => owns(s, 'campfire') },
    { id: 'inv_control', name: '【発明】統制', invention: 'control', duration: 5, foodCost: 0, inputs: { research: 15, pottery: 3 }, raiseGrowCap: { task: 'grow_population', amount: 6 }, unlock: (s) => invented(s, 'village') },
    { id: 'inv_drying', name: '【発明】干し肉（乾燥保存）', invention: 'drying', duration: 5, foodCost: 0, inputs: { research: 5, pottery: 2, hide: 3 }, addFoodMax: 20, unlock: (s) => has(s, 'pottery') },
    { id: 'inv_smoking', name: '【発明】燻製', invention: 'smoking', duration: 5, foodCost: 0, inputs: { research: 14, pottery: 4, hide: 4, wood: 10 }, addFoodMax: 30, unlock: (s) => invented(s, 'drying') },
    { id: 'inv_trail', name: '【発明】けもの道の整備', invention: 'trail', duration: 5, foodCost: 0, inputs: { research: 8, wood: 8, stone: 10 }, setTravelFactor: 0.6, unlock: (s) => owns(s, 'campfire') },

    { id: 'monument_era1', name: '原始のモニュメント', monument: 'era1', duration: 20, foodCost: 20, inputs: { pottery: 5, wood: 30, stone: 30 }, unlock: (s) => inventedAll(s, ERA1_INVENTIONS) && growTasksMaxed(s, ['grow_population']) },
  ],
}
