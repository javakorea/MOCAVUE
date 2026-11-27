<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import './MocaVueSearchCombo.css'

// MOCA Vue SearchCombo — 타이핑으로 목록을 좁혀 고르는 검색형 콤보
// (MOCA searchCombo.js 이식 · React 판 MocaReactSearchCombo 와 같은 속성·메서드)
//
//   list = [{ cd, nm }] (필드명은 cdKey/nmKey). 필터는 표시문구(displayFormat 치환 결과) 부분일치(대소문자 무시).
//   타이핑 = 좁히기 · ↓/↑ = 하이라이트 · Enter/클릭 = 확정(change) · Esc = 닫기 · ▼ = 전체 목록 · 바깥 클릭 = 닫고 확정값 표시로
//   타이핑만으로는 값이 바뀌지 않는다(확정은 Enter/클릭뿐) · 결과가 없으면 emptyText 한 줄.
//
// props  list · cdKey · nmKey · value · defaultValue · displayFormat · placeholder · readOnly · disabled ·
//        clearOnSelect · emptyText · maxHeight · width · className   (React 판과 같다)
// emits  change(value, item, changed) — React 판 onChange. 같은 항목을 다시 골라도 알린다(changed 로 구분)
//        update:value(value)          — Vue 판 추가: v-model:value 로 쓸 수 있다
// ref    getValue · getLabel · setValue · clear · focus · open · close · getList

const props = defineProps({
  list: { type: Array, default: () => [] },
  cdKey: { type: String, default: 'cd' },
  nmKey: { type: String, default: 'nm' },
  value: { type: [String, Number], default: undefined },
  defaultValue: { type: [String, Number], default: '' },
  displayFormat: String,
  placeholder: { type: String, default: '내용을 입력하세요' },
  readOnly: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  clearOnSelect: { type: Boolean, default: false },
  emptyText: { type: String, default: '검색 결과가 없습니다' },
  maxHeight: { type: Number, default: 200 },
  width: [Number, String],
  className: String,
})
const emit = defineEmits(['change', 'update:value'])

const GAP = 2 // 입력칸과 목록 사이 간격(px) — MOCA 동일
const EDGE = 4 // 화면 가장자리 여백(px) — MOCA 동일

const rootRef = ref(null)
const inputRef = ref(null)
const popRef = ref(null)

const rows = computed(() => (Array.isArray(props.list) ? props.list.filter((r) => r != null) : []))

// 선택값 — value 를 주면 제어 컴포넌트, 아니면 내부 상태 (React 판과 같은 이중 모드)
const innerValue = ref(props.defaultValue)
const controlled = computed(() => props.value !== undefined)
const curValue = computed(() => (controlled.value ? props.value : innerValue.value))

const open = ref(false)
const text = ref('') // 입력칸에 실제로 들어 있는 문자열
const typed = ref(false) // 열린 뒤 타이핑했나 — ▼ 로 연 전체목록과 구분
const hi = ref(-1) // 하이라이트 인덱스 (보이는 목록 기준)
const pos = ref(null) // 목록 위치 — 뷰포트 기준 fixed

// 표시문구 — 필터도, 확정 후 입력칸 표시도 전부 이 문자열 기준 (MOCA codeToDispLabelMap)
const labelOf = (row) => {
  const cd = row[props.cdKey]
  const nm = row[props.nmKey]
  return (props.displayFormat && String(cd) !== '')
    ? String(props.displayFormat).replace('[value]', cd).replace('[label]', nm)
    : String(nm ?? '')
}
const curLabel = computed(() => {
  const found = rows.value.find((r) => String(r[props.cdKey]) === String(curValue.value))
  return found ? labelOf(found) : ''
})

// 확정값이 밖에서 바뀌거나 목록이 갈리면 입력칸 표시를 맞춘다 — 타이핑 중에는 건드리지 않는다
watch([curLabel, typed, () => props.clearOnSelect], () => {
  if (typed.value) return
  text.value = props.clearOnSelect ? '' : curLabel.value
}, { immediate: true })

const visible = computed(() => {
  if (!typed.value || text.value === '') return rows.value
  const k = text.value.toLowerCase()
  return rows.value.filter((r) => labelOf(r).toLowerCase().includes(k))
})

/* 목록 위치 — 레이아웃 pane·헤더 안에서 잘리지 않도록 뷰포트 기준(fixed). 아래가 모자라면 위로 (MOCA _positionSearchComboPopup) */
const relocate = () => {
  const el = rootRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const vw = document.documentElement.clientWidth || window.innerWidth
  const vh = document.documentElement.clientHeight || window.innerHeight
  const w = Math.min(r.width, Math.max(0, vw - EDGE * 2))
  const left = Math.max(EDGE, Math.min(r.left, vw - w - EDGE))
  const need = Math.min(popRef.value?.scrollHeight || props.maxHeight, props.maxHeight)
  const below = vh - r.bottom - GAP - EDGE
  const above = r.top - GAP - EDGE
  const up = below < need && above > below
  const h = Math.min(need, Math.max(0, up ? above : below))
  pos.value = { left, width: w, maxHeight: h, top: up ? Math.max(EDGE, r.top - GAP - h) : r.bottom + GAP }
}

const closeList = () => {
  open.value = false
  typed.value = false
  hi.value = -1
  text.value = props.clearOnSelect ? '' : curLabel.value // 고르지 않고 나가면 확정값 표시로 되돌린다
}

// 열려 있는 동안만 따라다닌다(스크롤은 capture — 안쪽 스크롤 컨테이너까지) + 바깥 누르면 닫기
const onMove = () => relocate()
const onDown = (e) => { if (!rootRef.value?.contains(e.target)) closeList() }
const unbind = () => {
  window.removeEventListener('resize', onMove)
  window.removeEventListener('scroll', onMove, true)
  document.removeEventListener('pointerdown', onDown, true)
}
watch(open, (o) => {
  unbind()
  if (!o) return
  nextTick(relocate)
  window.addEventListener('resize', onMove)
  window.addEventListener('scroll', onMove, true)
  document.addEventListener('pointerdown', onDown, true)
})
watch(() => visible.value.length, () => { if (open.value) nextTick(relocate) })
onBeforeUnmount(unbind)

const openList = (fromButton) => {
  if (props.disabled) return
  if (fromButton) typed.value = false // ▼ 는 필터를 풀고 전체를 보여준다
  open.value = true
  hi.value = -1
}

const commit = (row) => {
  if (!row) return
  const v = row[props.cdKey]
  const changed = String(v) !== String(curValue.value)
  if (!controlled.value) innerValue.value = v
  open.value = false
  typed.value = false
  hi.value = -1
  text.value = props.clearOnSelect ? '' : labelOf(row)
  emit('update:value', v)
  emit('change', v, row, changed) // 같은 항목을 다시 골라도 알린다 — 메뉴 검색처럼 "행위"가 필요한 화면
}

const onInput = (e) => { text.value = e.target.value; typed.value = true; open.value = true; hi.value = -1 }
const onKeyDown = (e) => {
  if (props.disabled) return
  if (e.key === 'Escape') { if (open.value) { e.stopPropagation(); closeList() } return }
  if (e.key === 'Enter') {
    if (!open.value) return // 닫힌 상태의 Enter 는 화면 몫(검색 버튼 등) — MOCA 동일
    e.preventDefault()
    commit(visible.value[hi.value >= 0 ? hi.value : 0])
    return
  }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  if (!open.value) { openList(false); return }
  const n = visible.value.length
  if (n === 0) return
  hi.value = e.key === 'ArrowDown' ? (hi.value + 1 >= n ? 0 : hi.value + 1) : (hi.value <= 0 ? n - 1 : hi.value - 1)
}
// 하이라이트가 보이는 범위 밖이면 스크롤해 들여온다(키보드 이동용)
watch(hi, (i) => {
  if (!open.value || i < 0) return
  nextTick(() => popRef.value?.querySelectorAll('li')[i]?.scrollIntoView({ block: 'nearest' }))
})

defineExpose({
  getValue: () => curValue.value,
  getLabel: () => curLabel.value,
  setValue: (v) => {
    const row = rows.value.find((r) => String(r[props.cdKey]) === String(v))
    if (!controlled.value) innerValue.value = v
    text.value = props.clearOnSelect ? '' : (row ? labelOf(row) : '')
  },
  clear: () => {
    if (!controlled.value) innerValue.value = ''
    text.value = ''
    typed.value = false
  },
  focus: () => inputRef.value?.focus(),
  open: () => openList(true),
  close: closeList,
  getList: () => rows.value.slice(),
})

const px = (v) => (typeof v === 'number' ? `${v}px` : v)
</script>

<template>
  <div
    ref="rootRef"
    :class="`mrsc${disabled ? ' mrsc-disabled' : ''}${readOnly ? ' mrsc-ro' : ''}${className ? ` ${className}` : ''}`"
    :style="width ? { width: px(width) } : undefined"
  >
    <div class="mrsc-box">
      <input
        ref="inputRef"
        type="text"
        class="mrsc-input"
        :value="text"
        :placeholder="placeholder"
        :readonly="readOnly"
        :disabled="disabled"
        role="combobox"
        :aria-expanded="open"
        aria-autocomplete="list"
        @input="onInput"
        @focus="!readOnly && openList(false)"
        @keydown="onKeyDown"
      />
      <button
        v-if="!readOnly"
        type="button"
        class="mrsc-btn"
        tabindex="-1"
        :disabled="disabled"
        :aria-label="open ? '목록 닫기' : '목록 열기'"
        @click="open ? closeList() : openList(true)"
      />
    </div>

    <div
      v-if="open && pos"
      ref="popRef"
      class="mrsc-pop"
      :style="{ left: `${pos.left}px`, top: `${pos.top}px`, width: `${pos.width}px`, minWidth: `${pos.width}px`, maxHeight: `${pos.maxHeight}px` }"
    >
      <div v-if="visible.length === 0" class="mrsc-empty">{{ emptyText }}</div>
      <ul v-else role="listbox">
        <li
          v-for="(row, i) in visible"
          :key="`${row[cdKey]}-${i}`"
          role="option"
          :aria-selected="String(row[cdKey]) === String(curValue)"
          :class="`${i === hi ? 'on' : ''}${String(row[cdKey]) === String(curValue) ? ' sel' : ''}`"
          @mouseover="hi = i"
          @click="commit(row)"
        >{{ labelOf(row) }}</li>
      </ul>
    </div>
  </div>
</template>
