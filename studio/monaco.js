/*
 * 편집기(Monaco) 싣기 + MOCA Vue 자동완성·호버
 * Monaco 는 npm 으로 번들하지 않고 MOCA 서버에 이미 있는 사본(/vendor/monaco-editor_0.52.2/)을 AMD 로 싣는다 —
 * 운영(teammoca.co.kr)은 그 주소에 그대로 있고, 개발 서버는 tools/studio-plugin.js 가 형제 저장소의 사본을 같은 주소로 내준다.
 * (React 판과 같은 결정 — 번들하면 배포본이 수 MB 커진다)
 *
 * .vue 파일은 Monaco 의 html 언어로 연다(Monaco 에 vue 언어가 없다 — html 토크나이저가 <script>·<style> 안을 JS·CSS 로 칠한다).
 * 자동완성은 파일 안의 블록을 보고 갈린다:
 *   <template> — <Moca… 컴포넌트 · 태그 안 속성(kebab)·:바인딩·@이벤트·v-model
 *   <script>   — grid.value. 의 ref 메서드 · tran. msgbox. popup. · 공개 export 자동 import
 */
import { COMPONENTS, MODULES, EXPORTS, splitExample, findAttr } from './catalog.js'
import { blocks, outline, refMap, regionAt, tagContext } from './sfc.js'

const VS = window.location.origin + '/vendor/monaco-editor_0.52.2/min/vs'
let loading = null

export function loadMonaco() {
  if (loading) return loading
  // 이미 실린 편집기(개발 중 이 파일이 HMR 로 다시 돈 경우) — 다시 싣지 않고 공급자만 새로 건다
  if (window.monaco) { setup(window.monaco); return (loading = Promise.resolve(window.monaco)) }
  loading = new Promise((resolve, reject) => {
    window.MonacoEnvironment = {
      getWorkerUrl: () => URL.createObjectURL(new Blob([
        'self.MonacoEnvironment={baseUrl:' + JSON.stringify(VS.replace(/\/vs$/, '/')) + '};importScripts(' + JSON.stringify(VS + '/base/worker/workerMain.js') + ');',
      ], { type: 'text/javascript' })),
    }
    const s = document.createElement('script')
    s.src = VS + '/loader.js'
    s.onerror = () => reject(new Error('편집기 파일(/vendor/monaco-editor_0.52.2)을 불러오지 못했습니다'))
    s.onload = () => {
      window.require.config({ paths: { vs: VS }, 'vs/nls': { availableLanguages: { '*': 'ko' } } })
      window.require(['vs/editor/editor.main'], () => {
        setup(window.monaco)
        resolve(window.monaco)
      }, reject)
    }
    document.head.appendChild(s)
  })
  return loading
}

function md(desc, extra) {
  const { text, example } = splitExample(desc)
  let s = text
  if (example) s += '\n\n```html\n' + example + '\n```'
  if (extra) s += '\n\n' + extra
  return { value: s }
}

const isVue = (model) => /\.vue$/.test(model.uri.path)

/** 이 파일에 그 이름을 import 하는 줄을 넣는 편집 — 이미 있으면 [] (.vue 면 <script setup> 안에) */
export function importEdit(monaco, model, name) {
  const pkg = EXPORTS[name]
  if (!pkg) return []
  const text = model.getValue()
  const esc = pkg.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  const re = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${esc}['"]`)
  const m = re.exec(text)
  if (m) {
    if (m[1].split(',').map((x) => x.trim()).includes(name)) return []
    const braceStart = m.index + m[0].indexOf('{') + 1
    const at = braceStart + m[1].replace(/\s+$/, '').length
    const pos = model.getPositionAt(at)
    return [{ range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column), text: m[1].trim() ? ', ' + name : ' ' + name + ' ' }]
  }
  if (new RegExp(`\\b${name}\\b[^\\n]*from\\s*['"]`).test(text)) return []
  const line = `import { ${name} } from '${pkg}'\n`
  if (isVue(model)) {
    const b = blocks(text)
    if (!b.script) {
      // <script setup> 이 없으면 맨 위에 만든다
      return [{ range: new monaco.Range(1, 1, 1, 1), text: `<script setup>\n${line}</script>\n\n` }]
    }
    const inScript = text.slice(b.script.start, b.script.end)
    const imports = [...inScript.matchAll(/^import\b.*$/gm)]
    const at = imports.length ? b.script.start + imports[imports.length - 1].index : b.script.start
    const ln = model.getPositionAt(at).lineNumber + 1
    return [{ range: new monaco.Range(ln, 1, ln, 1), text: line }]
  }
  const imports = [...text.matchAll(/^import\b.*$/gm)]
  const ln = imports.length ? model.getPositionAt(imports[imports.length - 1].index).lineNumber + 1 : 1
  return [{ range: new monaco.Range(ln, 1, ln, 1), text: line }]
}

/* 속성을 고르면 무엇을 넣나 — 카탈로그 설명에서 꼴을 읽는다(타입 정보가 따로 없다).
   예가 name="…" → 글자 속성 / 예가 이름뿐·「true 면」 → 불리언(이름만) / 「기본 true」 → :name="false" / 그 밖 → :name="…" */
function attrForm(a, prefix) {
  if (a.event) return { text: a.name, snippet: a.name + '="$0"' }
  if (a.model) return { text: a.name, snippet: a.name + '="$0"' }
  if (prefix === ':') return { text: ':' + a.name, snippet: ':' + a.name + '="$0"' }
  const { example } = splitExample(a.desc)
  if (new RegExp('(^|\\s)' + a.name + '="').test(example)) return { text: a.name, snippet: a.name + '="$0"' }
  if (new RegExp('(^|\\s)' + a.name + '\\s*$').test(example)) return { text: a.name, snippet: a.name }
  if (/^true\s*\(기본\)|기본\s*true/.test(a.desc)) return { text: ':' + a.name, snippet: ':' + a.name + '="false"' }
  if (/^true\s*이?면|기본\s*false/.test(a.desc)) return { text: a.name, snippet: a.name }
  return { text: ':' + a.name, snippet: ':' + a.name + '="$0"' }
}

function setup(monaco) {
  // 공급자는 한 벌만 — 다시 걸 때 앞의 것을 걷는다(안 걷으면 후보가 겹쳐 나온다)
  for (const d of window.__mocaVueStudioProviders || []) d.dispose()
  const reg = (window.__mocaVueStudioProviders = [])
  const js = monaco.languages.typescript.javascriptDefaults
  js.setCompilerOptions({ target: monaco.languages.typescript.ScriptTarget.ESNext, allowJs: true, allowNonTsExtensions: true })
  // 패키지를 편집기 안에서 풀지 않으므로 「모듈을 못 찾음」 같은 뜻 검사는 끈다 — 문법 오류만 빨간 줄
  js.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false })

  const K = monaco.languages.CompletionItemKind
  const SNIP = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet

  /* 스크립트 쪽 후보 — .vue 의 <script> 안 · .js 파일 전체 */
  function scriptItems(model, position, before, range, word) {
    // ① grid.value.메서드 — 템플릿에서 ref="grid" 로 붙인 컴포넌트를 찾아 그 메서드만
    const rm = /([\w$]+)\.value\??\.([\w$]*)$/.exec(before)
    if (rm) {
      const comp = COMPONENTS[refMap(outline(model.getValue()))[rm[1]]]
      if (!comp) return []
      return comp.methods.map((m) => ({ label: m.name, kind: K.Method, detail: m.sig + ' — ' + comp.name, documentation: md(m.desc), insertText: m.name, range }))
    }
    // ② tran. · msgbox. · popup. — 함수 묶음
    const mm = /(?:^|[^\w$.])([\w$]+)\.([\w$]*)$/.exec(before)
    if (mm && MODULES[mm[1]]) {
      return MODULES[mm[1]].methods.map((m) => ({ label: m.name, kind: K.Function, detail: m.sig, documentation: md(m.desc), insertText: m.name, range }))
    }
    // ③ 그 밖 — import 안 된 공개 export 이름(useSelect·msgbox 등)
    if (word.word && /^[a-zA-Z]/.test(word.word)) {
      return Object.keys(EXPORTS).filter((n) => n.toLowerCase().startsWith(word.word.toLowerCase())).map((n) => ({
        label: n, kind: COMPONENTS[n] ? K.Class : K.Function, detail: EXPORTS[n] + ' (자동 import)',
        documentation: md((COMPONENTS[n] || MODULES[n] || {}).desc || ''),
        insertText: n, range, additionalTextEdits: importEdit(monaco, model, n),
      }))
    }
    return []
  }

  /* 템플릿 쪽 후보 */
  function templateItems(model, position, before, range) {
    // ① <Moca… — 컴포넌트 이름(고르면 <script setup> 에 import 도 넣는다)
    if (/<([A-Z][\w$]*)?$/.test(before)) {
      return Object.values(COMPONENTS).map((c) => ({
        label: c.name, kind: K.Class, detail: c.pkg, documentation: md(c.desc),
        insertText: c.name, range, sortText: '0' + c.name,
        additionalTextEdits: importEdit(monaco, model, c.name),
      }))
    }
    // ② 열린 컴포넌트 태그 안 — 속성·이벤트(이미 쓴 것은 빼고)
    const ctx = tagContext(before)
    if (!ctx || ctx.inValue || !ctx.atNameStart) return []
    const comp = COMPONENTS[ctx.tag] || COMPONENTS[ctx.tag.replace(/(^|-)([a-z])/g, (m, a, c) => c.toUpperCase())]
    if (!comp) return []
    const used = new Set(ctx.present.map((p) => findAttr(comp, p)?.name).filter(Boolean))
    // 앞 기호(: @ v-model:)를 쳤으면 그 기호부터 바꿔 쓴다 — 기호가 없으면 낱말만
    const preLen = ctx.prefix.length
    const r = preLen ? { ...range, startColumn: position.column - ctx.typed.length - preLen } : range
    return comp.attrs
      .filter((a) => (ctx.prefix === '@' || ctx.prefix === 'v-on:') ? a.event : ctx.prefix === 'v-model:' ? a.model : (ctx.prefix === ':' || ctx.prefix === 'v-bind:') ? (!a.event && !a.model) : true)
      .filter((a) => !used.has(a.name) || a.name.replace(/^@|^v-model:/, '') === ctx.typed)
      .map((a, i) => {
        const f = attrForm(a, ctx.prefix === 'v-bind:' ? ':' : ctx.prefix)
        const filter = preLen ? ctx.prefix + a.name.replace(/^@|^v-model:/, '') : a.name.replace(/^@|^v-model:/, '')
        return {
          label: f.text,
          kind: a.event ? K.Event : K.Property,
          detail: (a.event ? '이벤트 · ' : a.model ? 'v-model · ' : '속성 · ') + comp.name,
          documentation: md(a.desc),
          insertText: preLen && ctx.prefix === 'v-bind:' ? f.snippet.replace(/^:/, 'v-bind:') : f.snippet,
          insertTextRules: SNIP,
          filterText: filter,
          range: r,
          sortText: (a.event ? '2' : a.model ? '1' : '0') + String(i).padStart(3, '0'),
        }
      })
  }

  const provider = {
    triggerCharacters: ['<', ' ', '.', ':', '@'],
    provideCompletionItems(model, position) {
      const isV = isVue(model)
      if (model.getLanguageId() === 'html' && !isV) return { suggestions: [] }
      const before = model.getValueInRange({ startLineNumber: Math.max(1, position.lineNumber - 200), startColumn: 1, endLineNumber: position.lineNumber, endColumn: position.column })
      const word = model.getWordUntilPosition(position)
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn }
      if (!isV) return { suggestions: scriptItems(model, position, before, range, word) }
      const region = regionAt(model.getValue(), model.getOffsetAt(position))
      if (region === 'template') return { suggestions: templateItems(model, position, before, range) }
      if (region === 'script') return { suggestions: scriptItems(model, position, before, range, word) }
      return { suggestions: [] }
    },
  }
  reg.push(monaco.languages.registerCompletionItemProvider('html', provider))
  reg.push(monaco.languages.registerCompletionItemProvider('javascript', provider))

  const hover = {
    provideHover(model, position) {
      if (model.getLanguageId() === 'html' && !isVue(model)) return null
      // 속성 이름은 : @ - 가 섞이므로 낱말을 직접 넓혀 잡는다
      const lineText = model.getLineContent(position.lineNumber)
      const col = position.column - 1
      let s = col, e = col
      while (s > 0 && /[\w$:@.-]/.test(lineText[s - 1])) s--
      while (e < lineText.length && /[\w$-]/.test(lineText[e])) e++
      const raw = lineText.slice(s, e).replace(/^\.+/, '')
      if (!raw) return null
      const range = new monaco.Range(position.lineNumber, s + 1, position.lineNumber, e + 1)
      const bare = raw.split('.').pop()
      const c = COMPONENTS[raw] || MODULES[raw] || COMPONENTS[bare]
      if (c && /^[A-Za-z]/.test(raw)) return { range, contents: [{ value: `**${c.name}** — \`${c.pkg}\`` }, md(c.desc, c.usage ? '```html\n' + c.usage + '\n```' : '')] }
      const before = model.getValueInRange({ startLineNumber: Math.max(1, position.lineNumber - 200), startColumn: 1, endLineNumber: position.lineNumber, endColumn: s + 1 })
      if (isVue(model) && regionAt(model.getValue(), model.getOffsetAt(position)) === 'template') {
        const ctx = tagContext(before)
        if (ctx && !ctx.inValue) {
          const a = findAttr(COMPONENTS[ctx.tag], raw)
          if (a) return { range, contents: [{ value: `**${a.name}** — ${ctx.tag} ${a.event ? '이벤트' : a.model ? 'v-model' : '속성'}` }, md(a.desc)] }
        }
        return null
      }
      // 스크립트 — 모듈·ref 메서드 위
      const pre = lineText.slice(0, s)
      const parts = raw.split('.')
      const mname = parts.pop()
      const owner = parts.length ? parts.join('.') + '.' : ''
      const ctxText = pre + owner
      const mm = /([\w$]+)\.$/.exec(ctxText)
      if (mm && MODULES[mm[1]]) {
        const m = MODULES[mm[1]].methods.find((x) => x.name === mname)
        if (m) return { range, contents: [{ value: '`' + m.sig + '`' }, md(m.desc)] }
      }
      const rm = /([\w$]+)\.value\??\.$/.exec(ctxText)
      if (rm) {
        const comp = COMPONENTS[refMap(outline(model.getValue()))[rm[1]]]
        const m = comp?.methods.find((x) => x.name === mname)
        if (m) return { range, contents: [{ value: '`' + m.sig + '` — ' + comp.name }, md(m.desc)] }
      }
      return null
    },
  }
  reg.push(monaco.languages.registerHoverProvider('html', hover))
  reg.push(monaco.languages.registerHoverProvider('javascript', hover))
}

export function langOf(path) {
  if (/\.vue$/.test(path)) return 'html'
  if (/\.(jsx?|cjs|mjs)$/.test(path)) return 'javascript'
  if (/\.css$/.test(path)) return 'css'
  if (/\.json$/.test(path)) return 'json'
  if (/\.html?$/.test(path)) return 'html'
  if (/\.md$/.test(path)) return 'markdown'
  return 'plaintext'
}
/** 사람에게 보일 언어 이름 */
export const langLabel = (path) => (/\.vue$/.test(path) ? 'vue' : langOf(path))
