/*
 * Kanji Merge data — parts, kanji recipes, word recipes and chapters.
 *
 * Parts are what the dealer hands out. Kanji are built from two pieces
 * (a + b, order-free) or from three identical parts (triple). Words are built
 * from two kanji/parts and cash out (leave the board) when made.
 *
 * tag: 'shape' = the pieces really are the kanji's visible components;
 *      'story' = a memory story only, not the real etymology (shown as such).
 * Readings: on'yomi in katakana, kun'yomi in hiragana. `word` is what the
 * voice says, a word with exactly one reading.
 * No recipe pair (a,b) may appear twice, words included.
 */
window.KanjiData = (() => {
  'use strict';

  const CHAPTERS = [
    { id: 1, key: '木', en: 'Tree', tr: 'Ağaç' },
    { id: 2, key: '日', en: 'Sun', tr: 'Güneş' },
    { id: 3, key: '門', en: 'Gate', tr: 'Kapı' },
    { id: 4, key: '力', en: 'Power', tr: 'Güç' },
  ];

  // g, reading, en, tr, chapter, [note en, note tr]
  const PARTS = [
    ['木', 'き', 'tree', 'ağaç', 1],
    ['人', 'ひと', 'person', 'insan', 1, ['becomes 亻 on the left side', 'solda 亻 şekline girer']],
    ['一', 'いち', 'one', 'bir', 1],
    ['寸', 'すん', 'inch (a hand)', 'karış (el)', 1],
    ['日', 'ひ', 'sun, day', 'güneş, gün', 2],
    ['月', 'つき', 'moon', 'ay', 2],
    ['立', 'たつ', 'stand', 'ayakta durmak', 2],
    ['心', 'こころ', 'heart', 'kalp', 2],
    ['門', 'もん', 'gate', 'kapı', 3],
    ['耳', 'みみ', 'ear', 'kulak', 3],
    ['口', 'くち', 'mouth', 'ağız', 3],
    ['才', 'さい', 'talent', 'yetenek', 3],
    ['田', 'た', 'rice field', 'pirinç tarlası', 4],
    ['力', 'ちから', 'power', 'güç', 4],
    ['重', 'おもい', 'heavy', 'ağır', 4],
  ].map(([g, reading, en, tr, ch, note]) => ({ g, kind: 'part', reading, en, tr, ch, note: note || null }));

  const K = (g, ch, parts, tag, on, kun, en, tr, story, word, level) => ({
    g, kind: 'kanji', ch, parts, triple: parts.length === 1, tag, on, kun, en, tr,
    story: { en: story[0], tr: story[1] },
    word: { w: word[0], say: word[1], en: word[2], tr: word[3] },
    level,
  });

  const KANJI = [
    K('林', 1, ['木', '木'], 'shape', 'リン', 'はやし', 'woods', 'koru',
      ['Two trees make a grove.', 'İki ağaç bir koru eder.'],
      ['林', 'はやし', 'woods', 'koru'], 4),
    K('森', 1, ['林', '木'], 'shape', 'シン', 'もり', 'forest', 'orman',
      ['Three trees: a deep forest.', 'Üç ağaç: sık bir orman.'],
      ['森', 'もり', 'forest', 'orman'], 4),
    K('本', 1, ['木', '一'], 'shape', 'ホン', 'もと', 'book, origin', 'kitap, kök',
      ['A line marks the root of the tree: the origin. Books grew from it.', 'Ağacın köküne çizgi: köken. Kitap da buradan gelir.'],
      ['本', 'ほん', 'book', 'kitap'], 5),
    K('休', 1, ['人', '木'], 'shape', 'キュウ', 'やす(む)', 'rest', 'dinlenmek',
      ['A person 亻 leaning on a tree, resting.', 'Ağaca yaslanıp dinlenen bir insan 亻.'],
      ['休む', 'やすむ', 'to rest', 'dinlenmek'], 5),
    K('体', 1, ['人', '本'], 'shape', 'タイ', 'からだ', 'body', 'vücut',
      ['A person 亻 and their origin 本: the body.', 'İnsan 亻 ve kökü 本: beden.'],
      ['体', 'からだ', 'body', 'vücut'], 4),
    K('村', 1, ['木', '寸'], 'shape', 'ソン', 'むら', 'village', 'köy',
      ['Trees and a hand-measured plot: a village.', 'Ağaçlar ve elle ölçülmüş toprak: köy.'],
      ['村', 'むら', 'village', 'köy'], 4),

    K('明', 2, ['日', '月'], 'shape', 'メイ', 'あか(るい)', 'bright', 'parlak',
      ['Sun and moon together: bright!', 'Güneş ve ay birlikte: aydınlık!'],
      ['明るい', 'あかるい', 'bright', 'aydınlık'], 4),
    K('音', 2, ['立', '日'], 'shape', 'オン', 'おと', 'sound', 'ses',
      ['Stand 立 up at sunrise 日 and hear the sounds.', 'Gün 日 doğarken kalk 立 ve sesleri duy.'],
      ['音', 'おと', 'sound', 'ses'], 4),
    K('意', 2, ['音', '心'], 'shape', 'イ', '—', 'mind, meaning', 'anlam, niyet',
      ['The sound 音 of the heart 心: what you mean.', 'Kalbin 心 sesi 音: ne demek istediğin.'],
      ['意味', 'いみ', 'meaning', 'anlam'], 4),
    K('暗', 2, ['日', '音'], 'shape', 'アン', 'くら(い)', 'dark', 'karanlık',
      ['The sun 日 gives only sound 音, no light: dark.', 'Güneş 日 ışık değil yalnız ses 音 verir: karanlık.'],
      ['暗い', 'くらい', 'dark', 'karanlık'], 4),
    K('東', 2, ['木', '日'], 'story', 'トウ', 'ひがし', 'east', 'doğu',
      ['The sun 日 rising behind a tree 木: east.', 'Ağacın 木 ardından doğan güneş 日: doğu.'],
      ['東', 'ひがし', 'east', 'doğu'], 5),

    K('間', 3, ['門', '日'], 'shape', 'カン', 'あいだ', 'between, interval', 'ara',
      ['Sunlight 日 through a gap in the gate 門.', 'Kapı 門 aralığından süzülen güneş 日.'],
      ['間', 'あいだ', 'between', 'ara'], 5),
    K('聞', 3, ['門', '耳'], 'shape', 'ブン', 'き(く)', 'hear, listen', 'duymak',
      ['An ear 耳 pressed to the gate 門.', 'Kapıya 門 dayanmış bir kulak 耳.'],
      ['聞く', 'きく', 'to listen', 'dinlemek'], 5),
    K('問', 3, ['門', '口'], 'shape', 'モン', 'と(う)', 'question', 'soru',
      ['A mouth 口 at the gate 門, asking.', 'Kapıda 門 soru soran bir ağız 口.'],
      ['問題', 'もんだい', 'problem, question', 'sorun, soru'], 4),
    K('閉', 3, ['門', '才'], 'shape', 'ヘイ', 'し(める)', 'close, shut', 'kapatmak',
      ['A bar 才 across the gate 門: shut.', 'Kapıya 門 sürgü 才: kapalı.'],
      ['閉める', 'しめる', 'to close', 'kapatmak'], 4),
    K('品', 3, ['口'], 'shape', 'ヒン', 'しな', 'goods', 'mal, ürün',
      ['Three boxes 口 stacked up: goods.', 'Üst üste üç kutu 口: mallar.'],
      ['品物', 'しなもの', 'goods', 'eşya, mal'], 4),

    K('男', 4, ['田', '力'], 'shape', 'ダン', 'おとこ', 'man', 'erkek',
      ['A plough 力 in the rice field 田: a man (in the old picture).', 'Tarlada 田 saban 力: erkek (eski resimde).'],
      ['男', 'おとこ', 'man', 'erkek'], 5),
    K('動', 4, ['重', '力'], 'shape', 'ドウ', 'うご(く)', 'move', 'hareket etmek',
      ['Power 力 on something heavy 重 makes it move.', 'Ağır 重 şeye güç 力 uygula: hareket eder.'],
      ['動く', 'うごく', 'to move', 'hareket etmek'], 4),
    K('働', 4, ['人', '動'], 'shape', 'ドウ', 'はたら(く)', 'work', 'çalışmak',
      ['A person 亻 moving 動: working.', 'Hareket eden 動 insan 亻: çalışıyor.'],
      ['働く', 'はたらく', 'to work', 'çalışmak'], 4),
    K('思', 4, ['田', '心'], 'shape', 'シ', 'おも(う)', 'think', 'düşünmek',
      ['The brain (drawn like 田) above the heart 心: thinking.', 'Kalbin 心 üstünde beyin (田 gibi çizilir): düşünmek.'],
      ['思う', 'おもう', 'to think', 'düşünmek'], 4),
  ];

  // [word, piece a, piece b, reading, en, tr] — a and b in written order.
  const WORDS = [
    ['休日', '休', '日', 'きゅうじつ', 'holiday', 'tatil günü'],
    ['日本', '日', '本', 'にほん', 'Japan', 'Japonya'],
    ['一本', '一', '本', 'いっぽん', 'one (long thing)', 'bir tane (uzun)'],
    ['森林', '森', '林', 'しんりん', 'forest', 'orman'],
    ['人体', '人', '体', 'じんたい', 'human body', 'insan vücudu'],
    ['村人', '村', '人', 'むらびと', 'villager', 'köylü'],
    ['一月', '一', '月', 'いちがつ', 'January', 'ocak'],
    ['本心', '本', '心', 'ほんしん', 'true heart', 'gerçek niyet'],
    ['本音', '本', '音', 'ほんね', 'true feelings', 'içten duygu'],
    ['明暗', '明', '暗', 'めいあん', 'light and dark', 'aydınlık ve karanlık'],
    ['人間', '人', '間', 'にんげん', 'human being', 'insan'],
    ['人口', '人', '口', 'じんこう', 'population', 'nüfus'],
    ['体力', '体', '力', 'たいりょく', 'stamina', 'dayanıklılık'],
    ['体重', '体', '重', 'たいじゅう', 'body weight', 'kilo'],
    ['意思', '意', '思', 'いし', 'intention', 'niyet'],
  ].map(([g, a, b, say, en, tr]) => ({ g, kind: 'word', parts: [a, b], say, en, tr }));

  return { CHAPTERS, PARTS, KANJI, WORDS };
})();
