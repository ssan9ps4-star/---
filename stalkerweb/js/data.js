// =========================================================
// БАЗА ДАННЫХ ИГРЫ
// =========================================================

// === 1. ПРЕДМЕТЫ И СНАРЯЖЕНИЕ ===
const ITEMS = {
  // Трофеи и квестовые предметы
    chimera_fang:    { id:'chimera_fang',    name:'Клык химеры',           type:'trophy',     slot:'trophy',     sellPrice:4500, icon:'🦷', img:'assets/img/icons/himera_clik.png', iconZoom: 1.05 },
  dog_tail:        { id:'dog_tail',        name:'Хвост слепого пса',     type:'trophy',     slot:'trophy',     sellPrice:150,  icon:'🐕‍🦺' },
  provision_crate: { id:'provision_crate', name:'Ящик с провизией',      type:'trophy',     slot:'trophy',     sellPrice:0,    icon:'📦' },
  bugor_receipt:   { id:'bugor_receipt',   name:'Расписка Бугра',        type:'trophy',     slot:'trophy',     sellPrice:0,    icon:'📄' },

  // Расходники (Сидорович)
  medkit:          { id:'medkit',          name:'Армейская аптечка',     type:'consumable', slot:'consumable', heal:40,  sellPrice:120, icon:'💊', img:'assets/img/icons/medkit.png', iconZoom: 1.05 },

  // Оружие (Сидорович)
  ak47:            { id:'ak47',            name:'АК-47',                 type:'weapon',     slot:'weapon',     dmg:25,    sellPrice:250,  icon:'🔫', img:'assets/img/icons/icon_ak47.png', sprite: 'assets/img/items/layer_ak47.png', iconZoom: 1.15 },
  raid_rife1:      { id:'raid_rife1',      name:'Марксманская винтовка', type:'weapon',     slot:'weapon',     dmg:10000, sellPrice:1200, icon:'🎯', img:'assets/img/items/raid_rife1.png', sprite: 'assets/img/items/raid_rife1.png', iconPos:'44% 30%', iconScale: 1.25 },

  // Голова (Сидорович)
  shlem_raid1:     { id:'shlem_raid1',     name:'Штурмовой шлем',        type:'armor',      slot:'head',       def:8,     sellPrice:550,  icon:'🪖', img:'assets/img/icons/icon_shlem_raid1.png', sprite: 'assets/img/items/shlem_raid1.png' },

  // Грудь (Сидорович)
  zarya_chest:     { id:'zarya_chest',     name:'Бронежилет «Заря»',     type:'armor',      slot:'chest',      def:6,     sellPrice:220,  icon:'🦺', img:'assets/img/icons/icon_zarya.png', sprite: 'assets/img/items/zary_armor.png', iconZoom: 2.15 },

  // Ноги (Сидорович)
  shtani_raid1:    { id:'shtani_raid1',    name:'Штурмовые штаны',       type:'armor',      slot:'legs',       def:7,     sellPrice:450,  icon:'👖', img:'assets/img/items/shtani_raid1.png', sprite: 'assets/img/items/shtani_raid1.png', iconPos:'center 72%', iconScale: 1.75 },

  // --- ЭКСКЛЮЗИВНЫЕ ПРЕДМЕТЫ ТОРГОВЦА «КРОТ» (ПЕРЕГОН «СЫРОЙ ТУПИК») ---
  sawed_off:       { id:'sawed_off',       name:'Обрез БМ-16',           type:'weapon',     slot:'weapon',     dmg:45,     sellPrice:650, icon:'🔫', sprite: 'assets/img/items/layer_ak47.png' },
  bandit_coat:     { id:'bandit_coat',     name:'Усиленный плащ братвы', type:'armor',      slot:'chest',      def:11,     sellPrice:750, icon:'🧥', sprite: 'assets/img/items/zary_armor.png' }
};

// === 2. БАЗА МУТАНТОВ (S.T.A.L.K.E.R. × МЕТРО 2033) ===
const BOSSES = [
  { id:'blind',     name:'Слепой пёс',   hp:40,   rewardRub:120,  rewardTok:2,  icon:'🐕', iconImg:'assets/img/icons/icon_dog.png',         sprite:'assets/img/chars/dog.png',         bg:'assets/img/bg/bg_boss1.jpg', dps:5 },
  { id:'ghoul',     name:'Упырь',        hp:360,  rewardRub:450,  rewardTok:7,  rewardXp:85, icon:'🦇', iconImg:'assets/img/icons/icon_ghoul.png', sprite:'assets/img/chars/ghoul.png', bg:'assets/img/bg/bg_ghoul.png', dps:16 },
  { id:'blood',     name:'Кровосос',     hp:650,  rewardRub:900,  rewardTok:12, icon:'🩸', iconImg:'assets/img/icons/icon_bloodsucker.png', sprite:'assets/img/chars/bloodsucker.png', bg:'assets/img/bg/bg_boss1.jpg', dps:28 },
  { id:'watcher',   name:'Страж',        hp:1200, rewardRub:1800, rewardTok:22, icon:'🐺', iconImg:'assets/img/icons/icon_watcher.png',     sprite:'assets/img/chars/watcher.png',     bg:'assets/img/bg/bg_boss1.jpg', dps:48 },
  { id:'dark_one',  name:'Чёрный',       hp:2200, rewardRub:3600, rewardTok:40, icon:'👁️', iconImg:'assets/img/icons/icon_dark_one.png',    sprite:'assets/img/chars/dark_one.png',    bg:'assets/img/bg/bg_boss1.jpg', dps:80 },
  { id:'librarian', name:'Библиотекарь', hp:4500, rewardRub:7500, rewardTok:75, icon:'🦍', iconImg:'assets/img/icons/icon_librarian.png',   sprite:'assets/img/chars/librarian.png',   bg:'assets/img/bg/bg_boss1.jpg', dps:125 }
];

// === 3. ТОРГОВЦЫ И КОНТРАКТЫ ===
const TRADER_LINES = {
  enter:    ["Здорово, сталкер. Что нужно?", "Есть товар, есть вопросы.", "Проходи, не задерживайся."],
  noTokens: ["Рублей нет — разговора нет.", "Без денег даже воду не продам.", "Приходи, когда деньжат накопишь."],
  bought:   ["Удачная покупка.", "Не пожалеешь.", "Держи крепче."]
};

const TRADER_QUEST_CHAIN = [
  {
    id: 'blind_dog_tails',
    step: 1,
    title: 'Зачистка периметра',
    desc: 'Слепые псы совсем обнаглели. Принеси 3 хвоста — заплачу как положено.',
    goalType: 'item',
    targetBossId: 'blind',
    itemId: 'dog_tail',
    dropChance: 0.60,
    required: 3,
    acceptDialog: 'Хорошо. Слепые псы в разделе «Мутанты» — принесёшь 3 хвоста, не обижу.',
    rewardRub: 1200,
    rewardTok: 10,
    rewardRep: 15,
    rewardXp: 150
  },
  {
    id: 'bugor_provision',
    step: 2,
    title: 'Доля для Бугра',
    desc: 'Отнеси ящик с провизией Бугру на блокпост «Ржавая насыпь», передай лично старшему и принеси расписку.',
    goalType: 'delivery',
    giveItemId: 'provision_crate',
    itemId: 'bugor_receipt',
    required: 1,
    acceptDialog: 'Держи ящик с консервами. Иди на Ржавую насыпь, отдай лично Бугру и принеси от него расписку.',
    rewardRub: 1800,
    rewardTok: 15,
    rewardRep: 20,
    rewardXp: 220
  }
];

// Ассортимент Сидоровича (Привал «Огонёк»)
const SHOP_ITEMS = [
  { id:'ak47',         cat:'weapon',     name:'АК-47',                 price:500,  bonus:'+25 Урона',    icon:'🔫', img:'assets/img/icons/icon_ak47.png', iconZoom: 1.15 },
  { id:'raid_rife1',   cat:'weapon',     name:'Марксманская винтовка', price:2500, bonus:'+10000 Урона', icon:'🎯', img:'assets/img/items/raid_rife1.png', iconPos:'44% 30%', iconScale: 1.25 },
  { id:'shlem_raid1',  cat:'armor',      name:'Штурмовой шлем',        price:1200, bonus:'+8 Защиты',    icon:'🪖', img:'assets/img/icons/icon_shlem_raid1.png' },
  { id:'zarya_chest',  cat:'armor',      name:'Бронежилет «Заря»',     price:450,  bonus:'+6 Защиты',    icon:'🦺', img:'assets/img/icons/icon_zarya.png', iconZoom: 2.15 },
  { id:'shtani_raid1', cat:'armor',      name:'Штурмовые штаны',       price:1000, bonus:'+7 Защиты',    icon:'👖', img:'assets/img/items/shtani_raid1.png', iconPos:'center 72%', iconScale: 1.75 },
  { id:'medkit',       cat:'consumable', name:'Армейская аптечка',     price:250,  bonus:'+40 HP в бою', icon:'💊', img:'assets/img/icons/medkit.png', iconZoom: 1.05 }
];

// =========================================================
// АССОРТИМЕНТ ПОДПОЛЬНОГО ТОРГОВЦА БАРЫГИ «КРОТА»
// (Локация: Перегон «Сырой тупик» -> js/modules/tunnel.js)
// =========================================================
const KROT_SHOP_ITEMS = [
  { id:'sawed_off',    cat:'weapon',     name:'Обрез БМ-16',           price:1400, bonus:'+45 Урона',     icon:'🔫' },
  { id:'bandit_coat',  cat:'armor',      name:'Усиленный плащ братвы', price:1600, bonus:'+11 Защиты',    icon:'🧥' },
  { id:'medkit',       cat:'consumable', name:'Армейская аптечка',     price:220,  bonus:'+40 HP в бою',  icon:'💊', img:'assets/img/icons/medkit.png', iconZoom: 1.05 }
];


// === 4. НАВИГАЦИЯ И ТЯЖЁЛЫЕ РЕЙДЫ ===
const NAV_ITEMS = [
  { id:'skills',  label:'Навыки',   icon:'💪' },
  { id:'map',     label:'Карта',    icon:'🗺️' },
  { id:'trader',  label:'Торг.',    icon:'💰' },
  { id:'mutants', label:'Мутанты',  icon:'🐺' },
  { id:'raid',    label:'Рейд',     icon:'💀', minLvl: 25 }
];


const RAID_BOSSES = [
  {
    id: 'raid_chimera',
    name: 'Матёрая Химера',
    hp: 25000,
    dps: 45,
    entryTokens: 15,
    rewardRub: 15000,
    rewardTok: 50,
    rewardRep: 35,
    rewardXp: 850,
    icon: '🐺',
    sprite: 'assets/img/chars/raid_boss_1.png',
    bg: 'assets/img/bg/bg_boss_raid.png',
    drops: [
      { id: 'chimera_fang', chance: 0.50, label: 'Клык химеры (50%)' }
    ],
    equipDrops: [
      { id: 'raid_rife1',   chance: 0.20, label: 'Марксманская винтовка (20%)' },
      { id: 'shtani_raid1', chance: 0.20, label: 'Штурмовые штаны (20%)' },
      { id: 'zarya_chest',  chance: 0.20, label: 'Бронежилет «Заря» (20%)' },
      { id: 'shlem_raid1',  chance: 0.20, label: 'Штурмовой шлем (20%)' }
    ]
  }
];
