<script setup>
import { computed, h, isVNode, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, toRaw, useSlots, watch } from 'vue'
import { buildXlsx, download } from './excel'
import GridEditor from './GridEditor.vue'
import GridFilterPanel from './GridFilterPanel.vue'
import iconExcel from './assets/icon_excel.svg'
import iconRowStatus from './assets/icon_row_status.svg'
import iconRowNum from './assets/icon_row_num.svg'
import iconGridFull from './assets/icon_grid_full.svg'
import iconGridReduce from './assets/icon_grid_reduce.svg'
import './MocaVueGrid.css'

// MOCA Vue Grid — 표시 + 가상 스크롤 + 컬럼 리사이징 + 특수컬럼 + 툴바/전체화면
// (React 판 MocaReactGrid 이식 — 속성 이름·동작·CSS class 가 같다. 설계 설명은 React 판 머리 주석이 원본)
//
// 가상 스크롤 (MOCA grid.js .moca_scrollY_type1 방식 — "전용 스크롤바"):
//   콘텐츠는 세로로 네이티브 스크롤하지 않는다. 오른쪽 전용 스크롤바 안의 빈 스페이서(행높이×전체행수)가
//   스크롤바 비율을 만들고, scrollTop 이 바뀌면 "어느 행부터 그릴지"만 다시 계산해 행 내용을 갈아끼운다.
//   Vue 는 반응형 갱신을 마이크로태스크에서 끝내므로 페인트 전에 행 교체가 끝난다(React 판의 flushSync 자리).
//
// 특수컬럼 : [0] 행상태(_status C/U/D) [1] 행번호 [2] 삭제체크 — 기본 켜짐, prop 으로 끈다.
// 트리 컬럼 : 컬럼 cellType:'tree' + levelKey/labelKey (데이터는 PATH 정렬된 평면 배열).
// 소계/합계 : 컬럼 calc('sum'|'count'|'avg'|'min'|'max') + subtotal(그룹 컬럼) + total('bottom'|'top'|false).
// 세로 병합 : 컬럼 merge:true.  정렬·필터 : sortable / filterable (그리드 또는 컬럼).
// 셀 편집   : editable(그리드·컬럼, 함수 가능) + editType text|number|select|checkbox|date. 행 객체를 그 자리에서 고치고
//            _status 를 맞춘다(MOCA 와 같다). 화면에는 cellEdit 이벤트로 알린다.
// 셀 그리기 : 컬럼 render:(value,row,rowIndex) => VNode|문자열 (React 판의 ReactNode 자리 — h() 로 만든다)
//            또는 스코프 슬롯 #cell-<컬럼key>="{ value, row, rowIndex }" (Vue 판 추가).
// 다단 헤더 : columns 에 { title, children:[…] } 묶음. 본문 가로 병합은 컬럼 colSpan:(row,rowIndex)=>n.
// 엑셀      : excel(true|파일이름) → 툴바 버튼. ref.exportExcel(파일이름) 로도 부른다.
//
// ★ data 계약 — data 는 화면의 소유물이고 그리드는 손대지 않는다(편집 반영만 행 객체를 그 자리에서 고친다).
//   재조회는 **배열을 통째로 갈아끼운다**(rows.value = list). 같은 배열에 push 해도 그리드는 모른다(React 판과 같은 계약).
//   대용량은 shallowRef 나 markRaw 배열로 넘기는 것이 좋다 — 그리드는 내부에서 toRaw 로 읽는다.
//
// emits (React 판 onRowSelected / onCellEdit — @row-selected · @cell-edit)
//   rowSelected(row, rowIndex)            : rowIndex 는 data 기준 원본 인덱스
//   cellEdit(row, rowIndex, key, value, old)
// ref (defineExpose) : exportExcel(name?) · getChangedRows() · stopEdit()

const props = defineProps({
  columns: { type: Array, required: true },
  data: { type: Array, default: () => [] },
  rowHeight: { type: Number, default: 26 },
  height: [Number, String],
  overscan: { type: Number, default: 3 },
  statusBar: { type: Boolean, default: true },
  countUnit: { type: String, default: '건' }, // 바닥 건수 단위(「총 n명」 등)
  rowStatus: { type: Boolean, default: true },
  rowNum: { type: Boolean, default: true },
  delCheck: { type: Boolean, default: true },
  label: [String, Number],
  fullScreen: { type: Boolean, default: true },
  rowHeightSelect: { type: [Boolean, Array], default: false },
  search: { type: Boolean, default: false },
  subtotal: String,
  total: { type: [Boolean, String], default: true },
  subtotalLabel: { type: String, default: '소계' },
  totalLabel: { type: String, default: '합 계' },
  sortable: { type: Boolean, default: false },
  filterable: { type: Boolean, default: false },
  filterDistinctLimit: { type: Number, default: 1000 },
  editable: { type: [Boolean, Function], default: false },
  selectedIndex: { type: Number, default: undefined }, // 선택 행을 바깥에서 정한다(원본 인덱스, 음수·null = 없음)
  excel: { type: [Boolean, String], default: false },
})
const emit = defineEmits(['rowSelected', 'cellEdit'])
const slots = useSlots()

const MIN_COL_WIDTH = 40 // 컬럼 최소 폭(px)
const HEADER_H = 32 // 헤더 높이(px) — CSS .mrg-hcell height 와 반드시 같은 값 유지
const CALC_OPS = { sum: 1, count: 1, avg: 1, min: 1, max: 1 }
const ALIGN = { left: 'flex-start', center: 'center', right: 'flex-end' }

/* columns 를 펼친다 — 묶음({ title, children }) 은 머리글에만 쓰이고, 실제 칸은 맨 아래 잎들이다 */
function flattenColumns(cols) {
  const leaves = [], depth = [], groups = []
  const walk = (list, d) => {
    for (const c of list ?? []) {
      if (Array.isArray(c.children) && c.children.length) {
        const g = { title: c.title, depth: d, first: leaves.length, last: -1, align: c.align }
        groups.push(g)
        walk(c.children, d + 1)
        g.last = leaves.length - 1
        if (g.last < g.first) groups.pop() // 잎이 없는 묶음은 버린다
      } else {
        leaves.push(c)
        depth.push(d)
      }
    }
  }
  walk(cols, 0)
  const levels = 1 + depth.reduce((m, d) => Math.max(m, d), 0)
  return { leaves, depth, groups, levels }
}

const colTree = computed(() => flattenColumns(props.columns))
const columns = computed(() => colTree.value.leaves)
const headerH = computed(() => HEADER_H * colTree.value.levels)
const raw = computed(() => toRaw(props.data) ?? []) // 이하 계산은 원본 배열로 — 10만 행 프록시 접근 비용을 피한다

// 편집 — edit 는 지금 고치는 칸 { src, key }. rev 는 행을 그 자리에서 고친 횟수(보기·집계를 다시 계산시키는 신호)
const edit = ref(null)
const rev = ref(0)
let origMap = new WeakMap() // 행 → { key: 처음 값 } — 원래대로 돌아오면 'U' 를 뗀다
const rootRef = ref(null)
const bodyRef = ref(null)
const headerRef = ref(null)
const vscrollRef = ref(null)
const thumbRef = ref(null)
const scrollTop = ref(0)

// 터치 기기 여부 — 화면 폭이 아니라 입력 방식((pointer: coarse))이 기준
const touchMq = typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)') : null
const isTouch = ref(!!touchMq?.matches)
const onTouchMq = () => { isTouch.value = touchMq.matches }

const isFull = ref(false) // 전체화면 — 그리드 루트를 fixed 오버레이로 확장 (MOCA _fullScreenGrid)
const rowHSel = ref(null) // 행높이 셀렉트 선택값 — null 이면 rowHeight prop
const rowH = computed(() => rowHSel.value ?? props.rowHeight)

const delChecked = shallowRef(new Set()) // 삭제체크 — 원본 인덱스 Set
const selectedIdx = ref(null) // 선택행 — 원본 인덱스
const selIdx = computed(() => (props.selectedIndex === undefined
  ? selectedIdx.value
  : (props.selectedIndex == null || props.selectedIndex < 0 ? null : props.selectedIndex)))

const findQ = ref('') // 찾기 입력값
const findState = shallowRef(null) // 마지막 실행 결과 { q, matches, pos }
const collapsedSet = shallowRef(new Set()) // 트리 접힘 — 접힌 부모 노드의 원본 인덱스
const sortState = ref(null) // { key, dir } | null
const filterState = shallowRef(null) // { [컬럼key]: Set<표시문자열> } | null
const filterOpen = ref(null) // { key, left, top|bottom, maxH }

// 데이터가 바뀌면(재조회) 선택·찾기·접힘·체크·정렬·필터·편집을 푼다 — MOCA drawGrid 와 같다
watch(() => props.data, () => {
  selectedIdx.value = null
  findState.value = null
  collapsedSet.value = new Set()
  delChecked.value = new Set()
  sortState.value = null
  filterState.value = null
  filterOpen.value = null
  edit.value = null
  origMap = new WeakMap()
})

/* ── 보기(view) 계산 — 필터 → 정렬 순. src 는 "표시 i 번째 행이 data 의 몇 번째인가" ── */
const fkey = (v) => (v == null ? '' : String(v))
const treeCol = computed(() => columns.value.find((c) => c.cellType === 'tree'))
const view = computed(() => {
  void rev.value // 행을 그 자리에서 고친 신호
  const data = raw.value
  if (treeCol.value || (!sortState.value && !filterState.value)) return { rows: data, src: null, srcPos: null }
  let idx = data.map((_, i) => i)
  if (filterState.value) {
    for (const [k, set] of Object.entries(filterState.value)) idx = idx.filter((i) => set.has(fkey(data[i][k])))
  }
  if (sortState.value) {
    const { key, dir } = sortState.value
    const sgn = dir === 'desc' ? -1 : 1
    const empty = (v) => v == null || String(v).trim() === ''
    idx.sort((a, b) => {
      const va = data[a][key], vb = data[b][key]
      const ea = empty(va), eb = empty(vb)
      if (ea || eb) return ea && eb ? a - b : (ea ? 1 : -1) // 빈 값은 방향과 무관하게 뒤
      const na = Number(va), nb = Number(vb)
      const c = !isNaN(na) && !isNaN(nb) ? (na < nb ? -1 : na > nb ? 1 : 0)
        : String(va) < String(vb) ? -1 : String(va) > String(vb) ? 1 : 0
      return c ? c * sgn : a - b // 동률은 원본 순서 (안정)
    })
  }
  const srcPos = new Map()
  for (let i = 0; i < idx.length; i++) srcPos.set(idx[i], i)
  return { rows: idx.map((i) => data[i]), src: idx, srcPos }
})
const rows = computed(() => view.value.rows)
const srcOf = (vi) => (view.value.src ? view.value.src[vi] : vi)
const filtered = computed(() => filterState.value != null && rows.value.length !== raw.value.length)
const selPos = computed(() => {
  const s = selIdx.value
  if (s == null) return null
  const sp = view.value.srcPos
  return sp ? (sp.has(s) ? sp.get(s) : null) : s
})

/* ── 정렬 · 필터 조작 ── */
const canSort = (col) => !treeCol.value && !col.special && (col.sortable ?? props.sortable)
const canFilter = (col) => !treeCol.value && !col.special && (col.filterable ?? props.filterable)
const cycleSort = (key) => {
  const cur = sortState.value
  sortState.value = cur?.key !== key ? { key, dir: 'asc' } : cur.dir === 'asc' ? { key, dir: 'desc' } : null
  findState.value = null // 찾기 결과는 표시 위치 목록이라 순서가 바뀌면 못 쓴다
}
const sortDirOf = (key) => (sortState.value?.key === key ? sortState.value.dir : null)

// 필터 후보값 — 열려 있는 컬럼에 대해서만. 기준은 전체 data. 고유값이 상한을 넘으면 멈춘다
const filterOptions = computed(() => {
  if (!filterOpen.value) return null
  const key = filterOpen.value.key
  const map = new Map()
  for (const r of raw.value) {
    const v = fkey(r[key])
    map.set(v, (map.get(v) ?? 0) + 1)
    if (map.size > props.filterDistinctLimit) return { over: true }
  }
  return { over: false, list: [...map].map(([v, cnt]) => ({ v, cnt })) }
})
// 필터 적용 — 고른 값이 전체와 같으면 "이 컬럼 필터 해제"로 본다(MOCA _filterApply 와 동일 판정)
const applyFilter = (key, checked, allCount) => {
  const next = { ...(filterState.value ?? {}) }
  if (checked.size === 0 || checked.size === allCount) delete next[key]
  else next[key] = checked
  filterState.value = Object.keys(next).length ? next : null
  filterOpen.value = null
  findState.value = null
}
const clearFilter = (key) => {
  const cur = filterState.value
  if (cur && cur[key]) {
    const next = { ...cur }
    delete next[key]
    filterState.value = Object.keys(next).length ? next : null
  }
  findState.value = null
}
const openFilter = (e, key) => {
  if (filterOpen.value?.key === key) { filterOpen.value = null; return } // 같은 버튼 다시 = 닫기
  const cell = e.currentTarget.closest('.mrg-hcell')
  if (!cell) return
  const cr = cell.getBoundingClientRect()
  const W = 240, MIN_H = 180
  const below = window.innerHeight - cr.bottom - 8
  const above = cr.top - 8
  const up = below < MIN_H && above > below // 아래가 좁으면 위로 편다
  filterOpen.value = {
    key,
    left: Math.max(4, Math.min(cr.left, window.innerWidth - W - 4)),
    ...(up ? { bottom: window.innerHeight - cr.top, maxH: above } : { top: cr.bottom, maxH: below }),
  }
}
const filterPanelStyle = computed(() => {
  const f = filterOpen.value
  if (!f) return null
  return {
    left: `${f.left}px`,
    ...(f.top != null ? { top: `${f.top}px` } : { bottom: `${f.bottom}px` }),
    maxHeight: `${Math.max(180, Math.min(340, f.maxH))}px`,
  }
})
// 바깥클릭·Esc·스크롤이면 닫는다. 스크롤은 캡처 단계로 듣는다(가로·세로 스크롤 요소가 달라 버블링되지 않는다)
let offFilter = null
watch(filterOpen, (fo) => {
  offFilter?.()
  offFilter = null
  if (!fo) return
  const close = () => { filterOpen.value = null }
  const onKey = (ev) => { if (ev.key === 'Escape') close() }
  const onDown = (ev) => {
    const t = ev.target
    if (t?.closest?.('.mrg-fpanel') || t?.closest?.('.mrg-filter')) return
    close()
  }
  const onScroll = (ev) => { if (!ev.target?.closest?.('.mrg-fpanel')) close() }
  const root = rootRef.value
  document.addEventListener('mousedown', onDown)
  document.addEventListener('keydown', onKey)
  root?.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', close)
  offFilter = () => {
    window.removeEventListener('resize', close)
    document.removeEventListener('mousedown', onDown)
    document.removeEventListener('keydown', onKey)
    root?.removeEventListener('scroll', onScroll, true)
  }
})

// ── 트리 계산 — levels(깊이) · parents(다음 행이 더 깊으면 부모) · vis(지금 보이는 원본 인덱스) ──
const treeInfo = computed(() => {
  const tc = treeCol.value
  if (!tc) return null
  const data = raw.value
  const collapsed = collapsedSet.value
  const levels = data.map((r) => Math.max(1, parseInt(r[tc.levelKey], 10) || 1))
  const parents = levels.map((lv, i) => i + 1 < levels.length && levels[i + 1] > lv)
  const vis = []
  let hideUnder = null
  for (let i = 0; i < data.length; i++) {
    if (hideUnder != null && levels[i] > hideUnder) continue
    hideUnder = parents[i] && collapsed.has(i) ? levels[i] : null
    vis.push(i)
  }
  return { levels, parents, vis }
})
// 접기/펼치기 — 누른 노드 하나만 넣고 뺀다(자손의 접힘 상태 보존 — React 판과 같은 개선)
const toggleTree = (absIdx) => {
  const next = new Set(collapsedSet.value)
  if (next.has(absIdx)) next.delete(absIdx)
  else next.add(absIdx)
  collapsedSet.value = next
  findState.value = null
}

// ── 소계/합계 계산 (MOCA _applyCalc 이식) ──
const hasCalc = computed(() => columns.value.some((c) => CALC_OPS[c.calc]))
const aggInfo = computed(() => {
  void rev.value
  const rs = rows.value
  const cols = columns.value
  if (treeCol.value || !hasCalc.value || rs.length === 0) return null // 트리와 집계는 동시 사용 불가
  const calcCols = cols.filter((c) => CALC_OPS[c.calc])
  const newSums = () => {
    const s = {}
    for (const c of calcCols) s[c.key] = { sum: 0, ncnt: 0, cnt: 0, min: null, max: null }
    return s
  }
  const less = (a, b) => {
    const na = Number(a), nb = Number(b)
    if (!isNaN(na) && !isNaN(nb)) return na < nb
    return String(a) < String(b)
  }
  const add = (s, row) => {
    for (const c of calcCols) {
      const rv = row[c.key]
      if (rv == null || String(rv).trim() === '') continue // 빈 값은 어떤 연산에도 안 센다
      const a = s[c.key]
      a.cnt++
      const v = Number(rv)
      if (!isNaN(v)) { a.sum += v; a.ncnt++ }
      if (a.min == null || less(rv, a.min)) a.min = rv
      if (a.max == null || less(a.max, rv)) a.max = rv
    }
  }
  const calcValue = (a, op) => {
    if (op === 'sum') return a.sum
    if (op === 'count') return a.cnt
    if (op === 'avg') return a.ncnt ? Math.round((a.sum / a.ncnt) * 100) / 100 : ''
    if (op === 'min') return a.min ?? ''
    return a.max ?? ''
  }
  const groupKey = props.subtotal && cols.some((c) => c.key === props.subtotal) ? props.subtotal : null
  if (props.subtotal && !groupKey) console.warn(`MocaVueGrid: subtotal="${props.subtotal}" 에 해당하는 컬럼이 없습니다 — 소계를 건너뜁니다.`)
  const labelKey = groupKey ?? cols[0].key
  const mkRow = (kind, lbl, sums) => {
    const row = {}
    for (const c of calcCols) row[c.key] = calcValue(sums[c.key], c.calc)
    row[labelKey] = lbl
    return { agg: kind, row }
  }
  const totalSums = newSums()
  for (const r of rs) add(totalSums, r)

  // 소계 — 그룹값의 인접 런 단위. 런 수 > 고유값 수면 그룹이 흩어진 상태 → 생략(MOCA 동일)
  let items = null
  if (groupKey) {
    const runs = []
    const distinct = new Set()
    let cur = null
    for (let i = 0; i < rs.length; i++) {
      const gv = rs[i][groupKey]
      distinct.add(String(gv))
      if (!cur || cur.val !== gv) {
        cur = { val: gv, idxs: [], sums: newSums() }
        runs.push(cur)
      }
      cur.idxs.push(i)
      add(cur.sums, rs[i])
    }
    if (runs.length <= distinct.size) {
      items = []
      for (const run of runs) {
        for (const i of run.idxs) items.push({ absIdx: i })
        items.push(mkRow('subtotal', `${run.val ?? ''} ${props.subtotalLabel}`.trim(), run.sums))
      }
    }
  }
  if (!items) items = rs.map((_, i) => ({ absIdx: i }))
  const totalRow = props.total === false ? null : mkRow('total', props.totalLabel, totalSums)
  return { items, totalRow, totalPos: props.total === 'top' ? 'top' : 'bottom', labelKey }
})

/* 선택은 원본 인덱스로 들고, 이벤트에도 원본 인덱스를 준다 */
const selectRow = (vi) => {
  const src = srcOf(vi)
  selectedIdx.value = src
  emit('rowSelected', rows.value[vi], src)
}

// 특수컬럼 정의 — MOCA _injectAutoCols 와 동일한 순서/폭: [상태 22px][행번호 28px][삭제선택 26px]
const specialCols = computed(() => {
  const s = []
  if (props.rowStatus) s.push({ key: '_status', special: 'status', width: 22 })
  if (props.rowNum) s.push({ key: '_rownum', special: 'rownum', width: 28 })
  if (props.delCheck) s.push({ key: '_delchk', special: 'delcheck', width: 26 })
  return s
})
const allCols = computed(() => [...specialCols.value, ...columns.value])

const viewportH = ref(0) // 실측 — ResizeObserver 가 갱신
const colWidths = shallowRef(null) // 컬럼 폭(px 배열, allCols 순서). null 이면 아직 미실측
const resized = new Set() // 사용자가 직접 드래그한 컬럼 인덱스
const flexIdx = computed(() => allCols.value.reduce((acc, col, i) => (col.width ? acc : [...acc, i]), []))
// 컬럼 구성이 바뀌면 폭을 다시 잰다
watch(() => allCols.value.map((c) => `${c.key}:${c.width ?? ''}`).join('|'), () => {
  colWidths.value = null
  resized.clear()
})

// 그리드 폭이 바뀌면 유동 컬럼에 남는 폭을 다시 나눈다(넓힐 때만 — 좁아지면 가로 스크롤)
const refitWidths = (availW) => {
  if (availW <= 0) return
  const ws = colWidths.value
  if (!ws) return
  const flex = flexIdx.value.filter((i) => !resized.has(i))
  if (flex.length === 0) return
  if (ws.some((w) => w <= 0)) return // 0 이 섞이면 아직 못 잰 것 — 다시 잴 때까지 손대지 않는다
  const fixed = ws.reduce((a, w, i) => (flex.includes(i) ? a : a + w), 0)
  const room = availW - fixed
  if (room <= flex.reduce((a, i) => a + ws[i], 0)) return
  const each = Math.max(MIN_COL_WIDTH, Math.floor(room / flex.length))
  const rest = availW - fixed - each * flex.length
  const next = ws.map((w, i) => (flex.includes(i) ? each : w))
  if (rest > 0) next[flex[flex.length - 1]] += rest
  if (!next.every((w, i) => w === ws[i])) colWidths.value = next
}
// 컬럼 폭 실측 — 헤더 셀의 실제 폭을 그대로 px 로 굳힌다. 크기가 0 이면(숨은 MDI 탭 등) 굳히지 않는다
const measureCols = () => {
  const head = headerRef.value
  if (!head) return
  const measured = Array.from(head.querySelectorAll('.mrg-hcell'), (c) => Math.round(c.getBoundingClientRect().width))
  if (!measured.length || !measured.some((w) => w > 0)) return
  colWidths.value = measured
}
const fitPass = () => {
  if (!bodyRef.value) return
  if (colWidths.value) refitWidths(bodyRef.value.clientWidth)
  else measureCols()
}

let ro = null
const onWheel = (e) => {
  const vs = vscrollRef.value
  if (!vs) return
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) bodyRef.value.scrollLeft += e.deltaX // 가로 휠은 본문 가로 스크롤로
  else vs.scrollTop += e.deltaMode === 1 ? e.deltaY * rowH.value : e.deltaY
  e.preventDefault()
}
onMounted(() => {
  touchMq?.addEventListener('change', onTouchMq)
  viewportH.value = bodyRef.value.clientHeight
  measureCols()
  // 높이는 그릴 행 수, 폭은 유동 컬럼 재배분 — 둘 다 자기 크기 변화로 따라간다
  ro = new ResizeObserver(([entry]) => {
    viewportH.value = entry.contentRect.height
    if (colWidths.value) refitWidths(Math.round(entry.contentRect.width))
    else measureCols()
  })
  ro.observe(bodyRef.value)
  // 휠 → 전용 스크롤바로 전달. preventDefault 가 필요해 passive:false 네이티브 리스너로 건다
  bodyRef.value.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('resize', onWinResize)
})
// 폭 보정 세 번째 경로 — window resize(레이아웃 setRatio·MDI 분할이 쏜다). React 판은 부모 재렌더가 자식을 다시
// 그려 보정했지만 Vue 는 자식을 다시 그리지 않으므로, 크기가 바뀌었다는 신호를 직접 듣는다
const onWinResize = () => {
  if (!bodyRef.value) return
  viewportH.value = bodyRef.value.clientHeight
  fitPass()
}
// 폭 보정 두 번째 경로 — 렌더가 한 번이라도 돌면 여기서 잡힌다(백그라운드 탭은 RO 통지가 늦다)
onUpdated(fitPass)
onBeforeUnmount(() => {
  ro?.disconnect()
  touchMq?.removeEventListener('change', onTouchMq)
  bodyRef.value?.removeEventListener('wheel', onWheel)
  window.removeEventListener('resize', onWinResize)
  offFilter?.()
})

/* ── 터치 스크롤 (MOCA 모바일 스와이프 오버레이 이식 — React 판 주석 참조) ── */
const updateThumb = () => {
  const vs = vscrollRef.value
  const thumb = thumbRef.value
  if (!vs || !thumb) return
  const sh = vs.scrollHeight
  const ch = vs.clientHeight
  if (sh <= ch + 1) { thumb.style.opacity = '0'; thumb.style.pointerEvents = 'none'; return }
  thumb.style.pointerEvents = ''
  const thumbH = Math.max(24, (ch * ch) / sh)
  const maxTop = ch - thumbH
  const top = (vs.scrollTop / (sh - ch)) * maxTop
  thumb.style.height = `${Math.round(thumbH)}px`
  thumb.style.transform = `translateY(${Math.round(Math.min(maxTop, Math.max(0, top)))}px)`
  thumb.style.opacity = '1'
}
const handleVScroll = (e) => {
  scrollTop.value = e.currentTarget.scrollTop
  updateThumb()
}
const startThumbDrag = (e) => {
  const vs = vscrollRef.value
  const thumb = thumbRef.value
  if (!vs || !thumb) return
  const sh = vs.scrollHeight
  const ch = vs.clientHeight
  if (sh <= ch + 1) return
  e.preventDefault()
  e.stopPropagation()
  const pid = e.pointerId
  const startY = e.clientY
  const startTop = vs.scrollTop
  const ratio = (sh - ch) / Math.max(1, ch - thumb.getBoundingClientRect().height)
  thumb.classList.add('mrg-vthumb-drag')
  try { thumb.setPointerCapture(pid) } catch { /* 포인터 소멸 — window 리스너로 이어진다 */ }
  const onMove = (ev) => { if (ev.pointerId === pid) vs.scrollTop = startTop + (ev.clientY - startY) * ratio }
  const onUp = (ev) => {
    if (ev && ev.pointerId !== pid) return
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    thumb.classList.remove('mrg-vthumb-drag')
    try { thumb.releasePointerCapture(pid) } catch { /* 이미 해제됨 */ }
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}
let swipeX = null
const onOverlayTouchStart = (e) => {
  if (!isTouch.value) return
  const t = e.touches[0]
  if (!t) return
  swipeX = { x: t.clientX, y: t.clientY, left: bodyRef.value?.scrollLeft ?? 0, axis: '' }
}
const onOverlayTouchMove = (e) => {
  if (!isTouch.value) return
  const s = swipeX
  const t = e.touches[0]
  if (!s || !t || !bodyRef.value) return
  const dx = t.clientX - s.x
  const dy = t.clientY - s.y
  if (s.axis === '') {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
    s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
  }
  if (s.axis === 'x') bodyRef.value.scrollLeft = s.left - dx
}
let lastTap = null
const onOverlayClick = (e) => {
  if (!isTouch.value) return
  const vs = vscrollRef.value
  if (!vs) return
  vs.style.display = 'none'
  const target = document.elementFromPoint(e.clientX, e.clientY)
  vs.style.display = ''
  if (!target || vs.contains(target)) return
  e.stopPropagation()
  const ae = document.activeElement
  if (ae?.classList?.contains('mrg-editor') && !target.closest?.('.mrg-editing')) ae.blur()
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }))
  const now = Date.now()
  if (lastTap && lastTap.target === target && now - lastTap.t < 350) {
    target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window }))
    lastTap = null
  } else lastTap = { target, t: now }
}

/* 컬럼 폭 드래그 — Pointer Events (마우스·펜·손가락 공통). 핸들 CSS touch-action:none 과 짝이다 */
const startResize = (e, idx) => {
  if (!colWidths.value) return
  e.preventDefault()
  const handle = e.currentTarget
  const pid = e.pointerId
  const startX = e.clientX
  const startW = colWidths.value[idx]
  resized.add(idx) // 손으로 정한 폭은 이후 재배분에서 제외
  document.body.classList.add('mrg-resizing')
  try { handle.setPointerCapture(pid) } catch { /* 캡처 없이도 window 리스너로 이어진다 */ }
  const onMove = (ev) => {
    if (ev.pointerId !== pid) return
    const w = Math.max(MIN_COL_WIDTH, Math.round(startW + ev.clientX - startX))
    colWidths.value = colWidths.value.map((x, j) => (j === idx ? w : x))
  }
  const onUp = (ev) => {
    if (ev && ev.pointerId !== pid) return
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    document.body.classList.remove('mrg-resizing')
    try { handle.releasePointerCapture(pid) } catch { /* 이미 해제됨 */ }
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}

/* 삭제체크 — 원본 인덱스 Set. 전체선택은 "지금 보이는 목록 전부" */
const toggleDel = (src) => {
  const next = new Set(delChecked.value)
  if (next.has(src)) next.delete(src)
  else next.add(src)
  delChecked.value = next
}
const allDelChecked = computed(() => {
  const n = rows.value.length
  const set = delChecked.value
  if (!n) return false
  for (let i = 0; i < n; i++) if (!set.has(srcOf(i))) return false
  return true
})
const toggleDelAll = () => {
  const next = new Set(delChecked.value)
  const all = allDelChecked.value
  for (let i = 0; i < rows.value.length; i++) {
    if (all) next.delete(srcOf(i)) // 보이는 것만 해제 — 필터 밖에서 골라 둔 체크는 남긴다
    else next.add(srcOf(i))
  }
  delChecked.value = next
}

// ── 가상화 계산 ── rowAt(vi) → { row, absIdx, agg } — 집계행은 absIdx 가 null
const aggItems = computed(() => aggInfo.value?.items ?? null)
const rowCount = computed(() => (treeInfo.value ? treeInfo.value.vis.length : aggItems.value ? aggItems.value.length : rows.value.length))
const rowAt = (vi) => {
  const ti = treeInfo.value
  if (ti) {
    const a = ti.vis[vi]
    return { row: rows.value[a], absIdx: a, agg: null }
  }
  const ai = aggItems.value
  if (ai) {
    const it = ai[vi]
    return it.agg ? { row: it.row, absIdx: null, agg: it.agg } : { row: rows.value[it.absIdx], absIdx: it.absIdx, agg: null }
  }
  return { row: rows.value[vi], absIdx: vi, agg: null }
}
const totalHeight = computed(() => rowCount.value * rowH.value)
const pinH = computed(() => (aggInfo.value?.totalRow ? rowH.value : 0))
const rowAreaH = computed(() => Math.max(0, viewportH.value - headerH.value - pinH.value))
// 스크롤 오버레이(와 터치용 썸)의 세로 위치 — 높이는 rowAreaH 로 박는다(React 판 2026-11-12 수정과 같다)
const vscrollPos = computed(() => ({
  top: `${headerH.value + (pinH.value && aggInfo.value.totalPos === 'top' ? pinH.value : 0)}px`,
  bottom: 'auto',
  height: `${rowAreaH.value}px`,
}))
watch([isTouch, totalHeight, rowAreaH], () => { if (isTouch.value) nextTick(updateThumb) }, { flush: 'post' })

const startIdx = computed(() => Math.max(0, Math.floor(scrollTop.value / rowH.value) - props.overscan))
const endIdx = computed(() => Math.min(rowCount.value, Math.ceil((scrollTop.value + rowAreaH.value) / rowH.value) + props.overscan))
const viewRows = computed(() => {
  const out = []
  for (let vi = startIdx.value; vi < endIdx.value; vi++) out.push(rowAt(vi))
  return out
})
const offsetY = computed(() => startIdx.value * rowH.value - scrollTop.value)

// 찾기 실행(다음 버튼/Enter) — 새 검색어면 전체 스캔, 같으면 pos 만 전진(순환). 찾은 행은 선택 + 가운데 스크롤
const doFind = () => {
  const q = findQ.value.trim().toLowerCase()
  if (!q) return
  let st = findState.value
  if (!st || st.q !== q) {
    const matches = []
    for (let vi = 0; vi < rowCount.value; vi++) {
      const { row, absIdx } = rowAt(vi)
      if (absIdx == null) continue
      for (const col of columns.value) {
        const v = row[col.key]
        if (v != null && String(v).toLowerCase().includes(q)) { matches.push(vi); break }
      }
    }
    st = { q, matches, pos: -1 }
  }
  if (st.matches.length === 0) { findState.value = st; return }
  const pos = (st.pos + 1) % st.matches.length
  findState.value = { ...st, pos }
  const vi = st.matches[pos]
  selectRow(rowAt(vi).absIdx)
  const vs = vscrollRef.value
  if (vs) vs.scrollTop = Math.max(0, vi * rowH.value - (rowAreaH.value - rowH.value) / 2)
}
const findShown = computed(() => findState.value && findState.value.q === findQ.value.trim().toLowerCase())

/* ── 셀 편집 ── */
const editTypeOf = (col) => col.editType || 'text'
const canEdit = (col, row) => {
  if (col.special || col.cellType === 'tree') return false
  const e = col.editable ?? props.editable
  return typeof e === 'function' ? !!e(row) : !!e
}
const parseEdit = (col, rawV, old) => {
  if (editTypeOf(col) !== 'number') return rawV
  const s = String(rawV ?? '').replace(/,/g, '').trim()
  if (s === '') return ''
  const n = Number(s)
  return isNaN(n) ? old : n
}
// 값 반영 — 행 객체를 그 자리에서 고치고 행상태를 맞춘다(MOCA 와 같다)
const applyValue = (src, key, v) => {
  const row = raw.value[src]
  if (!row) return
  const old = row[key]
  if (String(old ?? '') === String(v ?? '')) return
  const o = origMap.get(row) ?? { __st: row._status ?? '' }
  if (!(key in o)) o[key] = old
  origMap.set(row, o)
  row[key] = v
  if (row._status !== 'C' && row._status !== 'D') {
    const back = Object.keys(o).every((k) => k === '__st' || String(o[k] ?? '') === String(row[k] ?? ''))
    if (back && !o.__st) delete row._status
    else row._status = back ? o.__st : 'U'
  }
  rev.value++
  emit('cellEdit', row, src, key, v, old)
}
const colByKey = (key) => columns.value.find((c) => c.key === key)
const commitEdit = (src, key, rawV) => {
  const col = colByKey(key)
  edit.value = null
  if (col) applyValue(src, key, parseEdit(col, rawV, raw.value[src]?.[key]))
}
const tabEdit = (src, key, rawV, dir) => {
  const col = colByKey(key)
  if (col) applyValue(src, key, parseEdit(col, rawV, raw.value[src]?.[key]))
  const row = raw.value[src]
  const cols = columns.value
  const i = cols.findIndex((c) => c.key === key)
  for (let j = i + dir; j >= 0 && j < cols.length; j += dir) {
    const c = cols[j]
    if (canEdit(c, row) && editTypeOf(c) !== 'checkbox') { edit.value = { src, key: c.key }; return }
  }
  edit.value = null
}
const startEdit = (vi, col) => {
  const src = srcOf(vi)
  const row = raw.value[src]
  if (!row || !canEdit(col, row) || editTypeOf(col) === 'checkbox') return
  edit.value = { src, key: col.key }
}
const checkOn = (col, v) => String(v ?? '') === String(col.trueValue ?? 'Y')
const displayOf = (col, row) => {
  const v = row[col.key]
  if (col.format) return col.format(v, row)
  if (editTypeOf(col) === 'select' && col.options) {
    const o = col.options.find((x) => String(x.cd) === String(v ?? ''))
    return o ? o.nm : v
  }
  return v
}

/* ── 엑셀 내보내기 — 지금 보이는 대로(필터·정렬·다단 헤더·병합·소계/합계) ── */
const exportExcel = (name) => {
  const leaves = columns.value
  const cols = leaves.map((c, i) => ({ c, i })).filter((x) => x.c.excel !== false)
  if (!cols.length) return
  const tree = colTree.value
  const ag = aggInfo.value
  const at = new Map(cols.map((x, j) => [x.i, j]))
  const L = tree.levels
  const out = []
  const merges = []
  for (let r = 0; r < L; r++) out.push(cols.map(() => ({ v: '', s: 1 })))
  cols.forEach((x, j) => {
    const d = tree.depth[x.i]
    out[d][j] = { v: x.c.title ?? x.c.key, s: 1 }
    if (d < L - 1) merges.push({ r1: d, c1: j, r2: L - 1, c2: j })
  })
  for (const g of tree.groups) {
    const js = []
    for (let i = g.first; i <= g.last; i++) if (at.has(i)) js.push(at.get(i))
    if (!js.length) continue
    out[g.depth][js[0]] = { v: g.title ?? '', s: 1 }
    if (js.length > 1) merges.push({ r1: g.depth, c1: js[0], r2: g.depth, c2: js[js.length - 1] })
  }
  const cellOf = (col, row, agg) => {
    let rv = row[col.key]
    if (col.cellType === 'tree' && !agg) {
      const lbl = row[col.labelKey ?? col.key]
      const lv = Math.max(1, parseInt(row[col.levelKey], 10) || 1)
      return { v: `${'    '.repeat(lv - 1)}${lbl ?? ''}`, t: 's', s: 0 }
    }
    if (agg && col.key !== ag?.labelKey && !CALC_OPS[col.calc]) rv = ''
    if (!agg && col.excelValue) rv = col.excelValue(row)
    const num = typeof rv === 'number' ? rv
      : rv != null && String(rv).trim() !== '' && (col.calc || editTypeOf(col) === 'number') && !isNaN(Number(rv)) ? Number(rv) : null
    if (num != null && isFinite(num)) {
      const int = Number.isInteger(num)
      return { v: num, t: 'n', s: agg ? (int ? 4 : 6) : (int ? 2 : 5) }
    }
    let shown = agg || col.excelValue ? rv : displayOf(col, row)
    if (shown != null && typeof shown === 'object') shown = rv // VNode 면 원래 값
    return { v: shown ?? '', t: 's', s: agg ? 3 : 0 }
  }
  const dataStart = out.length
  const kinds = []
  for (let vi = 0; vi < rowCount.value; vi++) {
    const { row, agg, absIdx } = rowAt(vi)
    const line = cols.map(() => null)
    for (let j = 0; j < cols.length; j++) {
      if (line[j]) continue
      const col = cols[j].c
      line[j] = cellOf(col, row, agg)
      const n = !agg && col.colSpan ? Math.max(1, col.colSpan(row, srcOf(absIdx)) | 0) : 1
      if (n > 1) {
        const end = Math.min(cols.length - 1, j + n - 1)
        for (let k = j + 1; k <= end; k++) line[k] = { v: '', s: line[j].s }
        merges.push({ r1: out.length, c1: j, r2: out.length, c2: end })
        j = end
      }
    }
    kinds.push(!!agg)
    out.push(line)
  }
  if (ag?.totalRow) {
    const line = cols.map((x) => cellOf(x.c, ag.totalRow.row, 'total'))
    if (ag.totalPos === 'top') { out.splice(dataStart, 0, line); kinds.unshift(true) }
    else { out.push(line); kinds.push(true) }
  }
  cols.forEach((x, j) => {
    if (!x.c.merge) return
    let s = 0
    for (let k = 1; k <= kinds.length; k++) {
      const r = dataStart + k
      const prev = out[r - 1][j]
      const same = k < kinds.length && !kinds[k] && !kinds[k - 1] && out[r][j] && prev && out[r][j].v === prev.v
      if (!same) {
        const r1 = dataStart + s, r2 = dataStart + k - 1
        if (r2 > r1 && !kinds[s]) {
          merges.push({ r1, c1: j, r2, c2: j })
          for (let q = r1 + 1; q <= r2; q++) out[q][j] = { v: '', s: out[q][j]?.s ?? 0 }
        }
        s = k
      }
    }
  })
  const widths = cols.map((x) => colWidths.value?.[specialCols.value.length + x.i] ?? x.c.width ?? 100)
  const d = new Date()
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const file = (typeof name === 'string' && name) || (typeof props.excel === 'string' && props.excel) || `${props.label || '그리드'}_${stamp}`
  download(buildXlsx({ rows: out, merges, widths, sheetName: props.label || 'Sheet1', freezeRows: L }), file)
}

// ref — 화면이 명령으로 부를 것: 엑셀 내보내기 · 고친 행 모으기(저장용) · 편집 끝내기
defineExpose({
  exportExcel,
  getChangedRows: () => raw.value.filter((r) => r._status === 'C' || r._status === 'U' || r._status === 'D'),
  stopEdit: () => { edit.value = null },
})

// 실측 전엔 props 기준(px 또는 flex 균등), 실측 후엔 고정 px
const px = (v) => (typeof v === 'number' ? `${v}px` : v)
const colStyle = (col, i) => {
  if (colWidths.value) return { width: `${colWidths.value[i]}px`, flex: 'none' }
  return col.width ? { width: px(col.width), flex: 'none' } : { flex: 1 }
}
const cellStyle = (col, ci) => {
  const st = colStyle(col, ci)
  return col.align && ALIGN[col.align] ? { ...st, justifyContent: ALIGN[col.align] } : st
}
const wideStyle = computed(() => {
  const ws = colWidths.value
  return ws ? { minWidth: `${ws.reduce((a, b) => a + b, 0)}px` } : {}
})

const rhOptions = computed(() => {
  const base = Array.isArray(props.rowHeightSelect) ? props.rowHeightSelect : [22, 26, 32, 40]
  return base.includes(rowH.value) ? base : [...base, rowH.value].sort((a, b) => a - b)
})

// 행 클립은 스크롤하지 않는다 — 칸에 포커스가 가 브라우저가 클립을 밀면 본문(.mrg-body)으로 옮긴다
const onClipScroll = (e) => {
  const el = e.currentTarget
  if (el.scrollLeft) { const x = el.scrollLeft; el.scrollLeft = 0; if (bodyRef.value) bodyRef.value.scrollLeft += x }
  if (el.scrollTop) el.scrollTop = 0
}

// 다단 헤더 — 칸은 머리글 전체 높이, 위에 묶음이 있으면 그만큼 비운 아래쪽에 제목
const headerCellStyle = (col, i) => {
  if (colTree.value.levels <= 1) return colStyle(col, i)
  const d = col.special ? 0 : colTree.value.depth[i - specialCols.value.length]
  return { ...colStyle(col, i), height: `${headerH.value}px`, paddingTop: `${d * HEADER_H}px` }
}
const groupCells = computed(() => {
  const ws = colWidths.value
  if (!ws) return []
  const sp = specialCols.value.length
  return colTree.value.groups.map((g) => {
    const a = sp + g.first, b = sp + g.last
    let left = 0, width = 0
    for (let k = 0; k < a; k++) left += ws[k]
    for (let k = a; k <= b; k++) width += ws[k]
    return { title: g.title, style: { left: `${left}px`, width: `${width}px`, top: `${g.depth * HEADER_H}px`, height: `${HEADER_H}px` } }
  })
})
const filterTitle = computed(() => (filterState.value
  ? `필터 적용 컬럼: ${Object.keys(filterState.value).map((k) => columns.value.find((c) => c.key === k)?.title ?? k).join(', ')}`
  : ''))

// 행번호 압축 표시 (MOCA _fn_display_rownum) — 폭을 넘으면 scaleX 로 가로만 압축(최대 50%)
const rownumContent = (absIdx, colW) => {
  const txt = (absIdx + 1).toLocaleString()
  const avail = colW - 4
  let need = 0
  for (const ch of txt) need += ch === ',' ? 4 : 7
  if (need <= avail) return txt
  const scale = Math.max(avail / need, 0.5)
  return h('span', { style: { display: 'inline-block', transform: `scaleX(${scale.toFixed(3)})`, transformOrigin: 'center', whiteSpace: 'nowrap' } }, txt)
}

// 트리 셀 — [조상 연속선 ×(depth-2)][├/└][+/−/•][라벨]
const treeCellContent = (row, absIdx) => {
  const tc = treeCol.value
  const lbl = row[tc.labelKey ?? tc.key]
  if (lbl == null || String(lbl).trim() === '') return null
  const { levels, parents } = treeInfo.value
  const lv = levels[absIdx]
  const isParent = parents[absIdx]
  const closed = collapsedSet.value.has(absIdx)
  const lines = []
  for (let k = 0; k < lv - 2; k++) lines.push(h('span', { key: k, class: 'mrg-tree-line' }))
  if (lv >= 2) lines.push(h('span', { key: 'c', class: isParent ? 'mrg-tree-mid' : 'mrg-tree-last' }))
  return h('span', { class: 'mrg-tree' }, [
    ...lines,
    h('span', {
      class: `mrg-tree-ico ${isParent ? (closed ? 'mrg-tree-plus' : 'mrg-tree-minus') : 'mrg-tree-leaf'}`,
      title: isParent ? (closed ? '펼치기' : '접기') : undefined,
      onClick: isParent ? (e) => { e.stopPropagation(); toggleTree(absIdx) } : undefined,
    }),
    h('span', { class: 'mrg-tree-label' }, lbl),
  ])
}

// 데이터 셀 내용 — VNode 또는 글자
const cellContent = (col, row, absIdx, ci) => {
  if (col.cellType === 'tree') return treeCellContent(row, absIdx)
  if (col.special === 'status') {
    const s = row._status || ''
    return s ? h('span', { class: `mrg-st mrg-st-${s}` }, s) : null
  }
  if (col.special === 'rownum') return rownumContent(absIdx, colWidths.value ? colWidths.value[ci] : col.width)
  const src = srcOf(absIdx)
  if (col.special === 'delcheck') {
    return h('input', { type: 'checkbox', class: 'mrg-chk', checked: delChecked.value.has(src), onChange: () => toggleDel(src) })
  }
  const v = row[col.key]
  const ed = edit.value
  if (ed && ed.src === src && ed.key === col.key) {
    return h(GridEditor, {
      type: editTypeOf(col), value: v, options: col.options,
      onCommit: (rv) => commitEdit(src, col.key, rv),
      onCancel: () => { edit.value = null },
      onTab: (rv, dir) => tabEdit(src, col.key, rv, dir),
    })
  }
  if (editTypeOf(col) === 'checkbox') {
    const on = checkOn(col, v)
    return h('input', {
      type: 'checkbox', class: 'mrg-chk-edit', checked: on, disabled: !canEdit(col, row),
      onClick: (e) => e.stopPropagation(),
      onChange: () => applyValue(src, col.key, on ? (col.falseValue ?? 'N') : (col.trueValue ?? 'Y')),
    })
  }
  const slot = slots[`cell-${col.key}`]
  if (slot) return slot({ value: v, row, rowIndex: src }) // Vue 판 — 스코프 슬롯으로 그리기
  if (col.render) return col.render(v, row, src) // AG Grid cellRenderer 대응
  return displayOf(col, row)
}
// 집계행 셀 — 라벨 컬럼엔 라벨, calc 컬럼엔 계산값(format 적용, 숫자는 콤마), 나머진 빈 칸
const aggCellContent = (col, vr) => {
  if (col.special || col.cellType === 'tree') return null
  const v = vr.row[col.key]
  if (col.key === aggInfo.value.labelKey) return v
  if (!CALC_OPS[col.calc]) return null
  if (col.format) return col.format(v, vr.row)
  return typeof v === 'number' ? v.toLocaleString() : v
}
// colMerge — 렌더 창 안에서만 계산(MOCA 동일). label = 구간 첫 표시 행에만 값, open = 아래 행과 이어짐
const mergeAt = (i, col) => {
  const vr = viewRows.value
  const same = (a, b) => a != null && b != null && !a.agg && !b.agg && a.row[col.key] === b.row[col.key]
  const cur = vr[i]
  return { label: !same(vr[i - 1], cur), open: same(cur, vr[i + 1]) }
}

// 한 데이터 행의 셀 목록 — 가로 병합(colSpan)·세로 병합(merge)·편집 표시까지 계산해 둔다
const rowCells = (vr, i) => {
  const cols = allCols.value
  const cells = []
  const src = srcOf(vr.absIdx)
  const ed = edit.value
  for (let ci = 0; ci < cols.length; ci++) {
    const col = cols[ci]
    let span = 1
    if (col.colSpan && !col.special && colWidths.value) {
      span = Math.max(1, Math.min(cols.length - ci, col.colSpan(vr.row, src) | 0))
    }
    const mg = span === 1 && col.merge && !col.special ? mergeAt(i, col) : null
    const editing = ed && !col.special && ed.src === src && ed.key === col.key
    let st = cellStyle(col, ci)
    if (span > 1) {
      let w = 0
      for (let k = ci; k < ci + span; k++) w += colWidths.value[k]
      st = { ...st, width: `${w}px` }
    }
    cells.push({
      key: col.key,
      col,
      cls: `mrg-cell${col.special ? ' mrg-slim' : ''}${mg ? ` mrg-merge${mg.open ? ' mrg-merge-open' : ''}` : ''}${editing ? ' mrg-editing' : ''}${!col.special && canEdit(col, vr.row) ? ' mrg-editable' : ''}`,
      style: st,
      node: mg && !mg.label ? null : cellContent(col, vr.row, vr.absIdx, ci),
    })
    ci += span - 1
  }
  return cells
}

// VNode·글자·null 을 그대로 그리는 작은 렌더러
const Node = (p) => {
  const n = p.node
  if (n == null || n === false) return null
  return isVNode(n) || Array.isArray(n) ? n : String(n)
}
Node.props = ['node']
</script>

<template>
  <div
    ref="rootRef"
    :class="`mrg${isFull ? ' mrg-overlay' : ''}${isTouch ? ' mrg-touch' : ''}`"
    :style="isFull ? undefined : { height: height != null ? px(height) : '100%' }"
  >
    <div v-if="label != null || rowHeightSelect || search || filterState || excel" class="mrg-toolbar">
      <div class="mrg-toolbar-left">
        <span v-if="label != null" class="mrg-title">{{ label }}</span>
      </div>
      <div class="mrg-toolbar-right">
        <!-- 필터가 걸려 있을 때만 나오는 해제 버튼 — 어느 컬럼에 걸었는지 잊어도 한 번에 푼다 -->
        <button v-if="filterState" type="button" class="mrg-tb-btn mrg-tb-text" :title="filterTitle"
          @click="filterState = null; findState = null">
          필터 해제 ({{ Object.keys(filterState).length }})
        </button>
        <div v-if="search" class="mrg-find">
          <input type="text" class="mrg-find-input" placeholder="찾기" title="모든 컬럼에서 부분일치 검색 (Enter = 다음)"
            :value="findQ" @input="findQ = $event.target.value" @keydown.enter="doFind" />
          <button type="button" class="mrg-find-btn" @click="doFind">다음</button>
        </div>
        <select v-if="rowHeightSelect" class="mrg-rh-select" title="행높이" :value="rowH"
          @change="rowHSel = Number($event.target.value)">
          <option v-for="o in rhOptions" :key="o" :value="o">{{ o }}px</option>
        </select>
        <button v-if="excel" type="button" class="mrg-tb-btn" title="엑셀로 내려받기 (지금 보이는 대로)" @click="exportExcel()">
          <img :src="iconExcel" class="mrg-tb-icon mrg-tb-excel" alt="엑셀" />
        </button>
        <button v-if="fullScreen && label != null" type="button" class="mrg-tb-btn"
          :title="isFull ? '원래 크기로' : '그리드 전체화면'" @click="isFull = !isFull">
          <img :src="isFull ? iconGridReduce : iconGridFull" class="mrg-tb-icon" alt="" />
        </button>
      </div>
    </div>

    <div class="mrg-bodywrap">
      <!-- 본문 — 세로는 네이티브 스크롤 없음(overflow-y hidden). 가로만 네이티브 스크롤 -->
      <div ref="bodyRef" class="mrg-body">
        <div ref="headerRef" class="mrg-header" :style="wideStyle">
          <div
            v-for="(col, i) in allCols"
            :key="col.key"
            :class="`mrg-cell mrg-hcell${col.special ? ' mrg-slim' : ''}${canSort(col) || canFilter(col) ? ' mrg-hcell-btn' : ''}`"
            :style="headerCellStyle(col, i)"
          >
            <span class="mrg-hlabel">
              <img v-if="col.special === 'status'" :src="iconRowStatus" class="mrg-th-icon" alt="상태" title="행상태 (C:신규 U:수정 D:삭제)" />
              <img v-else-if="col.special === 'rownum'" :src="iconRowNum" class="mrg-th-icon" alt="번호" title="행번호" />
              <input v-else-if="col.special === 'delcheck'" type="checkbox" class="mrg-chk" title="전체선택"
                :checked="allDelChecked" @change="toggleDelAll" />
              <template v-else>{{ col.title }}</template>
            </span>
            <span v-if="canSort(col) || canFilter(col)" class="mrg-hbtns">
              <button v-if="canSort(col)" type="button" :class="`mrg-sort mrg-sort-${sortDirOf(col.key) ?? 'none'}`"
                :title="sortDirOf(col.key) === 'asc' ? '오름차순 — 누르면 내림차순' : sortDirOf(col.key) === 'desc' ? '내림차순 — 누르면 원래대로' : '정렬(오름차순)'"
                @click.stop="cycleSort(col.key)" />
              <button v-if="canFilter(col)" type="button"
                :class="`mrg-filter${filterState?.[col.key] != null ? ' mrg-filter-on' : ''}`"
                :title="filterState?.[col.key] != null ? '필터 적용됨 — 누르면 조건을 고친다' : '필터'"
                @mousedown.stop @click.stop="openFilter($event, col.key)" />
            </span>
            <div v-if="!col.special" class="mrg-resizer" @pointerdown="startResize($event, i)" />
          </div>
          <div class="mrg-filler" />
          <!-- 묶음 제목 — 아래 칸들의 폭을 합쳐 가로로 병합. 폭을 잰 뒤에만 그린다 -->
          <div v-for="(g, gi) in groupCells" :key="`g${gi}`" class="mrg-cell mrg-hgroup" :style="g.style">{{ g.title }}</div>
        </div>

        <!-- 위 고정 합계행 (total="top") -->
        <div v-if="aggInfo?.totalRow && aggInfo.totalPos === 'top'"
          :class="`mrg-row mrg-agg mrg-agg-total mrg-agg-pin mrg-agg-pin-top`"
          :style="{ height: `${rowH}px`, ...wideStyle }">
          <div v-for="(col, ci) in allCols" :key="col.key" :class="`mrg-cell${col.special ? ' mrg-slim' : ''}`" :style="cellStyle(col, ci)">
            <Node :node="aggCellContent(col, aggInfo.totalRow)" />
          </div>
          <div class="mrg-filler" />
        </div>

        <!-- 행 클립영역 — 가상화 행(translateY)의 위아래 overscan 삐져나옴을 잘라낸다 -->
        <div class="mrg-rowsclip" :style="wideStyle" @scroll="onClipScroll">
          <div v-if="rows.length === 0" class="mrg-empty">{{ filtered ? '필터 조건에 맞는 데이터가 없습니다' : '데이터가 없습니다' }}</div>
          <div v-else class="mrg-rows" :style="{ transform: `translateY(${offsetY}px)`, ...wideStyle }">
            <template v-for="(vr, i) in viewRows" :key="vr.agg ? `agg${startIdx + i}` : vr.absIdx">
              <!-- 소계행 — 가상화 대상 행(스크롤을 따라간다) -->
              <div v-if="vr.agg" :class="`mrg-row mrg-agg mrg-agg-${vr.agg}`" :style="{ height: `${rowH}px` }">
                <div v-for="(col, ci) in allCols" :key="col.key" :class="`mrg-cell${col.special ? ' mrg-slim' : ''}`" :style="cellStyle(col, ci)">
                  <Node :node="aggCellContent(col, vr)" />
                </div>
                <div class="mrg-filler" />
              </div>
              <!-- 얼룩말 배경은 표시 위치 기준, 선택은 원본 인덱스 기준 -->
              <div v-else
                :class="`mrg-row${(startIdx + i) % 2 === 1 ? ' mrg-even' : ''}${srcOf(vr.absIdx) === selIdx ? ' mrg-selected' : ''}`"
                :style="{ height: `${rowH}px` }"
                @click="selectRow(vr.absIdx)">
                <div v-for="c in rowCells(vr, i)" :key="c.key" :class="c.cls" :style="c.style"
                  @dblclick="c.col.special ? undefined : startEdit(vr.absIdx, c.col)">
                  <Node :node="c.node" />
                </div>
                <div class="mrg-filler" />
              </div>
            </template>
          </div>
        </div>

        <!-- 아래 고정 합계행 (기본) -->
        <div v-if="aggInfo?.totalRow && aggInfo.totalPos === 'bottom'"
          :class="`mrg-row mrg-agg mrg-agg-total mrg-agg-pin mrg-agg-pin-bottom`"
          :style="{ height: `${rowH}px`, ...wideStyle }">
          <div v-for="(col, ci) in allCols" :key="col.key" :class="`mrg-cell${col.special ? ' mrg-slim' : ''}`" :style="cellStyle(col, ci)">
            <Node :node="aggCellContent(col, aggInfo.totalRow)" />
          </div>
          <div class="mrg-filler" />
        </div>
      </div>

      <!-- 전용 세로 스크롤바 (MOCA .moca_scrollY_type1) — 안에는 전체 높이 스페이서뿐 -->
      <div ref="vscrollRef" class="mrg-vscroll" :style="vscrollPos" @scroll="handleVScroll"
        @touchstart="onOverlayTouchStart" @touchmove="onOverlayTouchMove" @click="onOverlayClick">
        <div :style="{ height: `${totalHeight}px`, width: '1px' }" />
      </div>
      <!-- 가짜 세로 썸 — 오버레이의 형제로 둔다 -->
      <div v-if="isTouch" ref="thumbRef" class="mrg-vthumb" :style="vscrollPos" @pointerdown="startThumbDrag" />
    </div>

    <!-- 필터 드롭다운 — key 에 컬럼을 물려 다른 컬럼을 열면 검색어·임시 체크가 새로 시작한다 -->
    <Teleport to="body">
      <GridFilterPanel
        v-if="filterOpen && filterOptions"
        :key="filterOpen.key"
        :options="filterOptions"
        :current="filterState?.[filterOpen.key]"
        :limit="filterDistinctLimit"
        :panel-style="filterPanelStyle"
        @apply="(checked, allCount) => applyFilter(filterOpen.key, checked, allCount)"
        @clear="clearFilter(filterOpen.key); filterOpen = null"
        @close="filterOpen = null"
      />
    </Teleport>

    <!-- 푸터 — 왼쪽은 "지금 무엇을 보고 있나"(검색 결과·포커스 행), 오른쪽은 "전체가 몇 건인가" -->
    <div v-if="statusBar" class="mrg-status">
      <span class="mrg-status-left">
        <template v-if="findShown">{{ findState.matches.length === 0 ? '검색 0건' : `검색 ${findState.matches.length.toLocaleString()}건 · ${(findState.pos + 1).toLocaleString()}번째` }}</template>
        <template v-if="selPos != null">{{ `${findShown ? ' · ' : ''}${(selPos + 1).toLocaleString()}행` }}</template>
      </span>
      <span class="mrg-status-right">
        <template v-if="filtered">필터 <b class="mrg-filtered-cnt">{{ rows.length.toLocaleString() }}</b>/{{ raw.length.toLocaleString() }}{{ countUnit }}</template>
        <template v-else>{{ `총 ${raw.length.toLocaleString()}${countUnit}` }}</template>
        <template v-if="treeInfo && rowCount !== rows.length">{{ ` · 표시 ${rowCount.toLocaleString()}건(접힘 제외)` }}</template>
        <template v-if="delChecked.size > 0">{{ ` · 선택 ${delChecked.size.toLocaleString()}건` }}</template>
      </span>
    </div>
  </div>
</template>
