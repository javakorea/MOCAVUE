/*
 * 설계 데이터 → MOCA Vue 화면 .vue (SFC · <script setup>)
 * 골격은 src/screens/UserList.vue 와 같은 표준 그대로다(예외 없음):
 *   <div 100%·padding 12> <MocaVueLayout layout=…> <ComTitle …/> …블록… </MocaVueLayout> (떠 있는 버튼) </div>
 * 제목줄이 맨 위에 없으면 넣는다. 떠 있는 버튼은 칸을 차지하지 않으므로 레이아웃 밖에 둔다.
 * 설계 데이터 모양은 React 판(Puck)과 같아서 같은 설계로 두 판의 화면을 만들 수 있다.
 */
import { layoutOf, isFloating } from './layoutTokens.js'

const q = (s) => "'" + String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
// 템플릿 속성 값 — 큰따옴표 안
const attrStr = (s) => '"' + String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"'
// 템플릿 글자 — 꺾쇠·& 는 바꾸고 {{ }} 는 v-pre 로 막는다
const html = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ident = (s) => (/^[A-Za-z_$][\w$]*$/.test(s) ? s : q(s))
const member = (obj, key) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `${obj}.${key}` : `${obj}[${q(key)}]`)

/** 슬롯 안까지 모든 블록을 순서대로 */
function walk(items, fn) {
  for (const it of items || []) {
    fn(it)
    if (it.type === 'Split') walk(it.props.items, fn)
  }
}

export function generateScreen(data, { name, title }) {
  const content = JSON.parse(JSON.stringify(data?.content || []))
  // 제목줄은 맨 위에 하나 — 표준 골격(빠지면 그 화면만 제목·경로가 없다)
  if (!content.some((c) => c.type === 'Title')) content.unshift({ type: 'Title', props: {} })

  const prefix = name.replace(/[A-Z]/g, (c, i) => (i ? '-' : '') + c.toLowerCase())
  const imports = new Map() // 패키지 → Set(이름)
  const addImport = (pkg, n) => { if (!imports.has(pkg)) imports.set(pkg, new Set()); imports.get(pkg).add(n) }
  const vueApi = new Set()
  addImport('@teammoca/vue-layout', 'MocaVueLayout')

  // ── 검색조건 · 그리드 모으기 ──
  const conds = []
  const grids = []
  walk(content, (it) => {
    if (it.type === 'SearchBox') for (const c of it.props.items || []) if (c.key && !conds.some((x) => x.key === c.key)) conds.push(c)
    if (it.type === 'Grid') { it._n = grids.length + 1; grids.push(it) }
  })
  const hasSearch = conds.length > 0
  const fabs = []
  walk(content, (it) => { if (isFloating(it)) fabs.push(it) })

  const top = []   // 상수(컬럼·고르기 목록)
  const body = []  // 상태·조회
  if (hasSearch) {
    vueApi.add('reactive')
    const init = '{ ' + conds.map((c) => `${ident(c.key)}: ''`).join(', ') + ' }'
    body.push(`// 검색조건 — 입력은 cond, [조회]를 누르면 params 로 옮겨 그 값으로 다시 조회한다`)
    body.push(`const cond = reactive(${init})`)
    body.push(`const params = reactive(${init})`)
    body.push(`const fnSearch = () => Object.assign(params, cond)`)
    for (const c of conds) {
      if (c.kind !== 'combo') continue
      const list = String(c.codes || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
        const [cd, nm] = s.split(':')
        return `{ cd: ${q(cd.trim())}, nm: ${q((nm ?? cd).trim())} }`
      })
      top.push(`const ${c.key}_LIST = [${list.join(', ')}]`)
    }
  }
  const reloads = []
  for (const g of grids) {
    const n = g._n
    const cols = (g.props.columns || []).map((c) => {
      const parts = [`key: ${q(c.key || 'COL')}`, `title: ${q(c.title || c.key || '')}`]
      if (c.width) parts.push(`width: ${Number(c.width)}`)
      if (c.align && c.align !== 'left') parts.push(`align: ${q(c.align)}`)
      return `  { ${parts.join(', ')} },`
    })
    top.push(`const columns${n} = [\n${cols.join('\n')}\n]`)
    addImport('@teammoca/vue-grid', 'MocaVueGrid')
    if (g.props.queryId) {
      addImport('@teammoca/vue-tran', 'useSelect')
      vueApi.add('computed')
      // useSelect 가 돌려주는 값은 ref 다 — 템플릿에서 풀리게 맨 위 이름으로 꺼낸다
      body.push(`const { rows: rows${n}, loading: loading${n}, error: error${n}, reload: reload${n} } = useSelect(${q(g.props.queryId)}${hasSearch ? ', params' : ''})`)
      body.push(`const label${n} = computed(() => ${q(g.props.label || '')} + (loading${n}.value ? ' (조회중…)' : error${n}.value ? \` (실패: \${error${n}.value.message})\` : ''))`)
      reloads.push(`reload${n}`)
    }
  }
  addImport('./com/ComTitle.vue', 'default:ComTitle')
  if (fabs.length) { addImport('@teammoca/vue-floating-button', 'MocaVueFloatingButton'); addImport('@teammoca/vue-msgbox', 'msgbox') }

  // ── 템플릿 ──
  const out = []
  const pad = (d) => '  '.repeat(d)
  const emit = (it, d) => {
    const P = it.props || {}
    switch (it.type) {
      case 'Title': {
        const r = reloads.length === 1 ? ` @refresh="${reloads[0]}"` : reloads.length > 1 ? ` @refresh="() => { ${reloads.map((x) => x + '()').join('; ')} }"` : ''
        out.push(`${pad(d)}<ComTitle :menu="menuInfo"${r} />`)
        break
      }
      case 'SearchBox': {
        out.push(`${pad(d)}<div class="${prefix}-search">`)
        for (const c of P.items || []) {
          if (!c.key) continue
          const m = member('cond', c.key)
          out.push(`${pad(d + 1)}<label>${html(c.label || c.key)}</label>`)
          if (c.kind === 'date') {
            addImport('@teammoca/vue-input-calendar', 'MocaVueInputCalendar')
            out.push(`${pad(d + 1)}<MocaVueInputCalendar v-model:value="${m}" display-format="####-##-##" />`)
          } else if (c.kind === 'combo') {
            addImport('@teammoca/vue-search-combo', 'MocaVueSearchCombo')
            out.push(`${pad(d + 1)}<MocaVueSearchCombo v-model:value="${m}" :list="${c.key}_LIST" :width="140" />`)
          } else {
            out.push(`${pad(d + 1)}<input v-model="${m}" @keydown.enter="fnSearch" />`)
          }
        }
        out.push(`${pad(d + 1)}<button type="button" @click="fnSearch">조회</button>`)
        out.push(`${pad(d)}</div>`)
        break
      }
      case 'Grid': {
        const n = it._n
        const attrs = P.queryId
          ? [`:label="label${n}"`, `:columns="columns${n}"`, `:data="rows${n}"`]
          : [`label=${attrStr(P.label || '')}`, `:columns="columns${n}"`, `:data="[]"`]
        if (P.search) attrs.push('search')
        if (P.sortable) attrs.push('sortable')
        if (!P.rowStatus) attrs.push(':row-status="false"', ':del-check="false"')
        out.push(`${pad(d)}<MocaVueGrid`)
        for (const a of attrs) out.push(`${pad(d + 1)}${a}`)
        out.push(`${pad(d)}/>`)
        break
      }
      case 'Split': {
        const kids = (P.items || []).filter((x) => !isFloating(x))
        out.push(`${pad(d)}<MocaVueLayout layout="${layoutOf(P.dir, P.ratio, kids)}">`)
        if (!kids.length) out.push(`${pad(d + 1)}<div />`)
        for (const k of kids) emit(k, d + 1)
        out.push(`${pad(d)}</MocaVueLayout>`)
        break
      }
      case 'Text':
        out.push(`${pad(d)}<div class="${prefix}-note" v-pre>${html(P.text)}</div>`)
        break
      case 'Fab': {
        const a = [`label=${attrStr(P.label || '')}`]
        if (P.icon) a.push(`icon=${attrStr(P.icon)}`)
        if (P.position && P.position !== 'rb') a.push(`position=${attrStr(P.position)}`)
        a.push(`@click="msgbox.alert(${html(q((P.label || '버튼') + ' — 처리를 넣습니다')).replace(/"/g, '&quot;')})"`)
        out.push(`${pad(d)}<MocaVueFloatingButton ${a.join(' ')} />`)
        break
      }
      default:
        out.push(`${pad(d)}<!-- 모르는 블록: ${html(it.type)} -->`)
    }
  }

  const main = content.filter((c) => !isFloating(c))
  out.push(`    <MocaVueLayout layout="${layoutOf('v', '', main)}">`)
  for (const it of main) emit(it, 3)
  out.push(`    </MocaVueLayout>`)
  for (const it of fabs) emit(it, 2)

  // ── 스타일(검색조건·안내문) — UserList 와 같은 꼴, 다크 테마 포함 ──
  const css = []
  if (hasSearch) {
    css.push(`.${prefix}-search { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 9px 12px; border: 1px solid #d8dee5; border-radius: 6px; font-size: 13px; }`)
    css.push(`.${prefix}-search label { color: #6b7280; }`)
    css.push(`.${prefix}-search input { padding: 5px 8px; border: 1px solid #c4ccd5; border-radius: 5px; font-size: 12px; background: transparent; color: inherit; width: 130px; }`)
    css.push(`.${prefix}-search button { padding: 5px 14px; border: 1px solid #c4ccd5; border-radius: 5px; background: transparent; color: inherit; cursor: pointer; }`)
    css.push(`:root[data-theme="dark"] .${prefix}-search { border-color: #30363d; }`)
    css.push(`:root[data-theme="dark"] .${prefix}-search input, :root[data-theme="dark"] .${prefix}-search button { border-color: #3a424b; background: #141619; }`)
  }
  let hasText = false
  walk(content, (it) => { if (it.type === 'Text') hasText = true })
  if (hasText) css.push(`.${prefix}-note { padding: 8px 12px; font-size: 13px; opacity: .8; white-space: pre-wrap; }`)

  // ── import ──
  const lines = []
  if (vueApi.size) lines.push(`import { ${[...vueApi].sort().join(', ')} } from 'vue'`)
  const order = [...imports.keys()].sort((a, b) => (a.startsWith('.') ? 1 : 0) - (b.startsWith('.') ? 1 : 0) || a.localeCompare(b))
  for (const pkg of order) {
    const names = [...imports.get(pkg)]
    const def = names.find((n) => n.startsWith('default:'))
    if (def) lines.push(`import ${def.slice(8)} from '${pkg}'`)
    const named = names.filter((n) => !n.startsWith('default:')).sort()
    if (named.length) lines.push(`import { ${named.join(', ')} } from '${pkg}'`)
  }

  return [
    '<script setup>',
    ...lines,
    '',
    `// ${title} — MOCA Vue Studio 화면 설계로 만든 화면(studio/designs/${name}.json)`,
    'defineProps({ menuInfo: Object })',
    ...(top.length ? ['', top.join('\n\n')] : []),
    ...(body.length ? ['', ...body] : []),
    '</script>',
    '',
    '<template>',
    '  <div style="height: 100%; padding: 12px; box-sizing: border-box">',
    ...out,
    '  </div>',
    '</template>',
    ...(css.length ? ['', '<style>', ...css, '</style>'] : []),
    '',
  ].join('\n')
}
