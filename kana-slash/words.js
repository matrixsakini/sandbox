/*
 * Kana Slash vocabulary — everyday katakana loanwords.
 *
 * Each entry: id (ASCII slug, also the audio clip name audio/{id}.mp3),
 * kana (what the player must cut, in order), romaji (shown after the word is
 * completed) and the meaning per UI language. Difficulty tiers are derived
 * from the number of cuttable tokens (see kana.js), so adding a word is just
 * adding a line here — then re-run tools/generate_audio.py for its clip.
 */
window.KanaWords = [
  // short (≤2 tokens)
  { id: 'pan', kana: 'パン', romaji: 'pan', en: 'bread', tr: 'ekmek' },
  { id: 'pen', kana: 'ペン', romaji: 'pen', en: 'pen', tr: 'kalem' },
  { id: 'basu', kana: 'バス', romaji: 'basu', en: 'bus', tr: 'otobüs' },
  { id: 'gamu', kana: 'ガム', romaji: 'gamu', en: 'chewing gum', tr: 'sakız' },
  { id: 'hamu', kana: 'ハム', romaji: 'hamu', en: 'ham', tr: 'jambon' },
  { id: 'doa', kana: 'ドア', romaji: 'doa', en: 'door', tr: 'kapı' },
  { id: 'biru', kana: 'ビル', romaji: 'biru', en: 'building', tr: 'bina' },
  { id: 'memo', kana: 'メモ', romaji: 'memo', en: 'memo', tr: 'not' },
  { id: 'piza', kana: 'ピザ', romaji: 'piza', en: 'pizza', tr: 'pizza' },
  { id: 'pari', kana: 'パリ', romaji: 'pari', en: 'Paris', tr: 'Paris' },
  { id: 'sofa', kana: 'ソファ', romaji: 'sofa', en: 'sofa', tr: 'kanepe' },
  { id: 'jamu', kana: 'ジャム', romaji: 'jamu', en: 'jam', tr: 'reçel' },
  { id: 'shatsu', kana: 'シャツ', romaji: 'shatsu', en: 'shirt', tr: 'gömlek' },

  // medium (3 tokens)
  { id: 'kamera', kana: 'カメラ', romaji: 'kamera', en: 'camera', tr: 'fotoğraf makinesi' },
  { id: 'terebi', kana: 'テレビ', romaji: 'terebi', en: 'TV', tr: 'televizyon' },
  { id: 'piano', kana: 'ピアノ', romaji: 'piano', en: 'piano', tr: 'piyano' },
  { id: 'banana', kana: 'バナナ', romaji: 'banana', en: 'banana', tr: 'muz' },
  { id: 'tomato', kana: 'トマト', romaji: 'tomato', en: 'tomato', tr: 'domates' },
  { id: 'hoteru', kana: 'ホテル', romaji: 'hoteru', en: 'hotel', tr: 'otel' },
  { id: 'geemu', kana: 'ゲーム', romaji: 'gēmu', en: 'game', tr: 'oyun' },
  { id: 'keeki', kana: 'ケーキ', romaji: 'kēki', en: 'cake', tr: 'pasta' },
  { id: 'nooto', kana: 'ノート', romaji: 'nōto', en: 'notebook', tr: 'defter' },
  { id: 'meron', kana: 'メロン', romaji: 'meron', en: 'melon', tr: 'kavun' },
  { id: 'rajio', kana: 'ラジオ', romaji: 'rajio', en: 'radio', tr: 'radyo' },
  { id: 'naifu', kana: 'ナイフ', romaji: 'naifu', en: 'knife', tr: 'bıçak' },
  { id: 'sarada', kana: 'サラダ', romaji: 'sarada', en: 'salad', tr: 'salata' },
  { id: 'gitaa', kana: 'ギター', romaji: 'gitā', en: 'guitar', tr: 'gitar' },
  { id: 'chiizu', kana: 'チーズ', romaji: 'chīzu', en: 'cheese', tr: 'peynir' },
  { id: 'miruku', kana: 'ミルク', romaji: 'miruku', en: 'milk', tr: 'süt' },
  { id: 'remon', kana: 'レモン', romaji: 'remon', en: 'lemon', tr: 'limon' },
  { id: 'booru', kana: 'ボール', romaji: 'bōru', en: 'ball', tr: 'top' },
  { id: 'beddo', kana: 'ベッド', romaji: 'beddo', en: 'bed', tr: 'yatak' },
  { id: 'toire', kana: 'トイレ', romaji: 'toire', en: 'toilet', tr: 'tuvalet' },
  { id: 'juusu', kana: 'ジュース', romaji: 'jūsu', en: 'juice', tr: 'meyve suyu' },
  { id: 'karee', kana: 'カレー', romaji: 'karē', en: 'curry', tr: 'köri' },
  { id: 'tenisu', kana: 'テニス', romaji: 'tenisu', en: 'tennis', tr: 'tenis' },
  { id: 'doitsu', kana: 'ドイツ', romaji: 'doitsu', en: 'Germany', tr: 'Almanya' },
  { id: 'toruko', kana: 'トルコ', romaji: 'toruko', en: 'Türkiye', tr: 'Türkiye' },
  { id: 'anime', kana: 'アニメ', romaji: 'anime', en: 'anime', tr: 'anime' },
  { id: 'manga', kana: 'マンガ', romaji: 'manga', en: 'manga', tr: 'manga' },
  { id: 'nyuusu', kana: 'ニュース', romaji: 'nyūsu', en: 'news', tr: 'haberler' },
  { id: 'meeru', kana: 'メール', romaji: 'mēru', en: 'email', tr: 'e-posta' },
  { id: 'koara', kana: 'コアラ', romaji: 'koara', en: 'koala', tr: 'koala' },

  // long (4 tokens)
  { id: 'koohii', kana: 'コーヒー', romaji: 'kōhī', en: 'coffee', tr: 'kahve' },
  { id: 'takushii', kana: 'タクシー', romaji: 'takushī', en: 'taxi', tr: 'taksi' },
  { id: 'teeburu', kana: 'テーブル', romaji: 'tēburu', en: 'table', tr: 'masa' },
  { id: 'supuun', kana: 'スプーン', romaji: 'supūn', en: 'spoon', tr: 'kaşık' },
  { id: 'pasokon', kana: 'パソコン', romaji: 'pasokon', en: 'computer', tr: 'bilgisayar' },
  { id: 'suupaa', kana: 'スーパー', romaji: 'sūpā', en: 'supermarket', tr: 'süpermarket' },
  { id: 'sakkaa', kana: 'サッカー', romaji: 'sakkā', en: 'soccer', tr: 'futbol' },
  { id: 'raamen', kana: 'ラーメン', romaji: 'rāmen', en: 'ramen', tr: 'ramen' },
  { id: 'amerika', kana: 'アメリカ', romaji: 'amerika', en: 'America', tr: 'Amerika' },
  { id: 'igirisu', kana: 'イギリス', romaji: 'igirisu', en: 'the UK', tr: 'İngiltere' },
  { id: 'furansu', kana: 'フランス', romaji: 'furansu', en: 'France', tr: 'Fransa' },
  { id: 'rondon', kana: 'ロンドン', romaji: 'rondon', en: 'London', tr: 'Londra' },
  { id: 'robotto', kana: 'ロボット', romaji: 'robotto', en: 'robot', tr: 'robot' },
  { id: 'karaoke', kana: 'カラオケ', romaji: 'karaoke', en: 'karaoke', tr: 'karaoke' },
  { id: 'pengin', kana: 'ペンギン', romaji: 'pengin', en: 'penguin', tr: 'penguen' },
  { id: 'raion', kana: 'ライオン', romaji: 'raion', en: 'lion', tr: 'aslan' },

  // master (5+ tokens)
  { id: 'resutoran', kana: 'レストラン', romaji: 'resutoran', en: 'restaurant', tr: 'restoran' },
  { id: 'chokoreeto', kana: 'チョコレート', romaji: 'chokorēto', en: 'chocolate', tr: 'çikolata' },
  { id: 'karendaa', kana: 'カレンダー', romaji: 'karendā', en: 'calendar', tr: 'takvim' },
  { id: 'erebeetaa', kana: 'エレベーター', romaji: 'erebētā', en: 'elevator', tr: 'asansör' },
  { id: 'hanbaagaa', kana: 'ハンバーガー', romaji: 'hanbāgā', en: 'hamburger', tr: 'hamburger' },
  { id: 'intaanetto', kana: 'インターネット', romaji: 'intānetto', en: 'internet', tr: 'internet' },
  { id: 'aisukuriimu', kana: 'アイスクリーム', romaji: 'aisukurīmu', en: 'ice cream', tr: 'dondurma' },
  { id: 'painappuru', kana: 'パイナップル', romaji: 'painappuru', en: 'pineapple', tr: 'ananas' },
  { id: 'konpyuutaa', kana: 'コンピューター', romaji: 'konpyūtā', en: 'computer', tr: 'bilgisayar' },
  { id: 'sandoitchi', kana: 'サンドイッチ', romaji: 'sandoitchi', en: 'sandwich', tr: 'sandviç' },
  { id: 'supagetti', kana: 'スパゲッティ', romaji: 'supagetti', en: 'spaghetti', tr: 'spagetti' },
];
