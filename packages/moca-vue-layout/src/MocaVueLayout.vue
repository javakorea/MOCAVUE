<script>
// 중첩 판별 키 — 루트 레이아웃만 Alt+L 리스너와 디버그 상태를 소유한다 (React 판 NestedCtx 대응)
export const NESTED_KEY = Symbol('moca-vue-layout-nested')
</script>

<script setup>
import { Comment, Fragment, Text, computed, h, inject, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { MocaVueFloatingButton } from '@teammoca/vue-floating-button'
import './MocaVueLayout.css'

// MOCA Vue Layout — layout 속성 하나로 자식들을 반응형(비율) 분할 배치 (MOCA layout.js 이식 · React 판과 같은 문법)
//
// ── 문법: layout="{방향}{토큰:토큰[:토큰…]}" ─────────────────────────────────
//   방향 : v = 세로 스택(위/아래, 기본) · h = 가로 분할(좌/우)
//   토큰 : 자식 개수만큼 ':' 로 나열. 생략하면 균등(1:1:…). 개수 제한 없음.
//     · 숫자    : 상대 비율(flex-grow) — 합이 10일 필요 없다(2:8 = 1:4 = 20:80).
//                 0 을 주면 그 칸이 접힌다(setRatio('h0:10') 사이드 토글).
//     · '숫자px': 고정 크기 칸(주축 기준 — row 는 폭, col 은 높이). 예 '240px'
//     · 'fit'   : 내용 크기만큼(hug). 검색영역/버튼줄 용 — vfit:auto 가 가장 흔한 골격
//     · 'auto'  : 남은 공간 전부(내부적으로 grow 1). px/fit 고정 칸과 짝지어 쓴다
//   통짜(분할 없음)의 표준 표기는 v1.
//
// ── 칸 = 기본 슬롯의 자식 하나 ───────────────────────────────────────────────
//   슬롯 안의 최상위 노드 하나하나가 칸이 된다(v-for 로 만든 자식들도 펼쳐서 센다 —
//   React Children.toArray 와 같다). 주석·빈 글자는 칸으로 세지 않는다.
//
// ── 반응형 (MOCA moca.css ≤768px 규칙 이식) ────────────────────────────────
//   데스크톱은 "부모를 스크롤 없이 꽉", 모바일(≤768px)은 방향 무관 세로 스택 + 페이지 스크롤.
//
// props
//   layout · width · height · gap · mobileHeights · debug · wireframeButton  (React 판과 동일)
//
// ref (defineExpose)
//   setRatio(spec) : 런타임 비율(+방향) 변경 — setRatio('7:3')(방향 유지) / setRatio('h0:10')
//
// 골격 미리보기(개발용) — Alt+L 로 토글(MOCA 동일 단축키).

const props = defineProps({
  layout: { type: String, default: 'v' },
  width: [Number, String],
  height: [Number, String],
  gap: [Number, String],
  mobileHeights: Array,
  debug: { type: Boolean, default: false },
  wireframeButton: { type: Boolean, default: true },
})

const nested = inject(NESTED_KEY, false)
provide(NESTED_KEY, true)

const override = ref(null) // setRatio 가 준 스펙 — prop 보다 우선
const debugOn = ref(props.debug)

// layout prop 이 바뀌면(화면 코드가 스펙을 직접 교체) 런타임 변경분을 버린다
watch(() => props.layout, () => { override.value = null })

// 토큰 파싱 (MOCA _parseRatios — px 를 숫자보다 먼저 매치해야 '200px' 가 안 잘린다)
const parseTokens = (spec) => {
  const m = String(spec).match(/(?:\d+px|\d+|auto|fit)(?::(?:\d+px|\d+|auto|fit))*/i)
  return m ? m[0].split(':') : []
}
const cssSize = (v) => (typeof v === 'number' ? `${v}px` : v)

const spec = computed(() => override.value ?? props.layout)
const isCol = computed(() => !/^h/i.test(String(spec.value).trim())) // v 가 기본 (MOCA _isColumn)
const tokens = computed(() => parseTokens(spec.value))

// 비율이 바뀌면 칸 안 화면(그리드 폭·차트)에 크기가 바뀌었다고 알린다.
// React 판은 부모가 다시 그려지면 자식 그리드도 다시 그려져 그 김에 폭을 맞추지만, Vue 는 props 가 그대로면
// 자식을 다시 그리지 않는다 — ResizeObserver 통지가 늦거나 없는 경우(숨은 탭)를 이 신호가 메운다(MOCA setRatio 도 resize 를 쏜다)
watch(spec, () => nextTick(() => window.dispatchEvent(new Event('resize'))))

defineExpose({
  // 런타임 비율(+방향) 변경 — 방향 문자를 생략하면 현재 방향 유지(MOCA setRatio 동일)
  setRatio(ratioStr) {
    let s = String(ratioStr ?? '').trim()
    if (!/^[vh]/i.test(s)) s = (isCol.value ? 'v' : 'h') + s
    override.value = s
  },
})

// Alt+L 골격 미리보기 토글 — 루트 레이아웃만 (MOCA initLayoutDebugToggle 이식)
const onKey = (e) => {
  if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'l' || e.key === 'L')) {
    e.preventDefault()
    debugOn.value = !debugOn.value
  }
}
onMounted(() => { if (!nested) document.addEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

// 슬롯 자식 펼치기 — Fragment(v-for·template)는 안으로 들어가고, 주석·공백 글자는 뺀다
const flatten = (nodes, out = []) => {
  for (const n of nodes ?? []) {
    if (n == null || n.type === Comment) continue
    if (n.type === Fragment) flatten(n.children, out)
    else if (n.type === Text && !String(n.children).trim()) continue
    else out.push(n)
  }
  return out
}

// 칸(pane) 속성 — flex 값은 인라인 flex 가 아니라 CSS 변수로 넘긴다
// (MOCA 와 같은 이유 — 인라인이면 모바일 미디어쿼리가 못 누른다)
const paneProps = (i) => {
  const t = String(tokens.value[i] ?? '').trim()
  const style = {}
  let cls = 'mrl-pane'
  if (/^\d+px$/i.test(t)) {
    cls += ' mrl-pane-fixed'
    style['--mrl-basis'] = t.toLowerCase()
  } else if (/^fit$/i.test(t)) {
    cls += ' mrl-pane-fit'
  } else {
    // 숫자 = 비율, auto = 남은 공간(grow 1), 빈 토큰·음수·숫자아님 = 균등(1). '0' 은 유효 — grow 0 = 칸 접기
    const n = t === '' || /^auto$/i.test(t) ? 1 : Number(t)
    style['--mrl-grow'] = isNaN(n) || n < 0 ? 1 : n
  }
  const mbh = props.mobileHeights?.[i]
  if (mbh != null) style['--mrl-mbh'] = cssSize(mbh)
  return { class: cls, style, 'data-token': t || '1', ...(mbh != null ? { 'data-mobileheight': '' } : null) }
}

// 칸 하나를 그리는 작은 렌더러 — 슬롯 VNode 를 그대로 품는다
const Pane = (p) => h('div', paneProps(p.index), [p.node])
Pane.props = ['node', 'index']

const rootStyle = computed(() => {
  const s = {}
  if (props.gap != null) s['--mrl-gap'] = cssSize(props.gap)
  if (props.width != null) s['--mrl-w'] = cssSize(props.width)
  if (props.height != null) s['--mrl-h'] = cssSize(props.height)
  return s
})
const rootClass = computed(() =>
  `mrl ${isCol.value ? 'mrl-col' : 'mrl-row'}` +
  `${props.width != null || props.height != null ? ' mrl-fixed' : ''}` +
  `${!nested && debugOn.value ? ' mrl-debug' : ''}`)

// 골격 미리보기 FAB 아이콘 — MOCA icon_layout_debug.svg 대응(레이아웃 격자 모양 인라인 SVG)
const wireframeIcon = h('svg', {
  viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true', fill: 'none',
  stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round',
}, [
  h('rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }),
  h('line', { x1: 3, y1: 10, x2: 21, y2: 10 }),
  h('line', { x1: 12, y1: 10, x2: 12, y2: 21 }),
])
</script>

<template>
  <div :class="rootClass" :style="rootStyle" :data-spec="spec">
    <Pane v-for="(node, i) in flatten($slots.default?.())" :key="node.key ?? i" :node="node" :index="i" />
    <!-- 골격 미리보기 토글 FAB — 루트 레이아웃 우하단(absolute 라 flex 칸 배치에서 제외).
         MOCA _injectDebugFab 대응 — Alt+L 과 같은 토글을 버튼으로 제공 -->
    <MocaVueFloatingButton
      v-if="!nested && wireframeButton"
      absolute
      :icon="wireframeIcon"
      :class-name="`mrl-debug-fab${debugOn ? ' mrl-debug-fab-on' : ''}`"
      title="레이아웃 구조 보기 (Alt+L)"
      aria-label="레이아웃 구조 보기"
      @click="debugOn = !debugOn"
    />
  </div>
</template>
