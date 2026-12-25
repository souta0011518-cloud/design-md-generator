// DESIGN.md とCSS/HTMLの照合ロジック（ブラウザ・Node 共通、依存なし）
(function (root) {
  'use strict';

  var MAX = 300000;
  var KINDS = { color: '色', space: '余白', radius: '角丸', motion: '動き' };
  var NAMED = { white: '#ffffff', black: '#000000' };
  // 値を変換できない色の書き方。違反とは言わず「未確認」に数える
  var UNKNOWN_COLOR = /\b(?:hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(|\b(?:red|blue|green|yellow|orange|purple|pink|gr[ae]y|silver|navy|teal|gold|tomato|crimson|whitesmoke|lightgr[ae]y|darkgr[ae]y)\b/i;
  var COLOR_PROP = /^(?:--.*|.*color|background|background-image|border|border-(?:top|right|bottom|left)|outline|box-shadow|text-shadow|fill|stroke)$/;
  var SPACE_PROP = /^(?:(?:margin|padding)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?|gap|row-gap|column-gap|grid-gap)$/;
  var RADIUS_PROP = /^border-(?:(?:top|bottom)-(?:left|right)-|(?:start|end)-(?:start|end)-)?radius$/;
  var MOTION_PROP = /^(?:transition|animation)(?:-duration)?$/;

  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }
  function blank(s) { return s.replace(/[^\n]/g, ' '); }

  function hex6(h) {
    h = h.toLowerCase().replace('#', '');
    if (h.length === 3 || h.length === 4) h = h.slice(0, 3).replace(/./g, '$&$&');
    return '#' + h.slice(0, 6);
  }

  function pxValues(s) {
    return uniq((s.match(/\d{1,5}(?:\.\d{1,3})?(?=px)/g) || []).map(Number));
  }

  // 見出しの言葉で節を探すので、手書きのDESIGN.mdでも「## 色」のような見出しがあれば読める
  function parseRules(md) {
    var sec = {}, cur = null;
    String(md || '').slice(0, MAX).split(/\r?\n/).forEach(function (l) {
      var m = /^##\s+(.*)$/.exec(l);
      if (m) {
        cur = null;
        Object.keys(KINDS).forEach(function (k) { if (!cur && m[1].indexOf(KINDS[k]) >= 0 && !sec[k]) cur = k; });
        if (cur) sec[cur] = [];
      } else if (cur) sec[cur].push(l);
    });
    var text = function (k) { return (sec[k] || []).join('\n'); };
    var list = (sec.space || []).filter(function (l) { return l.indexOf('使ってよい値') >= 0; })[0];
    if (list) list = list.slice(list.indexOf('使ってよい値'));
    return {
      color: uniq((text('color').match(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi) || []).map(hex6)),
      space: pxValues(list || text('space')),
      radius: pxValues(text('radius')),
      motion: uniq((text('motion').match(/\d{1,5}(?:\.\d{1,3})?(?=ms)/g) || []).map(Number))
    };
  }

  // HTMLなら<style>とstyle属性だけを残す。文字位置を変えないので行番号がそのまま使える
  function cssOnly(src) {
    if (!/<[a-z!][^<>]*>/i.test(src)) return src;
    src = src.replace(/<!--[\s\S]*?(?:-->|$)/g, blank).replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, blank);
    var out = '', at = 0, m;
    var re = /<style\b[^<>]*>([\s\S]*?)(?:<\/style\s*>|$)|\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    while ((m = re.exec(src))) {
      var tag = m[1] !== undefined;
      var body = tag ? m[1] : (m[2] !== undefined ? m[2] : m[3]);
      var start = m.index + (tag ? m[0].indexOf('>') + 1 : m[0].length - 1 - body.length);
      var end = start + body.length;
      out += blank(src.slice(at, start)) + body;
      at = end;
      // 閉じ引用符・閉じタグの1文字目を区切りに置き換え、隣の宣言とつながらないようにする
      if (end < src.length) { out += '}'; at = end + 1; }
      if (m[0] === '') re.lastIndex++;
    }
    return out + blank(src.slice(at));
  }

  function declarations(css) {
    css = css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, blank).replace(/url\([^()]*\)/gi, blank);
    var list = [], start = 0, line = 1, startLine = 1;
    for (var i = 0; i <= css.length; i++) {
      var c = css[i];
      if (c === undefined || c === ';' || c === '{' || c === '}') {
        if (c !== '{') {
          var seg = css.slice(start, i), p = seg.indexOf(':');
          var prop = p > 0 ? seg.slice(0, p).trim() : '';
          if (/^-{0,2}[a-z][\w-]*$/i.test(prop)) {
            var lead = /^\s*/.exec(seg)[0].split('\n').length - 1;
            list.push({
              prop: prop.indexOf('--') === 0 ? prop : prop.toLowerCase(),
              value: seg.slice(p + 1).replace(/!important/i, '').replace(/\s+/g, ' ').trim(),
              line: startLine + lead
            });
          }
        }
        start = i + 1;
        startLine = line;
      }
      if (c === '\n') line++;
    }
    return list;
  }

  function toPx(tok) {
    var m = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(px|rem)?$/.exec(tok);
    if (!m || (!m[2] && Number(m[1]) !== 0)) return null;
    return Math.round(Math.abs(Number(m[1])) * (m[2] === 'rem' ? 16 : 1) * 100) / 100;
  }

  function nearest(v, list) {
    return list.reduce(function (a, b) { return Math.abs(b - v) < Math.abs(a - v) ? b : a; });
  }

  function check(md, source) {
    source = String(source || '');
    if (source.length > MAX) return { error: 'コードが長すぎます（' + MAX + '文字まで）' };
    var rules = parseRules(md);
    var decls = declarations(cssOnly(source));
    var vars = {}, issues = [], unknown = [], checked = 0, seen = Object.create(null);
    function first(key) { if (seen[key]) return false; seen[key] = true; return true; }
    var skipped = Object.keys(KINDS).filter(function (k) { return !rules[k].length; });
    decls.forEach(function (d) { if (d.prop.indexOf('--') === 0) (vars[d.prop] = vars[d.prop] || []).push(d.value); });

    // var(--x) は同じ貼り付け内の定義に置き換える。定義が複数あれば（ダークモードなど）すべて見る
    function expand(value, depth) {
      var m = /var\(\s*(--[\w-]+)\s*(?:,[^()]*)?\)/.exec(value);
      if (!m || depth > 4 || !Object.prototype.hasOwnProperty.call(vars, m[1])) return [value];
      return uniq(vars[m[1]]).slice(0, 4).reduce(function (all, v) {
        return all.concat(expand(value.slice(0, m.index) + v + value.slice(m.index + m[0].length), depth + 1));
      }, []);
    }
    function judge(kind, d, shown, v) {
      if (!rules[kind].length) return;
      checked++;
      if (rules[kind].indexOf(v) >= 0) return;
      if (first(['i', d.line, d.prop, shown].join('|'))) issues.push({ kind: kind, line: d.line, prop: d.prop, value: d.value, found: shown, suggest: kind === 'color' ? null : nearest(v, rules[kind]) + (kind === 'motion' ? 'ms' : 'px') });
    }
    function skip(kind, d) {
      if (rules[kind].length && first(['u', d.line, d.prop].join('|'))) unknown.push({ kind: kind, line: d.line, prop: d.prop, value: d.value });
    }

    decls.forEach(function (d) {
      if (COLOR_PROP.test(d.prop)) {
        (d.value.match(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi) || []).forEach(function (h) { judge('color', d, h, hex6(h)); });
        (d.value.match(/rgba?\([^()]*\)/gi) || []).forEach(function (r) {
          var n = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]|\))/i.exec(r);
          if (!n) return skip('color', d);
          judge('color', d, r, '#' + n.slice(1, 4).map(function (x) { return ('0' + Math.min(255, Number(x)).toString(16)).slice(-2); }).join(''));
        });
        var rest = d.value.replace(/var\([^()]*\)/g, ' ').replace(/(["']).*?\1/g, ' ');
        (rest.match(/(?:^|[\s,(])(?:white|black)(?=$|[\s,)])/gi) || []).forEach(function (w) { w = w.replace(/[\s,(]/g, ''); judge('color', d, w, NAMED[w.toLowerCase()]); });
        if (UNKNOWN_COLOR.test(rest)) skip('color', d);
      }
      var kind = SPACE_PROP.test(d.prop) ? 'space' : RADIUS_PROP.test(d.prop) ? 'radius' : null;
      if (kind) expand(d.value, 0).forEach(function (value) {
        if (/\(/.test(value)) return skip(kind, d);
        value.split(/[\s/]+/).filter(Boolean).forEach(function (t) {
          if (/^(?:auto|inherit|initial|unset|revert|normal)$/.test(t)) return;
          var v = toPx(t);
          if (v === null) return skip(kind, d);
          if (v !== 0) judge(kind, d, t, v);
        });
      });
      if (MOTION_PROP.test(d.prop)) expand(d.value, 0).forEach(function (value) {
        if (/var\(|calc\(/.test(value)) return skip('motion', d);
        value.replace(/\([^()]*\)/g, '').split(',').forEach(function (part) {
          // 1つ目の時間が長さ、2つ目は遅延。1ms以下は「動きを止める」指定なので見ない
          var m = /(?:^|\s)(\d+(?:\.\d*)?|\.\d+)(ms|s)(?=\s|$)/.exec(part);
          if (!m) return;
          var ms = Math.round(Number(m[1]) * (m[2] === 's' ? 1000 : 1) * 100) / 100;
          if (ms > 1) judge('motion', d, m[1] + m[2], ms);
        });
      });
    });
    return { rules: rules, issues: issues, unknown: unknown, checked: checked, skipped: skipped };
  }

  function allowed(rules, kind) {
    return rules[kind].map(function (v) { return kind === 'color' ? v : v + (kind === 'motion' ? 'ms' : 'px'); }).join(' / ');
  }

  // AIにそのまま渡せる直し依頼文
  function fixRequest(r) {
    if (!r || r.error || !r.issues.length) return '';
    var L = ['DESIGN.mdの決まりにない値が' + r.issues.length + 'か所あります。下の行だけを直し、ほかの見た目は変えないでください。', ''];
    Object.keys(KINDS).forEach(function (k) {
      var list = r.issues.filter(function (i) { return i.kind === k; });
      if (!list.length) return;
      L.push('## ' + KINDS[k] + '（使ってよい値: ' + allowed(r.rules, k) + '）');
      list.forEach(function (i) { L.push('- ' + i.line + '行目 `' + i.prop + ': ' + i.value + '` の ' + i.found + (i.suggest ? ' → 近い値は ' + i.suggest : ' → 使ってよい色から役割に合うものを選ぶ')); });
      L.push('');
    });
    L.push('決まりのほうを変えたほうがよい箇所があれば、直さずに理由を教えてください。', '');
    return L.join('\n');
  }

  var api = { KINDS: KINDS, parseRules: parseRules, check: check, fixRequest: fixRequest, allowed: allowed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DesignCheck = api;
})(typeof self !== 'undefined' ? self : this);
