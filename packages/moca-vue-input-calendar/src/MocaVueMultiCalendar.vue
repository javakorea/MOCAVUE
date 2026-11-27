<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import mdate from './date.js'
import { format, makeRange, normalize, pad2, resolveType, withinMaxTerm } from './calCore.js'
import CalPanel from './CalPanel.vue'
import './MocaVueInputCalendar.css'

// MOCA Vue MultiCalendar — 기간(from~to)을 고르는 컴포넌트 (React 판 MocaReactMultiCalendar 이식)
//
// 입력칸 두 개(from·to) + 팝업의 달력 두 판(좌 from · 우 to). dateType 은 단일 달력과 같은 계약이고,
// 기간이라 더해지는 것: 빠른선택(quickItems) · 최대 기간(maxTermBy*) · from>to 보정(방금 고친 쪽을 살린다).
// 팝업 안에서 고르는 것은 "고르는 중" — 확정(termSelected)은 [확인]·빠른선택 뒤 [확인]·타이핑 확정에서만.
//
// props  dateType · from · to · defaultValue(프리셋 문구 또는 {from,to}) · displayFormat · quickItems ·
//        maxTermByDay · maxTermByMonth · maxTermByYear · dateMin · dateMax · readOnly · className · width
// emits  change({from,to}) — React 판 onChange · termSelected({from,to}) — onTermSelected ·
//        update:from / update:to (Vue 판 추가 — v-model:from · v-model:to)
// ref    getValue(=from) · getTerm · setFrom · setTo · setMultiCalendar · setReadOnly · clear
const DEFAULT_QUICK = '오늘,전일,금주,전주,당월,전월,당분기,전분기,당년,전년'

const props = defineProps({
  dateType: { type: String, default: 'yyyyMMdd' },
  from: { type: [String, Number], default: undefined },
  to: { type: [String, Number], default: undefined },
  defaultValue: [String, Object],
  displayFormat: String,
  quickItems: { type: [String, Array, Boolean], default: DEFAULT_QUICK },
  maxTermByDay: [Number, String],
  maxTermByMonth: [Number, String],
  maxTermByYear: [Number, String],
  dateMin: [String, Number],
  dateMax: [String, Number],
  readOnly: { type: Boolean, default: false },
  className: String,
  width: [Number, String],
})
const emit = defineEmits(['change', 'termSelected', 'update:from', 'update:to'])

const type = computed(() => resolveType(props.dateType, 'MocaVueMultiCalendar'))
const mask = computed(() => props.displayFormat ?? type.value.fmt)
const range = computed(() => makeRange(props.dateMin, props.dateMax))
const maxTerm = computed(() => ({ maxTermByDay: props.maxTermByDay, maxTermByMonth: props.maxTermByMonth, maxTermByYear: props.maxTermByYear }))

// 비제어 초기값 — 종료쪽(to)은 isEnd 로 채워 시각이 23:59:59 가 된다
const t0 = typeof props.defaultValue === 'object' && props.defaultValue ? props.defaultValue : mdate.resolveTerm(props.defaultValue)
const inner = ref({ from: normalize(t0?.from, type.value.digits), to: normalize(t0?.to, type.value.digits, true) })
const isControlled = computed(() => props.from !== undefined || props.to !== undefined)
const term = computed(() => (isControlled.value
  ? { from: normalize(props.from, type.value.digits), to: normalize(props.to, type.value.digits, true) }
  : inner.value))

const ro = ref(props.readOnly)
watch(() => props.readOnly, (b) => { ro.value = b })

const open = ref(false)
const typing = ref(null) // { side, text } — 타이핑 중인 칸
const rootRef = ref(null)
const popRef = ref(null)
let snap = null // 팝업을 열 때의 기간 — [취소] 로 되돌릴 기준

// 좌·우 달력이 보고 있는 기준(각각 독립) + 시각
const base = () => term.value.from || mdate.getToday()
const dec = (v) => Math.floor(Number(String(v).slice(0, 4)) / 10) * 10
const viewL = ref(base().slice(0, 6))
const viewR = ref((term.value.to || base()).slice(0, 6))
const decL = ref(dec(base()))
const decR = ref(dec(term.value.to || base()))
const timeL = ref({ h: '00', m: '00', s: '00' })
const timeR = ref({ h: '23', m: '59', s: '59' })

/** 기간 확정 — 범위·최대기간 검사, from>to 보정. reason: 'from'|'to'|'quick' (보정 방향) */
const commit = (next, { fire = true, reason = 'quick' } = {}) => {
  const digits = type.value.digits
  let f = normalize(next.from, digits)
  let t = normalize(next.to, digits, true)
  if (!range.value.valueOk(f) || !range.value.valueOk(t)) return false
  if (f && t && f > t) {
    if (reason === 'to') f = t
    else t = f
  }
  if (!withinMaxTerm(f, t, maxTerm.value)) {
    console.warn(`MocaVueMultiCalendar: 최대 기간을 넘어 선택이 거부되었습니다 (${f}~${t}).`)
    return false
  }
  // 값이 바뀐 쪽 달력만 그 달로 옮긴다(빠른선택 '전월' 을 눌렀는데 아무것도 안 칠해지는 것 방지)
  if (f !== term.value.from && f) { viewL.value = f.slice(0, 6); decL.value = dec(f) }
  if (t !== term.value.to && t) { viewR.value = t.slice(0, 6); decR.value = dec(t) }
  const v = { from: f, to: t }
  if (!isControlled.value) inner.value = v
  emit('update:from', f)
  emit('update:to', t)
  emit('change', v)
  if (fire) emit('termSelected', v)
  return true
}

defineExpose({
  getValue: () => term.value.from, // MOCA getValue() 는 from 을 준다
  getTerm: () => ({ ...term.value }),
  setFrom: (v) => commit({ from: v, to: term.value.to }, { fire: false, reason: 'from' }),
  setTo: (v) => commit({ from: term.value.from, to: v }, { fire: false, reason: 'to' }),
  setMultiCalendar: (t) => commit(t ?? {}, { fire: false }),
  setReadOnly: (b) => { ro.value = !!b },
  clear: () => commit({ from: '', to: '' }, { fire: false }),
})

const openPop = () => {
  const f = term.value.from || mdate.getToday()
  const t = term.value.to || f
  viewL.value = f.slice(0, 6)
  viewR.value = t.slice(0, 6)
  decL.value = dec(f)
  decR.value = dec(t)
  if (type.value.timeParts > 0) {
    timeL.value = { h: f.slice(8, 10) || '00', m: f.slice(10, 12) || '00', s: f.slice(12, 14) || '00' }
    timeR.value = { h: t.slice(8, 10) || '23', m: t.slice(10, 12) || '59', s: t.slice(12, 14) || '59' }
  }
  snap = { ...term.value }
  open.value = true
}
const cancelPop = () => { // [취소] — 열 때의 기간으로 되돌리고 닫는다(확정 이벤트 없음)
  if (snap) commit(snap, { fire: false, reason: 'quick' })
  open.value = false
}
const withTime = (ymd, side) => {
  if (type.value.timeParts === 0) return ymd
  const t = side === 'to' ? timeR.value : timeL.value
  return `${ymd}${t.h}${t.m}${type.value.timeParts === 3 ? t.s : ''}`
}
const okPop = () => { // [확인] — 지금 고른 기간을 확정한다
  if (type.value.timeParts > 0) {
    const f = term.value.from ? withTime(term.value.from.slice(0, 8), 'from') : ''
    const t2 = term.value.to ? withTime(term.value.to.slice(0, 8), 'to') : ''
    if (!commit({ from: f, to: t2 })) return // 위반 — 열어 둔 채 고치게 한다
  } else {
    emit('termSelected', { ...term.value })
  }
  open.value = false
}

// 바깥 클릭 · ESC · 스크롤/리사이즈 따라가기 (팝업이 body 에 있어 두 영역을 다 본다)
const pos = ref({ top: 0, left: 0 })
const place = () => {
  const box = rootRef.value?.getBoundingClientRect()
  if (!box) return
  const ph = popRef.value?.offsetHeight ?? 300
  const pw = popRef.value?.offsetWidth ?? 560
  const below = box.bottom + 2
  const flipUp = below + ph > window.innerHeight && box.top - 2 - ph >= 0
  pos.value = { top: flipUp ? box.top - 2 - ph : below, left: Math.max(4, Math.min(box.left, window.innerWidth - pw - 4)) }
}
const onDown = (e) => {
  if (rootRef.value?.contains(e.target) || popRef.value?.contains(e.target)) return
  open.value = false
}
const onKey = (e) => { if (e.key === 'Escape') open.value = false }
const unbind = () => {
  document.removeEventListener('mousedown', onDown)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', place, true)
  window.removeEventListener('resize', place)
}
watch(open, (o) => {
  unbind()
  if (!o) return
  nextTick(place)
  document.addEventListener('mousedown', onDown)
  document.addEventListener('keydown', onKey)
  window.addEventListener('scroll', place, true)
  window.addEventListener('resize', place)
})
onBeforeUnmount(unbind)

const today = mdate.getToday()
const pickFrom = (v) => commit({ from: withTime(v, 'from'), to: term.value.to }, { fire: false, reason: 'from' })
const pickTo = (v) => commit({ from: term.value.from, to: withTime(v, 'to') }, { fire: false, reason: 'to' })

const quicks = computed(() => {
  if (!props.quickItems) return []
  const arr = Array.isArray(props.quickItems) ? props.quickItems : String(props.quickItems).split(',')
  return arr.map((s) => s.trim()).filter(Boolean)
})
/* 빠른선택 — 기간만 넣고 닫지 않는다([확인] 으로 확정) */
const applyQuick = (label) => {
  const t = mdate.resolveTerm(label)
  if (t) commit(t, { fire: false, reason: 'quick' })
}

// 기간 사이 칸 강조 — 표시 자릿수에 맞춰 접두 비교
const between = (v) => {
  const n = v.length
  const f = term.value.from.slice(0, n)
  const t = term.value.to.slice(0, n)
  return !!(f && t && v > f && v < t)
}
const titleOf = (view, d) => (type.value.mode === 'year'
  ? `${d} ~ ${d + 9}`
  : type.value.mode === 'month'
    ? `${String(view).slice(0, 4)}년`
    : `${String(view).slice(0, 4)}년 ${Number(String(view).slice(4, 6))}월`)
const moveOf = (side) => (dir) => {
  const v = side === 'to' ? viewR : viewL
  const d = side === 'to' ? decR : decL
  if (type.value.mode === 'year') d.value += dir * 10
  else if (type.value.mode === 'month') v.value = mdate.shiftYm(v.value, dir * 12)
  else v.value = mdate.shiftYm(v.value, dir)
}
/* 각 판의 [오늘] — 그 판(한쪽)만 오늘로 고른다 */
const todayOf = (side) => () => {
  const t = today.slice(0, type.value.digits > 8 ? 8 : type.value.digits)
  if (side === 'to') pickTo(t)
  else pickFrom(t)
}
const edge = computed(() => ({ from: term.value.from, to: term.value.to }))
const sides = computed(() => [
  { side: 'from', label: '시작', view: viewL.value, d: decL.value, pick: pickFrom, time: timeL.value },
  { side: 'to', label: '종료', view: viewR.value, d: decR.value, pick: pickTo, time: timeR.value },
])
const hours = Array.from({ length: 24 }, (_, i) => pad2(i))
const minutes = Array.from({ length: 60 }, (_, i) => pad2(i))

// 입력칸 — from/to 공통
const shown = (side) => {
  if (typing.value?.side === side) return typing.value.text
  return format(side === 'to' ? term.value.to : term.value.from, mask.value)
}
const onBlur = (side) => {
  if (typing.value?.side !== side) return
  const digits = typing.value.text.replace(/[^\d]/g, '')
  typing.value = null
  const next = side === 'to' ? { from: term.value.from, to: digits } : { from: digits, to: term.value.to }
  if (!commit(next, { reason: side })) console.warn(`MocaVueMultiCalendar: 입력값 ${digits} 은 허용 범위·최대기간을 벗어납니다.`)
}
// 확정 줄 요약 — 초는 빼고 보여준다(고르지 않는 두 자리로 요약이 잘리지 않게)
const brief = (v) => format(type.value.timeParts === 3 ? String(v ?? '').slice(0, type.value.digits - 2) : v, mask.value) || '…'
const px = (v) => (typeof v === 'number' ? `${v}px` : v)
</script>

<template>
  <div ref="rootRef" :class="`mic mic-multi${ro ? ' mic-ro' : ''}${className ? ` ${className}` : ''}`" :style="width ? { width: px(width) } : undefined">
    <div class="mic-box">
      <template v-for="(s, i) in ['from', 'to']" :key="s">
        <span v-if="i === 1" class="mic-tilde">~</span>
        <input
          class="mic-input"
          type="text"
          :value="shown(s)"
          :placeholder="mask.replace(/#/g, '0')"
          :readonly="ro"
          :maxlength="mask.length || type.digits"
          @input="typing = { side: s, text: $event.target.value }"
          @blur="onBlur(s)"
          @keydown.enter="$event.currentTarget.blur()"
        />
      </template>
      <button type="button" class="mic-btn" title="기간 달력" :disabled="ro" @click="open ? (open = false) : openPop()">📅</button>
    </div>

    <Teleport to="body">
      <div v-if="open && !ro" ref="popRef" :class="`mic-pop mic-pop-multi${type.timeParts > 0 ? ' mic-pop-time' : ''}`"
        :style="{ top: `${pos.top}px`, left: `${pos.left}px` }">
        <div class="mic-multi-row">
          <!-- 빠른선택 — 팝업 왼쪽 목록 (MOCA data-m-selecteritem) -->
          <div v-if="quicks.length > 0" class="mic-quick">
            <button v-for="q in quicks" :key="q" type="button" class="mic-quick-btn" @click="applyQuick(q)">{{ q }}</button>
          </div>
          <div v-for="s in sides" :key="s.side" class="mic-side">
            <div class="mic-side-label">{{ s.label }}</div>
            <CalPanel
              :mode="type.mode"
              :view-ym="s.view"
              :decade="s.d"
              selected=""
              :edge="edge"
              :in-range-sel="between"
              :range="range"
              :title="titleOf(s.view, s.d)"
              :on-pick="s.pick"
              :on-move="moveOf(s.side)"
              :on-today="todayOf(s.side)"
            />
            <div v-if="type.timeParts > 0" class="mic-foot">
              <div class="mic-time">
                <select v-model="s.time.h" class="mic-time-sel"><option v-for="v in hours" :key="v" :value="v">{{ v }}</option></select><i>시</i>
                <select v-model="s.time.m" class="mic-time-sel"><option v-for="v in minutes" :key="v" :value="v">{{ v }}</option></select><i>분</i>
              </div>
            </div>
          </div>
        </div>
        <!-- 확정 줄 — 타입과 무관하게 항상 있다(MOCA 기간 달력 동일) -->
        <div class="mic-foot mic-foot-ok">
          <span class="mic-foot-hint">{{ term.from || term.to ? `${brief(term.from)} ~ ${brief(term.to)}` : '기간을 선택하세요' }}</span>
          <div class="mic-foot-btns">
            <button type="button" class="mic-cancel" @click="cancelPop">취소</button>
            <button type="button" class="mic-ok" @click="okPop">확인</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
