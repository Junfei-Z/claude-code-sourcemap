#!/usr/bin/env node
/**
 * Buddy Preview — 提前看看你的 Claude Code 宠物长什么样
 * 用法: node buddy-preview.mjs <你的userId或任意字符串>
 */

// ── 类型常量 ──
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']
const RARITY_WEIGHTS = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 }
const RARITY_STARS = { common: '★', uncommon: '★★', rare: '★★★', epic: '★★★★', legendary: '★★★★★' }
const RARITY_FLOOR = { common: 5, uncommon: 15, rare: 25, epic: 35, legendary: 50 }

const SPECIES = [
  'duck','goose','blob','cat','dragon','octopus','owl','penguin',
  'turtle','snail','ghost','axolotl','capybara','cactus','robot',
  'rabbit','mushroom','chonk'
]
const SPECIES_EMOJI = {
  duck:'🦆', goose:'🪿', blob:'🫧', cat:'🐱', dragon:'🐉', octopus:'🐙',
  owl:'🦉', penguin:'🐧', turtle:'🐢', snail:'🐌', ghost:'👻', axolotl:'🦎',
  capybara:'🦫', cactus:'🌵', robot:'🤖', rabbit:'🐰', mushroom:'🍄', chonk:'🐾'
}
const EYES = ['·', '✦', '×', '◉', '@', '°']
const HATS = ['none','crown','tophat','propeller','halo','wizard','beanie','tinyduck']
const STAT_NAMES = ['DEBUGGING', 'PATIENCE', 'CHAOS', 'WISDOM', 'SNARK']

// ── PRNG（与源码完全一致）──
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashString(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)] }

function rollRarity(rng) {
  const total = Object.values(RARITY_WEIGHTS).reduce((a, b) => a + b, 0)
  let roll = rng() * total
  for (const r of RARITIES) { roll -= RARITY_WEIGHTS[r]; if (roll < 0) return r }
  return 'common'
}

function rollStats(rng, rarity) {
  const floor = RARITY_FLOOR[rarity]
  const peak = pick(rng, STAT_NAMES)
  let dump = pick(rng, STAT_NAMES)
  while (dump === peak) dump = pick(rng, STAT_NAMES)
  const stats = {}
  for (const name of STAT_NAMES) {
    if (name === peak) stats[name] = Math.min(100, floor + 50 + Math.floor(rng() * 30))
    else if (name === dump) stats[name] = Math.max(1, floor - 10 + Math.floor(rng() * 15))
    else stats[name] = floor + Math.floor(rng() * 40)
  }
  return stats
}

// ── Sprite 数据 ──
const BODIES = {
  duck: [
    ['            ','    __      ','  <({E} )___  ','   (  ._>   ','    `--´    '],
  ],
  goose: [
    ['            ','     ({E}>    ','     ||     ','   _(__)_   ','    ^^^^    '],
  ],
  blob: [
    ['            ','   .----.   ','  ( {E}  {E} )  ','  (      )  ','   `----´   '],
  ],
  cat: [
    ['            ','   /\\_/\\    ','  ( {E}   {E})  ','  (  ω  )   ','  (")_(")   '],
  ],
  dragon: [
    ['            ','  /^\\  /^\\  ',' <  {E}  {E}  > ',' (   ~~   ) ','  `-vvvv-´  '],
  ],
  octopus: [
    ['            ','   .----.   ','  ( {E}  {E} )  ','  (______)  ','  /\\/\\/\\/\\  '],
  ],
  owl: [
    ['            ','   /\\  /\\   ','  (({E})({E}))  ','  (  ><  )  ','   `----´   '],
  ],
  penguin: [
    ['            ','  .---.     ','  ({E}>{E})     ',' /(   )\\    ','  `---´     '],
  ],
  turtle: [
    ['            ','   _,--._   ','  ( {E}  {E} )  ',' /[______]\\ ','  ``    ``  '],
  ],
  snail: [
    ['            ',' {E}    .--.  ','  \\  ( @ )  ','   \\_`--´   ','  ~~~~~~~   '],
  ],
  ghost: [
    ['            ','   .----.   ','  / {E}  {E} \\  ','  |      |  ','  ~`~``~`~  '],
  ],
  axolotl: [
    ['            ','}~(______)~{','}~({E} .. {E})~{','  ( .--. )  ','  (_/  \\_)  '],
  ],
  capybara: [
    ['            ','  n______n  ',' ( {E}    {E} ) ',' (   oo   ) ','  `------´  '],
  ],
  cactus: [
    ['            ',' n  ____  n ',' | |{E}  {E}| | ',' |_|    |_| ','   |    |   '],
  ],
  robot: [
    ['            ','   .[||].   ','  [ {E}  {E} ]  ','  [ ==== ]  ','  `------´  '],
  ],
  rabbit: [
    ['            ','   (\\__/)   ','  ( {E}  {E} )  ',' =(  ..  )= ','  (")__(")  '],
  ],
  mushroom: [
    ['            ',' .-o-OO-o-. ','(__________)','   |{E}  {E}|   ','   |____|   '],
  ],
  chonk: [
    ['            ','  /\\    /\\  ',' ( {E}    {E} ) ',' (   ..   ) ','  `------´  '],
  ],
}

const HAT_LINES = {
  none: '',
  crown:     '   \\^^^/    ',
  tophat:    '   [___]    ',
  propeller: '    -+-     ',
  halo:      '   (   )    ',
  wizard:    '    /^\\     ',
  beanie:    '   (___)    ',
  tinyduck:  '    ,>      ',
}

function renderSprite(bones) {
  const body = BODIES[bones.species][0].map(l => l.replaceAll('{E}', bones.eye))
  const lines = [...body]
  if (bones.hat !== 'none' && !lines[0].trim()) {
    lines[0] = HAT_LINES[bones.hat]
  }
  if (!lines[0].trim()) lines.shift()
  return lines
}

function renderFace(bones) {
  const e = bones.eye
  const faces = {
    duck: `(${e}>`, goose: `(${e}>`, blob: `(${e}${e})`, cat: `=${e}ω${e}=`,
    dragon: `<${e}~${e}>`, octopus: `~(${e}${e})~`, owl: `(${e})(${e})`,
    penguin: `(${e}>)`, turtle: `[${e}_${e}]`, snail: `${e}(@)`,
    ghost: `/${e}${e}\\`, axolotl: `}${e}.${e}{`, capybara: `(${e}oo${e})`,
    cactus: `|${e}  ${e}|`, robot: `[${e}${e}]`, rabbit: `(${e}..${e})`,
    mushroom: `|${e}  ${e}|`, chonk: `(${e}.${e})`,
  }
  return faces[bones.species]
}

// ── 主逻辑 ──
const SALT = 'friend-2026-401'
const userId = process.argv[2] || 'anonymous-user'

const rng = mulberry32(hashString(userId + SALT))
const rarity = rollRarity(rng)
const bones = {
  rarity,
  species: pick(rng, SPECIES),
  eye: pick(rng, EYES),
  hat: rarity === 'common' ? 'none' : pick(rng, HATS),
  shiny: rng() < 0.01,
  stats: rollStats(rng, rarity),
}

// ── 输出 ──
console.log()
console.log('╔══════════════════════════════════════╗')
console.log('║     🥚 BUDDY PREVIEW 宠物预览 🥚     ║')
console.log('╚══════════════════════════════════════╝')
console.log()
console.log(`  User ID:  ${userId}`)
console.log()

const sprite = renderSprite(bones)
sprite.forEach(l => console.log('  ' + l))
console.log()

console.log(`  ${SPECIES_EMOJI[bones.species]} 物种:   ${bones.species}`)
console.log(`  ${RARITY_STARS[bones.rarity]} 稀有度: ${bones.rarity}`)
console.log(`  👁  眼睛:   ${bones.eye}`)
console.log(`  🎩 帽子:   ${bones.hat}`)
console.log(`  ✨ 闪光:   ${bones.shiny ? '是!!!' : '否'}`)
console.log(`  😀 表情:   ${renderFace(bones)}`)
console.log()
console.log('  ── 属性 ──')
for (const [name, val] of Object.entries(bones.stats)) {
  const bar = '█'.repeat(Math.floor(val / 5)) + '░'.repeat(20 - Math.floor(val / 5))
  console.log(`  ${name.padEnd(10)} ${bar} ${val}`)
}
console.log()

// 额外：模拟抽 1000 次看稀有度分布
if (process.argv.includes('--simulate')) {
  console.log('  ── 模拟 10000 次抽卡 ──')
  const counts = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 }
  for (let i = 0; i < 10000; i++) {
    const r2 = mulberry32(hashString(`sim-${i}-${Date.now()}`))
    counts[rollRarity(r2)]++
  }
  for (const [r, c] of Object.entries(counts)) {
    console.log(`  ${r.padEnd(10)} ${(c/100).toFixed(1)}%`)
  }
  console.log()
}
