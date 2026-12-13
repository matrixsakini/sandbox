/*
 * Kanji Slash — kanji helpers: the kanji table (JLPT level + meaning per UI
 * language), parsing words into cuttable kanji + fixed kana, and look-alike
 * decoys.
 *
 * Level 5 = N5, 4 = N4. Level 0 marks a kanji that only ever flies as a
 * look-alike decoy (未, 士, 刀…): it is never in a word and never drawn as
 * random filler, but it has a meaning so a wrong cut can say what it was.
 */
window.Kanji = (() => {
  'use strict';

  // char: [level, en, tr]
  const K = {
    // ---- N5 ----
    一: [5, 'one', 'bir'], 二: [5, 'two', 'iki'], 三: [5, 'three', 'üç'], 四: [5, 'four', 'dört'],
    五: [5, 'five', 'beş'], 六: [5, 'six', 'altı'], 七: [5, 'seven', 'yedi'], 八: [5, 'eight', 'sekiz'],
    九: [5, 'nine', 'dokuz'], 十: [5, 'ten', 'on'], 百: [5, 'hundred', 'yüz'], 千: [5, 'thousand', 'bin'],
    万: [5, 'ten thousand', 'on bin'], 円: [5, 'yen; circle', 'yen; daire'], 年: [5, 'year', 'yıl'],
    日: [5, 'day; sun', 'gün; güneş'], 月: [5, 'month; moon', 'ay'], 火: [5, 'fire', 'ateş'],
    水: [5, 'water', 'su'], 木: [5, 'tree', 'ağaç'], 金: [5, 'gold; money', 'altın; para'],
    土: [5, 'earth, soil', 'toprak'], 曜: [5, 'weekday', 'haftanın günü'], 時: [5, 'time; hour', 'zaman; saat'],
    分: [5, 'minute; part', 'dakika; parça'], 半: [5, 'half', 'yarım'], 午: [5, 'noon', 'öğle'],
    前: [5, 'before; front', 'önce; ön'], 後: [5, 'after; behind', 'sonra; arka'], 今: [5, 'now', 'şimdi'],
    何: [5, 'what', 'ne'], 上: [5, 'up, above', 'üst, yukarı'], 下: [5, 'down, below', 'alt, aşağı'],
    左: [5, 'left', 'sol'], 右: [5, 'right', 'sağ'], 中: [5, 'inside, middle', 'iç, orta'],
    外: [5, 'outside', 'dış'], 東: [5, 'east', 'doğu'], 西: [5, 'west', 'batı'], 南: [5, 'south', 'güney'],
    北: [5, 'north', 'kuzey'], 大: [5, 'big', 'büyük'], 小: [5, 'small', 'küçük'],
    高: [5, 'tall; expensive', 'yüksek; pahalı'], 安: [5, 'cheap; calm', 'ucuz; huzurlu'], 新: [5, 'new', 'yeni'],
    古: [5, 'old', 'eski'], 長: [5, 'long; chief', 'uzun; şef'], 多: [5, 'many', 'çok'], 少: [5, 'few', 'az'],
    白: [5, 'white', 'beyaz'], 天: [5, 'heaven, sky', 'gök'], 気: [5, 'spirit, air', 'ruh, hava'],
    雨: [5, 'rain', 'yağmur'], 電: [5, 'electricity', 'elektrik'], 車: [5, 'car, vehicle', 'araba, taşıt'],
    学: [5, 'study', 'öğrenim'], 校: [5, 'school', 'okul'], 生: [5, 'life; birth', 'hayat; doğum'],
    先: [5, 'ahead, previous', 'önce, ileri'], 名: [5, 'name', 'isim'], 毎: [5, 'every', 'her'],
    週: [5, 'week', 'hafta'], 人: [5, 'person', 'insan'], 男: [5, 'man', 'erkek'], 女: [5, 'woman', 'kadın'],
    子: [5, 'child', 'çocuk'], 父: [5, 'father', 'baba'], 母: [5, 'mother', 'anne'], 友: [5, 'friend', 'arkadaş'],
    見: [5, 'see', 'görmek'], 行: [5, 'go', 'gitmek'], 来: [5, 'come', 'gelmek'], 出: [5, 'exit, go out', 'çıkmak'],
    入: [5, 'enter', 'girmek'], 食: [5, 'eat', 'yemek'], 飲: [5, 'drink', 'içmek'], 買: [5, 'buy', 'satın almak'],
    休: [5, 'rest', 'dinlenmek'], 読: [5, 'read', 'okumak'], 書: [5, 'write', 'yazmak'], 話: [5, 'talk', 'konuşmak'],
    聞: [5, 'hear, ask', 'duymak, sormak'], 言: [5, 'say', 'söylemek'], 語: [5, 'language, word', 'dil, sözcük'],
    本: [5, 'book; origin', 'kitap; köken'], 山: [5, 'mountain', 'dağ'], 川: [5, 'river', 'nehir'],
    田: [5, 'rice field', 'pirinç tarlası'], 国: [5, 'country', 'ülke'], 会: [5, 'meet', 'buluşmak'],
    社: [5, 'company; shrine', 'şirket; tapınak'], 店: [5, 'shop', 'dükkân'], 駅: [5, 'station', 'istasyon'],
    道: [5, 'road, way', 'yol'], 花: [5, 'flower', 'çiçek'], 魚: [5, 'fish', 'balık'], 手: [5, 'hand', 'el'],
    足: [5, 'foot, leg', 'ayak, bacak'], 目: [5, 'eye', 'göz'], 耳: [5, 'ear', 'kulak'], 口: [5, 'mouth', 'ağız'],
    間: [5, 'interval, between', 'ara'],

    // ---- N4 ----
    体: [4, 'body', 'vücut'], 問: [4, 'question', 'soru'], 題: [4, 'topic, title', 'konu, başlık'],
    質: [4, 'quality', 'nitelik'], 末: [4, 'end (tip)', 'son, uç'], 自: [4, 'oneself', 'kendi'],
    転: [4, 'turn, roll', 'dönmek'], 世: [4, 'world; era', 'dünya; çağ'], 界: [4, 'boundary, world', 'sınır, âlem'],
    家: [4, 'house; family', 'ev; aile'], 族: [4, 'tribe, family', 'kabile, aile'], 写: [4, 'copy', 'kopyalamak'],
    真: [4, 'true', 'gerçek'], 映: [4, 'reflect, project', 'yansıtmak'], 画: [4, 'picture', 'resim'],
    音: [4, 'sound', 'ses'], 楽: [4, 'fun; music', 'keyif; müzik'], 意: [4, 'mind, meaning', 'akıl, anlam'],
    味: [4, 'taste', 'tat'], 料: [4, 'fee; ingredients', 'ücret; malzeme'], 理: [4, 'reason, logic', 'mantık'],
    病: [4, 'illness', 'hastalık'], 院: [4, 'institution', 'kurum'], 医: [4, 'medicine (doctor)', 'tıp'],
    者: [4, 'person (who…)', 'kişi (…an)'], 旅: [4, 'trip', 'yolculuk'], 仕: [4, 'serve, do', 'hizmet etmek'],
    事: [4, 'thing, matter', 'şey, iş'], 勉: [4, 'exertion', 'gayret'], 強: [4, 'strong', 'güçlü'],
    教: [4, 'teach', 'öğretmek'], 室: [4, 'room', 'oda'], 漢: [4, 'China (Han)', 'Çin (Han)'],
    字: [4, 'character, letter', 'yazı karakteri'], 英: [4, 'England; brilliant', 'İngiltere; parlak'],
    春: [4, 'spring', 'ilkbahar'], 夏: [4, 'summer', 'yaz'], 秋: [4, 'autumn', 'sonbahar'], 冬: [4, 'winter', 'kış'],
    朝: [4, 'morning', 'sabah'], 夜: [4, 'night', 'gece'], 昼: [4, 'daytime, noon', 'gündüz, öğle'],
    晩: [4, 'evening', 'akşam'], 飯: [4, 'meal, rice', 'yemek, pilav'], 暑: [4, 'hot (weather)', 'sıcak (hava)'],
    寒: [4, 'cold (weather)', 'soğuk (hava)'], 暗: [4, 'dark', 'karanlık'], 明: [4, 'bright', 'aydınlık'],
    弱: [4, 'weak', 'zayıf'], 赤: [4, 'red', 'kırmızı'], 青: [4, 'blue', 'mavi'], 黒: [4, 'black', 'siyah'],
    近: [4, 'near', 'yakın'], 遠: [4, 'far', 'uzak'], 早: [4, 'early', 'erken'], 待: [4, 'wait', 'beklemek'],
    持: [4, 'hold', 'tutmak'], 使: [4, 'use', 'kullanmak'], 住: [4, 'live, dwell', 'oturmak, yaşamak'],
    思: [4, 'think', 'düşünmek'], 歩: [4, 'walk', 'yürümek'], 止: [4, 'stop', 'durmak'], 終: [4, 'end', 'bitmek'],
    送: [4, 'send', 'göndermek'], 起: [4, 'get up', 'kalkmak'], 寝: [4, 'sleep', 'uyumak'],
    帰: [4, 'return home', 'eve dönmek'], 歌: [4, 'song', 'şarkı'], 売: [4, 'sell', 'satmak'],
    借: [4, 'borrow', 'ödünç almak'], 貸: [4, 'lend', 'ödünç vermek'], 着: [4, 'wear; arrive', 'giymek; varmak'],
    習: [4, 'learn', 'öğrenmek'], 開: [4, 'open', 'açmak'], 閉: [4, 'close', 'kapamak'],
    特: [4, 'special', 'özel'], 別: [4, 'separate', 'ayrı'], 便: [4, 'convenience; mail', 'kolaylık; posta'],
    利: [4, 'profit, benefit', 'kâr, fayda'], 銀: [4, 'silver', 'gümüş'], 図: [4, 'map, drawing', 'harita, çizim'],
    館: [4, 'building, hall', 'bina, salon'], 牛: [4, 'cow', 'inek'], 肉: [4, 'meat', 'et'], 鳥: [4, 'bird', 'kuş'],
    犬: [4, 'dog', 'köpek'], 洋: [4, 'ocean; Western', 'okyanus; Batı'], 服: [4, 'clothes', 'giysi'],
    色: [4, 'colour', 'renk'], 親: [4, 'parent; intimate', 'ebeveyn; yakın'], 切: [4, 'cut', 'kesmek'],
    工: [4, 'craft, construction', 'zanaat, yapım'], 場: [4, 'place', 'yer'], 地: [4, 'ground', 'yer, zemin'],
    所: [4, 'place', 'yer'], 研: [4, 'polish, study', 'cilalamak, incelemek'], 究: [4, 'research', 'araştırmak'],
    去: [4, 'past, leave', 'geçmiş, ayrılmak'], 力: [4, 'power', 'güç'], 動: [4, 'move', 'hareket etmek'],
    主: [4, 'master, main', 'efendi, ana'], 注: [4, 'pour; notice', 'dökmek; dikkat'], 計: [4, 'measure, plan', 'ölçmek, plan'],
    町: [4, 'town', 'kasaba'], 堂: [4, 'hall', 'salon'], 有: [4, 'have, exist', 'sahip olmak, var'],
    心: [4, 'heart, mind', 'kalp, gönül'], 元: [4, 'origin', 'köken'], 京: [4, 'capital', 'başkent'],
    門: [4, 'gate', 'kapı'], 方: [4, 'direction; person', 'yön; kişi'], 夕: [4, 'evening', 'akşamüstü'],
    太: [4, 'fat, thick', 'şişman, kalın'], 米: [4, 'rice', 'pirinç'], 都: [4, 'metropolis', 'büyük şehir'],
    点: [4, 'point, dot', 'nokta'], 薬: [4, 'medicine', 'ilaç'], 走: [4, 'run', 'koşmak'], 寺: [4, 'temple', 'tapınak'],
    林: [4, 'grove', 'koru'], 回: [4, 'times, turn', 'kez, dönüş'], 同: [4, 'same', 'aynı'], 妹: [4, 'younger sister', 'kız kardeş'],
    員: [4, 'member', 'üye'], 屋: [4, 'shop, roof', 'dükkân, çatı'], 池: [4, 'pond', 'gölet'], 働: [4, 'work', 'çalışmak'],

    // ---- look-alike decoys only ----
    士: [0, 'samurai, gentleman', 'samuray, beyefendi'], 王: [0, 'king', 'kral'], 未: [0, 'not yet', 'henüz değil'],
    草: [0, 'grass', 'çimen'], 刀: [0, 'sword', 'kılıç'], 失: [0, 'lose', 'kaybetmek'], 夫: [0, 'husband', 'koca'],
    汽: [0, 'steam', 'buhar'], 雷: [0, 'thunder', 'gök gürültüsü'], 両: [0, 'both', 'her iki'], 氷: [0, 'ice', 'buz'],
    州: [0, 'state, province', 'eyalet'], 困: [0, 'trouble', 'sıkıntı'], 島: [0, 'island', 'ada'], 比: [0, 'compare', 'karşılaştırmak'],
    交: [0, 'mix, cross', 'karışmak, kesişmek'], 毛: [0, 'hair, fur', 'tüy, kıl'], 全: [0, 'all, whole', 'tüm'],
    合: [0, 'fit, join', 'uymak, birleşmek'], 在: [0, 'exist', 'var olmak'], 首: [0, 'neck', 'boyun'], 向: [0, 'face toward', 'yönelmek'],
    内: [0, 'inside', 'iç'], 晴: [0, 'clear weather', 'açık hava'], 由: [0, 'reason', 'sebep'], 貝: [0, 'shellfish', 'deniz kabuğu'],
    里: [0, 'village', 'köy'], 石: [0, 'stone', 'taş'], 必: [0, 'certain', 'kesin'], 科: [0, 'department', 'bölüm'],
    空: [0, 'sky; empty', 'gök; boş'], 平: [0, 'flat', 'düz'], 用: [0, 'use, errand', 'kullanım, iş'],
    丸: [0, 'round', 'yuvarlak'], 取: [0, 'take', 'almak'], 申: [0, 'say (humbly)', 'arz etmek'],
  };

  // Look-alikes: cutting one of these when its neighbour is needed is the
  // classic N5–N4 slip (休/体, 未/末, 土/士, 人/入, 間/問…).
  const GROUPS = [
    '休体木本', '未末本', '土士工王上', '人入八', '間問聞門開閉', '日目白百', '目自首',
    '千午牛年', '大天夫犬太', '右石古有', '左友在', '力刀万方', '見貝', '早草', '待持特時寺',
    '何向同', '夕外多名', '子字学', '手毛', '校交父', '会今合', '先失元', '生牛', '東車転', '西四',
    '北比', '小少', '気汽', '金全', '雨両', '電雷', '来米', '母毎', '男町田思', '住注主',
    '暑者都', '計話語', '読売', '使便', '近送道', '道首', '歩止', '冬終', '銀飯館', '理里黒',
    '春夏', '強弱', '新親', '朝明', '晩晴勉', '暗音意', '員買貝', '肉内円', '鳥島', '楽薬',
    '味妹', '昼書', '借貸', '食飲飯', '口回', '木本林', '川州', '国困図', '店点', '足走起',
    '水氷', '田由', '旅族', '室屋', '地池', '動働', '心必', '料科', '青晴',
    '山出', '高京', '寒寝', '映英', '家安', '究空', '質貸', '仕住', '洋注', '堂学',
    '半平', '月用円', '九力丸', '十千', '二三', '耳取', '中申',
  ];

  function level(ch) { return K[ch] ? K[ch][0] : null; }
  function isKanji(ch) { return !!K[ch]; }

  function meaning(ch, lang) {
    const e = K[ch];
    if (!e) return '';
    return (lang === 'tr' ? e[2] : e[1]) || e[1];
  }

  // Parse '先[せん]生[せい]' / '生[う]まれる' into parts:
  // { ch, kanji: true, reading } for each kanji (one orb), { ch, kanji: false } for kana.
  function parse(spec) {
    const parts = [];
    const re = /(.)\[([^\]]+)\]|(.)/gu;
    let m;
    while ((m = re.exec(spec))) {
      if (m[1]) parts.push({ ch: m[1], kanji: true, reading: m[2] });
      else parts.push({ ch: m[3], kanji: false, reading: m[3] });
    }
    return parts;
  }

  function lookalikes(ch) {
    const set = new Set();
    for (const g of GROUPS) if (g.includes(ch)) for (const c of g) if (c !== ch && K[c]) set.add(c);
    return [...set];
  }

  function areLookalikes(a, b) {
    return lookalikes(a).includes(b);
  }

  // Random filler comes from the levels being practised.
  function poolFor(levels) {
    return Object.keys(K).filter((c) => levels.includes(K[c][0]));
  }

  // Up to `n` decoys for kanji `ch`, never one in `exclude`. The first is
  // always a look-alike when one is free (that is the lesson), later picks
  // are look-alikes ~60% of the time, then random kanji from `levels`.
  function decoys(ch, exclude, n, levels) {
    const near = Kana.shuffle(lookalikes(ch));
    const out = [];
    const ok = (c) => c && c !== ch && !exclude.has(c) && !out.includes(c);
    for (const c of near) {
      if (out.length >= n) break;
      if ((out.length === 0 || Math.random() < 0.6) && ok(c)) out.push(c);
    }
    const pool = poolFor(levels);
    let guard = 0;
    while (out.length < n && guard++ < 200) {
      const c = pool[Math.floor(Math.random() * pool.length)];
      if (ok(c)) out.push(c);
    }
    return out;
  }

  return { parse, level, isKanji, meaning, lookalikes, areLookalikes, decoys, table: K };
})();
