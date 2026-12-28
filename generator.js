// DESIGN.md 生成ロジック（ブラウザ・Node 共通、依存なし）
(function (root) {
  'use strict';

  var DEFAULTS = {
    name: 'My App',
    color: '#2563eb',
    accent: '#f59e0b',
    space: 8,
    radius: 12,
    motion: '250ms（標準）',
    tone: 'やわらかい・親しみやすい',
    font: 'system-ui',
    dark: true,
    width: 390,
    parts: ['ヒーロー', 'ナビバー', 'カードグリッド', 'モーダル', 'トースト'],
    bans: '',
    checks: '',
    screens: []
  };

  // 画面ごとの決まり（選んだ画面だけ6章に追記する）
  var SCREENS = {
    settings: {
      label: '設定画面',
      rules: [
        '項目は目的ごとにまとめ、まとまりごとに見出しを付ける',
        '自動保存か保存ボタンかを画面全体で1つに決め、保存できたことを文字で示す',
        '退会・削除は通常の項目から離して最下部に置き、実行前に何が消えるかを確認する'
      ]
    },
    error: {
      label: 'エラー・空の画面',
      rules: [
        'エラー画面には、何が起きたか・次にできること・そのためのボタン1つを置く',
        '0件の画面は「まだ何もない」と「検索で見つからない」で文言を分け、最初の一歩を示す',
        '通信に失敗しても入力内容を消さず、やり直しボタンを出す'
      ]
    },
    form: {
      label: '入力フォーム',
      rules: [
        '項目名は入力欄の上に常に表示し、プレースホルダーで代用しない',
        'エラーは該当する欄のすぐ下に、直し方が分かる文で出す（色だけで伝えない）',
        '送信中はボタンに進行中と表示し、二重送信を防ぐ'
      ]
    }
  };

  // 用途別プリセット。free:false は有料案Aの候補（公開版では関心計測のみ、値は持たない）
  var PRESETS = {
    lp: {
      label: 'LP（ランディングページ）', free: true,
      values: {
        space: 8, radius: 16, motion: '400ms（ゆったり）', tone: '大胆・広告的', width: 390, dark: false,
        parts: ['ヒーロー', 'ナビバー', 'カードグリッド', 'アコーディオン', 'フォーム', 'トースト'],
        bans: 'ファーストビューに主ボタンを2つ以上置かない\n自動再生の動画・カルーセルを使わない\n本文を画像の中に入れない',
        checks: 'ファーストビューに見出し・サブ・主ボタンの3つが収まる\n主ボタンの文言は動詞で始める\nよくある質問はアコーディオンで5問まで'
      }
    },
    admin: { label: '管理画面', free: false },
    mobile: { label: 'モバイルアプリ', free: false }
  };

  function applyPreset(key, input) {
    var p = PRESETS[key];
    if (!p || !p.values) return null;
    var o = {};
    Object.keys(input || {}).forEach(function (k) { o[k] = input[k]; });
    Object.keys(p.values).forEach(function (k) {
      var v = p.values[k];
      o[k] = Array.isArray(v) ? v.slice() : v;
    });
    return o;
  }

  var PARTS = [
    'ヒーロー', 'ナビバー', 'サイドバー', 'タブ', 'パンくず', 'カードグリッド',
    'リスト', 'テーブル', 'フォーム', 'モーダル', 'ドロワー', 'トースト',
    'バッジ', 'アコーディオン', '空状態', 'ローディング表示'
  ];

  // パーツごとの挙動の決まり。選んだパーツの分だけ6章に書く（parts.html の依頼文にも使う）
  var PART_RULES = {
    'ヒーロー': '見出し・補足文・主ボタン1つだけを置く',
    'ナビバー': '今いるページを色以外（下線など）でも示す',
    'サイドバー': '狭い画面では隠し、メニューボタンで開く',
    'タブ': '選択中を色以外でも示し、切り替えても入力中の内容を消さない',
    'パンくず': '上の階層はリンクにし、今いるページはリンクにしない',
    'カードグリッド': '狭い画面では1列にし、カード内の並び順をそろえる',
    'リスト': '1行の主な操作は1つにし、残りはメニューにまとめる',
    'テーブル': '数字は右揃えにし、狭い画面では表の中だけを横スクロールさせる',
    'フォーム': '項目名を入力欄の上に常に出し、エラーは欄のすぐ下に出す',
    'モーダル': 'Escキーと閉じるボタンで閉じられ、閉じたら開いたボタンに戻る',
    'ドロワー': '背景を押すかEscキーで閉じられ、開いている間は後ろを動かさない',
    'トースト': '完了の知らせだけに使い、直しが必要なエラーには使わない',
    'バッジ': '色だけに頼らず、短い文字か数字を入れる',
    'アコーディオン': '見出しだけで中身が分かる文にし、開閉の状態を印で示す',
    '空状態': '何がまだないかと、最初にする操作を1つ示す',
    'ローディング表示': '読み込み後と同じ大きさの枠を先に出し、画面のずれを防ぐ'
  };

  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // WCAG 2.x の相対輝度とコントラスト比
  function luminance(rgb) {
    var c = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    var ra = hexToRgb(a), rb = hexToRgb(b);
    if (!ra || !rb) return null;
    var la = luminance(ra), lb = luminance(rb);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }

  function clampInt(v, min, max, fallback) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function normalize(input) {
    var o = {};
    input = input || {};
    Object.keys(DEFAULTS).forEach(function (k) {
      o[k] = input[k] === undefined || input[k] === null ? DEFAULTS[k] : input[k];
    });
    o.name = String(o.name).trim() || DEFAULTS.name;
    o.color = hexToRgb(o.color) ? String(o.color).toLowerCase() : DEFAULTS.color;
    o.accent = hexToRgb(o.accent) ? String(o.accent).toLowerCase() : DEFAULTS.accent;
    o.space = clampInt(o.space, 2, 32, DEFAULTS.space);
    o.radius = clampInt(o.radius, 0, 32, DEFAULTS.radius);
    o.width = clampInt(o.width, 320, 1920, DEFAULTS.width);
    o.dark = o.dark === true || o.dark === 'true' || o.dark === 'on';
    o.parts = Array.isArray(o.parts) ? o.parts.filter(Boolean) : DEFAULTS.parts;
    o.bans = String(o.bans || '');
    o.checks = String(o.checks || '');
    o.screens = Object.keys(SCREENS).filter(function (k) { return Array.isArray(o.screens) && o.screens.indexOf(k) >= 0; });
    return o;
  }

  // 共有URL用。既定値と違う項目だけをbase64urlにする（URLの#以降に置くのでサーバーへは送られない）
  var SHARE_MAX = 6000;
  var MOTIONS = ['150ms（速い）', '250ms（標準）', '400ms（ゆったり）'];
  var TONES = ['きっちり・業務的', 'やわらかい・親しみやすい', '大胆・広告的'];

  function encodeShare(input) {
    var o = normalize(input), d = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      if (JSON.stringify(o[k]) !== JSON.stringify(DEFAULTS[k])) d[k] = o[k];
    });
    var s = btoa(unescape(encodeURIComponent(JSON.stringify(d))));
    s = s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return s.length > SHARE_MAX ? null : s;
  }

  // 他人が作ったURLも読むため、知っている項目・選択肢だけを通す。壊れていればnull
  function decodeShare(s) {
    if (!s || s.length > SHARE_MAX) return null;
    try {
      var d = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
      if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
      var o = normalize(d);
      o.name = o.name.replace(/\s+/g, ' ');
      o.font = String(o.font).replace(/\s+/g, ' ');
      if (MOTIONS.indexOf(o.motion) < 0) o.motion = DEFAULTS.motion;
      if (TONES.indexOf(o.tone) < 0) o.tone = DEFAULTS.tone;
      o.parts = o.parts.filter(function (p) { return PARTS.indexOf(p) >= 0; });
      return o;
    } catch (e) { return null; }
  }

  // Googleが公開しているDESIGN.md仕様（alpha版）の値の部分。道具が読み取れるよう先頭にYAMLで置く
  // 名前とフォントは自由入力なのでJSON文字列にする（YAMLの二重引用符文字列としても読める）
  function frontMatter(o, textOnMain) {
    var q = JSON.stringify, s = o.space;
    var F = ['---', 'version: alpha', 'name: ' + q(o.name), 'colors:',
      '  primary: ' + q(o.color), '  on-primary: ' + q(textOnMain), '  accent: ' + q(o.accent),
      '  surface: "#ffffff"', '  on-surface: "#111111"'];
    if (o.dark) F.push('  surface-dark: "#111111"', '  on-surface-dark: "#eeeeee"');
    F.push('typography:');
    ['heading', 'body', 'note'].forEach(function (k) { F.push('  ' + k + ':', '    fontFamily: ' + q(String(o.font))); });
    F.push('rounded:', '  card: ' + o.radius + 'px', '  button: ' + o.radius + 'px', '  input: ' + Math.max(0, Math.round(o.radius / 2)) + 'px');
    F.push('spacing:');
    [['xs', 1], ['sm', 2], ['md', 3], ['lg', 4], ['xl', 6], ['2xl', 8]].forEach(function (p) { F.push('  ' + p[0] + ': ' + s * p[1] + 'px'); });
    F.push('motion:', '  transition:', '    duration: ' + (parseInt(o.motion, 10) || 250) + 'ms', '    timingFunction: ease-out');
    F.push('components:', '  button-primary:', '    backgroundColor: "{colors.primary}"', '    textColor: "{colors.on-primary}"', '    rounded: "{rounded.button}"', '---', '');
    return F;
  }

  function buildDesignMd(input) {
    var o = normalize(input);
    var s = o.space;
    var onWhite = contrast(o.color, '#ffffff');
    var textOnMain = contrast(o.color, '#ffffff') >= contrast(o.color, '#111111') ? '#ffffff' : '#111111';
    var textContrast = contrast(o.color, textOnMain);
    var warn = textContrast < 4.5
      ? '（注意: メイン色の上の文字はコントラスト比 ' + textContrast + '。4.5未満なので本文には使わず、大きい見出し・アイコンだけにする）'
      : '';
    var lines = function (t) { return t.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean); };
    var banLines = lines(o.bans);
    var checkLines = lines(o.checks);

    var L = frontMatter(o, textOnMain);
    L.push('# DESIGN.md — ' + o.name, '');
    L.push('> AIに画面を作らせる前に読ませる見た目の決まり。ここにない値は使わない。', '');
    L.push('## 1. 色');
    L.push('- メイン: ' + o.color + '（白背景とのコントラスト比 ' + onWhite + '）');
    L.push('- メイン上の文字色: ' + textOnMain + ' ' + warn);
    L.push('- 背景: #ffffff / 本文の文字: #111111');
    L.push('- アクセント: ' + o.accent + '（強調は1画面に1か所まで）');
    L.push('- 背景/文字の組み合わせはコントラスト比4.5以上');
    if (o.dark) {
      var onDark = contrast(o.color, '#111111');
      L.push('- ダークモードあり: 背景 #111111 / 文字 #eeeeee、メイン色は同じ値を使う（暗い背景とのコントラスト比 ' + onDark + '）');
      if (onDark < 4.5) L.push('- 注意: ダークモードではメイン色を文字・リンクの色に使わない（4.5未満）。ボタンの塗りに使い、文字は #eeeeee にする');
    }
    L.push('');
    L.push('## 2. 余白');
    L.push('- 単位: ' + s + 'px。使ってよい値は ' + [1, 2, 3, 4, 6, 8].map(function (k) { return s * k + 'px'; }).join(' / '));
    L.push('');
    L.push('## 3. 角丸');
    L.push('- カード・ボタン: ' + o.radius + 'px / 入力欄: ' + Math.max(0, Math.round(o.radius / 2)) + 'px');
    L.push('');
    L.push('## 4. 動き');
    L.push('- 遷移: ' + o.motion + '、イージングは ease-out');
    L.push('- ドラッグ並べ替えは掴んだ要素を少し浮かせ、置き場所を空白で示す');
    L.push('- prefers-reduced-motion のときは動きを止める');
    L.push('');
    L.push('## 5. 文字');
    L.push('- 雰囲気: ' + o.tone);
    L.push('- フォント: ' + o.font);
    L.push('- 見出し/本文/注記の3段階のみ');
    L.push('');
    L.push('## 6. 画面パーツの名前');
    L.push('- 指示はパーツ名で出す: ' + (o.parts.length ? o.parts.join('、') : '（未選択）'));
    o.parts.forEach(function (p) {
      if (Object.prototype.hasOwnProperty.call(PART_RULES, p)) L.push('- ' + p + ': ' + PART_RULES[p]);
    });
    o.screens.forEach(function (k) {
      L.push('', '### ' + SCREENS[k].label + 'の決まり');
      SCREENS[k].rules.forEach(function (t) { L.push('- ' + t); });
    });
    L.push('');
    L.push('## 7. 禁止');
    L.push('- 決まりにない色・余白・影を足さない');
    banLines.forEach(function (l) { L.push('- ' + l); });
    L.push('');
    L.push('## 8. 確認');
    L.push('- 画面幅' + o.width + 'pxで横スクロールなし');
    checkLines.forEach(function (l) { L.push('- ' + l); });
    L.push('- 上の値以外が使われていないかを最後に見直す');
    L.push('');
    return L.join('\n');
  }

  var api = { DEFAULTS: DEFAULTS, PARTS: PARTS, PART_RULES: PART_RULES, PRESETS: PRESETS, SCREENS: SCREENS, applyPreset: applyPreset, buildDesignMd: buildDesignMd, contrast: contrast, encodeShare: encodeShare, decodeShare: decodeShare, MOTIONS: MOTIONS, TONES: TONES, normalize: normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DesignMd = api;
})(typeof self !== 'undefined' ? self : this);
