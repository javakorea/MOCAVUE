/*
 * Vue SFC(.vue) 소스를 가볍게 읽는 도구 — @vue/compiler-sfc 를 싣지 않고 글자를 훑는다(React 판 jsx.js 자리).
 * 목적은 편집기 보조(Outline · 자동완성 문맥 · ref 추적)라 「대개 맞으면 되는」 수준이다:
 *   ① 블록 나누기 — 맨 바깥 <template> · <script setup> · <style>
 *   ② <template> 안에서 대문자로 시작하는 컴포넌트 태그(그리고 moca-vue-* kebab 태그)만 따라간다
 * Vue 템플릿의 속성 값은 늘 따옴표 안이라(:columns="cols" · @row-selected="fn") JSX 보다 단순하다 — 따옴표만 지키면 된다.
 */

const COMP_AT = /^(?:[A-Z][\w$]*(?:\.[\w$]+)*|moca-vue-[\w-]+)/

function lineStarts(text) {
  const s = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') s.push(i + 1)
  return s
}
function lineOf(starts, pos) {
  let lo = 0, hi = starts.length - 1
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1 }
  return lo + 1
}

/** 맨 바깥 블록 — { template:{start,end}, script:{start,end,setup}, style:[…] } (start = 여는 태그 다음, end = 닫는 태그 앞) */
export function blocks(text) {
  const out = { template: null, script: null, styles: [] }
  const re = /<(template|script|style)(\s[^>]*)?>/g
  let m
  while ((m = re.exec(text))) {
    const tag = m[1]
    const start = m.index + m[0].length
    let end
    if (tag === 'template') {
      // 안에 <template #slot> 이 있으므로 깊이를 센다
      let d = 1, i = start
      const t = /<(\/?)template\b[^>]*?(\/?)>/g
      t.lastIndex = start
      let k
      while ((k = t.exec(text))) {
        if (k[2]) continue // <template … /> 혼자 닫힘
        d += k[1] ? -1 : 1
        if (d === 0) { i = k.index; break }
      }
      end = d === 0 ? i : text.length
    } else {
      const close = text.indexOf('</' + tag, start)
      end = close < 0 ? text.length : close
    }
    const b = { start, end, attrs: m[2] || '', openAt: m.index }
    if (tag === 'template' && !out.template) out.template = b
    else if (tag === 'script' && (!out.script || /\bsetup\b/.test(b.attrs))) out.script = { ...b, setup: /\bsetup\b/.test(b.attrs) }
    else if (tag === 'style') out.styles.push(b)
    re.lastIndex = Math.max(end, start)
  }
  return out
}

/** 위치가 어느 블록인가 — 'template' | 'script' | 'style' | null */
export function regionAt(text, pos) {
  const b = blocks(text)
  if (b.template && pos >= b.template.start && pos <= b.template.end) return 'template'
  if (b.script && pos >= b.script.start && pos <= b.script.end) return 'script'
  if (b.styles.some((s) => pos >= s.start && pos <= s.end)) return 'style'
  return null
}

/** 태그 속성 덩어리 → { 이름: 값 | true } — 이름은 쓴 그대로(:columns · @row-selected · v-model:value · date-type) */
export function readAttrs(src) {
  const out = {}
  const re = /([^\s=/>"']+)(?:\s*=\s*("([^"]*)"?|'([^']*)'?|[^\s>]+))?/g
  let m
  while ((m = re.exec(src))) {
    const v = m[3] ?? m[4] ?? (m[2] ? m[2] : true)
    out[m[1]] = v
  }
  return out
}

/** < 다음부터 태그 끝(> 또는 />) — { end, selfClose } 또는 null(아직 안 닫힘) */
function scanTagEnd(text, from) {
  let q = null
  for (let k = from; k < text.length; k++) {
    const ch = text[k]
    if (q) { if (ch === q) q = null; continue }
    if (ch === '"' || ch === "'") { q = ch; continue }
    if (ch === '>') return { end: k, selfClose: text[k - 1] === '/' }
  }
  return null
}

/** 템플릿의 컴포넌트 태그 트리 — [{ name, attrs, line, endLine, children }] */
export function outline(text) {
  const b = blocks(text)
  if (!b.template) return []
  const starts = lineStarts(text)
  const root = { children: [] }
  const stack = [root]
  let i = b.template.start
  const stop = b.template.end
  while (i < stop) {
    if (text.startsWith('<!--', i)) { const n = text.indexOf('-->', i + 4); i = n < 0 ? stop : n + 3; continue }
    if (text[i] === '<') {
      if (text[i + 1] === '/') {
        const m = COMP_AT.exec(text.slice(i + 2, i + 120))
        if (m) {
          for (let s = stack.length - 1; s > 0; s--) {
            if (stack[s].name === m[0]) { stack[s].endLine = lineOf(starts, i); stack.length = s; break }
          }
          i += 2 + m[0].length; continue
        }
      } else {
        const m = COMP_AT.exec(text.slice(i + 1, i + 120))
        if (m) {
          const end = scanTagEnd(text, i + 1 + m[0].length)
          if (!end) break
          const node = {
            name: m[0],
            attrs: readAttrs(text.slice(i + 1 + m[0].length, end.selfClose ? end.end - 1 : end.end)),
            line: lineOf(starts, i),
            endLine: lineOf(starts, end.end),
            children: [],
          }
          stack[stack.length - 1].children.push(node)
          if (!end.selfClose) stack.push(node)
          i = end.end + 1; continue
        }
      }
    }
    i++
  }
  const last = lineOf(starts, stop)
  for (let s = stack.length - 1; s > 0; s--) if (!stack[s].endLine || stack[s].endLine < stack[s].line) stack[s].endLine = last
  return root.children
}

/** 줄을 품은 가장 안쪽 노드 */
export function nodeAtLine(nodes, line) {
  for (const n of nodes) {
    if (line >= n.line && line <= n.endLine) return nodeAtLine(n.children, line) || n
  }
  return null
}

/** ref="grid" → { grid: 'MocaVueGrid' } (스크립트의 grid.value. 에서 그 컴포넌트 메서드만 내려고) */
export function refMap(nodes, out = {}) {
  for (const n of nodes) {
    const r = n.attrs.ref
    if (typeof r === 'string' && /^[\w$]+$/.test(r)) out[r] = n.name
    refMap(n.children, out)
  }
  return out
}

/**
 * 커서 앞 글자로 문맥을 읽는다 — 템플릿의 열린 컴포넌트 태그 안이면
 *   { tag, typed, prefix, inValue, atNameStart, present }
 * typed = 지금 치고 있는 속성 이름 조각(앞 기호 뺀 것), prefix = ':' | '@' | 'v-model:' | '',
 * present = 이미 쓴 속성들(쓴 그대로)
 */
export function tagContext(before) {
  const from = Math.max(0, before.length - 4000)
  const re = /<([A-Z][\w$]*(?:\.[\w$]+)*|moca-vue-[\w-]+)/g
  re.lastIndex = from
  let m, last = null
  while ((m = re.exec(before))) last = m
  if (!last) return null
  const bodyStart = last.index + last[0].length
  if (scanTagEnd(before, bodyStart)) return null // 이미 닫힌 태그
  const body = before.slice(bodyStart)
  let q = null
  for (let k = 0; k < body.length; k++) {
    const ch = body[k]
    if (q) { if (ch === q) q = null; continue }
    if (ch === '"' || ch === "'") q = ch
  }
  const f = /(^|\s)(v-model:|v-bind:|v-on:|[:@#])?([\w-]*)$/.exec(body)
  const present = Object.keys(readAttrs(body))
  return {
    tag: last[1],
    prefix: f ? f[2] || '' : '',
    typed: f ? f[3] : '',
    inValue: q !== null,
    atNameStart: !!f,
    present,
  }
}
