<script setup>
import { computed, isVNode, h, nextTick, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import './MocaVueMdi.css'

// MOCA Vue MDI — 좌우 화면분할 + 탭 드래그 이동을 갖춘 MDI 탭 셸 (MOCA mdi.js 이식 · React 판과 같은 계약)
//
// 구조 (MOCA .mdi_box 와 동일): [메인 패널][리사이징바][서브 패널]
//   분할 버튼(메인 탭바 우측)을 누르면 서브 패널이 나타나고, 탭을 드래그해서
//   반대쪽 패널에 떨어뜨리면 화면이 그쪽으로 이동한다. 패널 사이 리사이징바로 폭 조절(최소 280px).
//
// 상태 보존 아키텍처 (React 판과 같은 원리):
//   콘텐츠를 패널 템플릿 안에 그대로 그리면 패널 이동 = 트리 위치 변경 = 다시 마운트라
//   화면 상태(그리드 스크롤·선택 등)가 날아간다. 그래서 탭마다 전용 홀더 div 를 한 번만
//   만들어(.mrm-panel) <Teleport :to="홀더"> 로 콘텐츠를 그리고, 홀더 DOM 노드를 렌더 뒤에
//   해당 패널 body 로 appendChild 한다. Teleport 대상이 바뀌지 않으므로 Vue 는 다시 마운트하지 않는다.
//
// MOCA 와 다른 점 (의도된 개선, React 판과 같다):
//   병합(분할 해제) 시 서브 탭이 메인 탭바에 합류해 계속 쓸 수 있고, 다시 분할하면 원래 배치로 복귀한다.
//
// props
//   tabs       : [{ key, title, content, pinned? }] — 열린 탭 목록(부모가 소유).
//                title 은 문자열 또는 VNode, content 는 렌더할 화면 —
//                VNode(h(Screen, { menuInfo })) 또는 컴포넌트(그 경우 contentProps 를 함께 줄 수 있다).
//                pinned 는 닫기 버튼 없음(MOCA 고정탭 컨셉).
//   emptyHint  : 분할 아님 + 탭 0개일 때 메인 패널에 보여줄 안내 문구
// emits (React 판 onTabClose / onActiveChange — @tab-close · @active-change)
//   tabClose(key)     : 닫기/전체닫기 요청. 실제 제거(tabs 에서 빼기)는 부모 몫.
//   activeChange(keys): 지금 보이는 탭 key 배열. 분할 중이면 두 개(메인, 서브). 값이 바뀔 때만.
//
// ref (defineExpose)
//   activate(key) : 이미 열린 탭을 활성화 — 메뉴에서 같은 화면을 다시 클릭했을 때 사용.

const props = defineProps({
  tabs: { type: Array, required: true },
  emptyHint: String,
})
const emit = defineEmits(['tabClose', 'activeChange'])

const MIN_PANE_W = 280 // 분할 시 패널 최소 너비(px) — MOCA 와 동일(모바일 폭 기준)

// 패널 배정 — { key: 'main'|'sub' }. 없으면 main. 분할이 아닐 때 'sub' 는 main 으로 해석되고
// 배정은 지우지 않는다 → 재분할하면 원래 배치 복귀
const paneOf = ref({})
const activeMain = ref(null)
const activeSub = ref(null)
const isSplit = ref(false)
const mainW = ref(null) // 메인 패널 폭(px). null = 50%
const dragOver = ref(null) // 드래그 중 올라가 있는 패널 ('main'|'sub')

const boxRef = ref(null)
const mainBodyRef = ref(null)
const subBodyRef = ref(null)

// 탭별 콘텐츠 홀더 — 한 번 만들면 탭이 닫힐 때까지 재사용(Teleport 대상 불변 = 상태 보존)
const holders = new Map()
const getHolder = (key) => {
  let el = holders.get(key)
  if (!el) {
    el = document.createElement('div')
    el.className = 'mrm-panel'
    holders.set(key, el)
  }
  return el
}

// 유효 패널 — 'sub' 배정은 분할 중일 때만 의미가 있다
const paneKey = (k) => (isSplit.value && paneOf.value[k] === 'sub' ? 'sub' : 'main')

const mainTabs = computed(() => props.tabs.filter((t) => paneKey(t.key) === 'main'))
const subTabs = computed(() => (isSplit.value ? props.tabs.filter((t) => paneKey(t.key) === 'sub') : []))

// 유효 활성 탭 — 활성 탭이 닫히거나 다른 패널로 이동하면 그 패널의 첫 탭으로 자동 보정
const effMain = computed(() =>
  mainTabs.value.some((t) => t.key === activeMain.value) ? activeMain.value : (mainTabs.value[0]?.key ?? null))
const effSub = computed(() =>
  subTabs.value.some((t) => t.key === activeSub.value) ? activeSub.value : (subTabs.value[0]?.key ?? null))

// 홀더 표시가 바뀐 뒤(post 플러시 다음) resize 를 쏜다 — React 판은 rAF 였지만 rAF 는 숨은 탭에서 멈춘다.
// nextTick 은 이번 갱신(홀더 부착·표시 포함)이 끝난 직후라 화면 안 그리드·차트가 새 크기를 잴 수 있다
const kickResize = () => nextTick(() => window.dispatchEvent(new Event('resize')))

const activateTab = (pane, key) => {
  if (pane === 'sub') activeSub.value = key
  else activeMain.value = key
  kickResize() // 숨김 중 크기가 바뀐 화면(차트 등)의 재계산 유도 — MOCA _activateTab 과 동일
}

// 새로 추가된 탭 자동 활성화 (부모는 tabs 에 넣기만 하면 된다)
let prevKeys = new Set()
watch(() => props.tabs.map((t) => t.key), (keys) => {
  let added = null
  for (const k of keys) if (!prevKeys.has(k)) added = k
  prevKeys = new Set(keys)
  if (added != null) activateTab(paneKey(added), added)
}, { immediate: true })

// 홀더 부착/표시 — 렌더 뒤 각 탭의 홀더를 배정된 패널 body 로 옮기고(이미 그 자리면 건너뜀)
// 활성 탭만 표시한다. 닫힌 탭의 홀더는 제거.
watchEffect(() => {
  const tabs = props.tabs
  const mainBody = mainBodyRef.value
  const subBody = subBodyRef.value
  const em = effMain.value
  const es = effSub.value
  for (const [k, el] of holders) {
    if (!tabs.some((t) => t.key === k)) {
      el.remove()
      holders.delete(k)
    }
  }
  tabs.forEach((t) => {
    const holder = getHolder(t.key)
    const pane = paneKey(t.key)
    const body = pane === 'sub' ? subBody : mainBody
    if (body && holder.parentElement !== body) body.appendChild(holder)
    holder.style.display = t.key === (pane === 'sub' ? es : em) ? '' : 'none'
  })
}, { flush: 'post' })

// 지금 보이고 있는 탭을 부모에게 알린다 — 계산값(effMain/effSub) 기준, 값이 실제로 바뀔 때만
const activeKeys = computed(() => (isSplit.value
  ? [effMain.value, effSub.value].filter((k) => k != null)
  : (effMain.value != null ? [effMain.value] : [])))
watch(() => activeKeys.value.join(' '), () => emit('activeChange', activeKeys.value), { immediate: true })

defineExpose({
  activate(key) {
    activateTab(paneKey(key), key)
  },
})

const toggleSplit = () => {
  isSplit.value = !isSplit.value
  mainW.value = null // 병합/재분할 시 50% 로 초기화 (MOCA 는 병합 시 width 제거)
  kickResize()
}

// ── 탭 드래그 이동 (MOCA _setupDropZone 이식 — HTML5 drag&drop) ──
const onTabDragStart = (e, key) => {
  e.dataTransfer.setData('mrm_tab_key', String(key))
  e.dataTransfer.effectAllowed = 'move'
}
const onDragEnter = (e, pane) => { e.preventDefault(); dragOver.value = pane }
const onDragOverPane = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }
const onDragLeave = (e, pane) => {
  // 패널 내부 요소 사이 이동으로도 leave 가 오므로, 정말 패널 밖으로 나갔을 때만 해제
  if (!e.currentTarget.contains(e.relatedTarget) && dragOver.value === pane) dragOver.value = null
}
const onDrop = (e, pane) => {
  e.preventDefault()
  dragOver.value = null
  const raw = e.dataTransfer.getData('mrm_tab_key')
  const tab = props.tabs.find((t) => String(t.key) === raw)
  if (!tab || paneKey(tab.key) === pane) return // 같은 패널이면 무시 (MOCA 동일)
  paneOf.value = { ...paneOf.value, [tab.key]: pane }
  activateTab(pane, tab.key) // 이동한 탭을 대상 패널에서 활성화. 원본 패널은 eff 계산이 첫 탭으로 보정
}

// ── 패널 폭 리사이징 (MOCA .resizingbar 이식 — 양쪽 최소 폭 보장 clamp) ──
let stopResize = null
const startPaneResize = (e) => {
  e.preventDefault()
  const box = boxRef.value
  const barW = 6
  const startX = e.clientX
  const startW = box.querySelector('.mrm-pane').offsetWidth
  document.body.classList.add('mrm-resizing')
  const onMove = (ev) => {
    const total = box.clientWidth - barW
    const maxW = Math.max(MIN_PANE_W, total - MIN_PANE_W)
    mainW.value = Math.max(MIN_PANE_W, Math.min(startW + ev.clientX - startX, maxW))
  }
  const onUp = () => {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
    document.body.classList.remove('mrm-resizing')
    window.dispatchEvent(new Event('resize'))
    stopResize = null
  }
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
  stopResize = onUp
}
onBeforeUnmount(() => {
  stopResize?.()
  for (const el of holders.values()) el.remove()
  holders.clear()
})

const closeAllIn = (list) => {
  const closable = list.filter((t) => !t.pinned)
  if (closable.length === 0) return
  if (!window.confirm('모든 화면을 닫으시겠습니까?')) return // MOCA _closeAllInLy 의 confirm
  closable.forEach((t) => emit('tabClose', t.key))
}

// 탭 제목·콘텐츠 렌더러 — 문자열·VNode·컴포넌트를 모두 받는다
const Node = (p) => {
  const n = p.node
  if (n == null) return null
  if (typeof n === 'string' || typeof n === 'number') return String(n)
  if (isVNode(n)) return n
  return h(n, p.nodeProps ?? {}) // 컴포넌트 정의
}
Node.props = ['node', 'nodeProps']

const panes = computed(() => (isSplit.value ? ['main', 'sub'] : ['main']))
const listOf = (pane) => (pane === 'sub' ? subTabs.value : mainTabs.value)
const actOf = (pane) => (pane === 'sub' ? effSub.value : effMain.value)
// 함수 ref 는 한 번만 만든다 — 렌더마다 새 함수면 Vue 가 매번 null → el 로 다시 꽂는다
const bodyRefFns = { main: (el) => { mainBodyRef.value = el }, sub: (el) => { subBodyRef.value = el } }
const setBodyRef = (pane) => bodyRefFns[pane]
</script>

<template>
  <div ref="boxRef" :class="`mrm${isSplit ? ' mrm-split' : ''}`">
    <template v-for="pane in panes" :key="pane">
      <div v-if="pane === 'sub'" class="mrm-resizebar" @mousedown="startPaneResize" />
      <div
        :class="`mrm-pane${pane === 'sub' ? ' mrm-pane-sub' : ''}${listOf(pane).length === 0 ? ' mrm-empty' : ''}${dragOver === pane ? ' mrm-dragover' : ''}`"
        :style="pane === 'main' && isSplit && mainW != null ? { width: `${mainW}px` } : undefined"
        @dragenter="onDragEnter($event, pane)"
        @dragover="onDragOverPane"
        @dragleave="onDragLeave($event, pane)"
        @drop="onDrop($event, pane)"
      >
        <div class="mrm-tabbar">
          <div class="mrm-tabstrip">
            <div
              v-for="t in listOf(pane)"
              :key="t.key"
              :class="`mrm-tab${t.key === actOf(pane) ? ' mrm-active' : ''}`"
              draggable="true"
              @dragstart="onTabDragStart($event, t.key)"
              @click="activateTab(pane, t.key)"
            >
              <span class="mrm-tab-label"><Node :node="t.title" /></span>
              <button
                v-if="!t.pinned"
                type="button"
                class="mrm-tab-close"
                title="닫기"
                @click.stop="emit('tabClose', t.key)"
              />
            </div>
          </div>
          <button
            v-if="pane === 'main'"
            type="button"
            :class="`mrm-split-btn${isSplit ? ' mrm-on' : ''}`"
            :title="isSplit ? '병합' : '분할'"
            @click="toggleSplit"
          />
          <button type="button" class="mrm-closeall-btn" title="전체닫기" @click="closeAllIn(listOf(pane))" />
        </div>
        <div :ref="setBodyRef(pane)" class="mrm-body">
          <div v-if="listOf(pane).length === 0" class="mrm-drop-hint">
            <template v-if="isSplit">
              <div class="mrm-drop-icon" />
              <span>탭을 드래그하여 이곳에 놓으세요</span>
            </template>
            <span v-else>{{ emptyHint ?? '탭을 드래그하여 이곳에 놓으세요' }}</span>
          </div>
        </div>
      </div>
    </template>
    <!-- 콘텐츠는 패널 템플릿이 아니라 탭별 고정 홀더로 Teleport — 패널 이동에도 다시 마운트 없음 -->
    <Teleport v-for="t in tabs" :key="t.key" :to="getHolder(t.key)">
      <Node :node="t.content" :node-props="t.contentProps" />
    </Teleport>
  </div>
</template>
