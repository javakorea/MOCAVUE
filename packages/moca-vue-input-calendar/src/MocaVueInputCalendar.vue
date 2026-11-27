<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import mdate from './date.js'
import { format, makeRange, normalize, pad2, resolveType } from './calCore.js'
import CalPanel from './CalPanel.vue'
import './MocaVueInputCalendar.css'

// MOCA Vue InputCalendar — 입력칸 + 달력 팝업으로 날짜를 고르는 컴포넌트 (React 판 MocaReactInputCalendar 이식)
//
// dateType 하나가 값 자릿수 · 팝업 모드 · 기본 표시형식을 정한다:
//   yyyy(연) · yyyyMM(연월) · yyyyMMdd(일자, 기본) · yyyyMMddHHmm · yyyyMMddHHmmss (별칭 year/month/date/day/datetime)
// 값은 숫자만 있는 문자열, 화면 표시는 displayFormat 의 '#' 마스크.
//
// props  dateType · value · defaultValue(숫자문자열 또는 '오늘'·'7일전'·'당월' 같은 상대일) · displayFormat ·
//        dateMin · dateMax · readOnly · placeholder · className · width (style 은 루트로 그대로 전달된다)   (React 판과 같다)
// emits  change(value)       — React 판 onChange (값이 바뀔 때). update:value 도 같이 낸다(v-model:value)
//        dateSelected(value) — React 판 onDateSelected (팝업 선택·타이핑 확정)
// ref    getValue · setValue · setReadOnly · clear · focus
const props = defineProps({
  dateType: { type: String, default: 'yyyyMMdd' },
  value: { type: [String, Number], default: undefined },
  defaultValue: [String, Number],
  displayFormat: String,
  dateMin: [String, Number],
  dateMax: [String, Number],
  readOnly: { type: Boolean, default: false },
  placeholder: String,
  className: String,
  width: [Number, String],
})
const emit = defineEmits(['change', 'update:value', 'dateSelected'])

const type = computed(() => resolveType(props.dateType))
const mask = computed(() => props.displayFormat ?? type.value.fmt)
const range = computed(() => makeRange(props.dateMin, props.dateMax))

// 비제어 초기값 — 상대일 표현을 해석해 타입 자릿수로 맞춘다
const inner = ref(normalize(mdate.resolveRelative(props.defaultValue), type.value.digits))
const isControlled = computed(() => props.value !== undefined)
const val = computed(() => (isControlled.value ? normalize(props.value, type.value.digits) : inner.value))

const ro = ref(props.readOnly)
watch(() => props.readOnly, (b) => { ro.value = b })

const open = ref(false)
const text = ref('') // 타이핑 중 원문(확정 전)
const typing = ref(false)
const rootRef = ref(null)
const inputRef = ref(null)
const popRef = ref(null)

// 팝업 상태 — 보고 있는 기준(연월/연대)과 시각 선택값
const viewYm = ref((val.value || mdate.getToday()).slice(0, 6))
const decade = ref(Math.floor(Number((val.value || mdate.getToday()).slice(0, 4)) / 10) * 10)
const time = ref({ h: val.value.slice(8, 10) || '00', m: val.value.slice(10, 12) || '00', s: val.value.slice(12, 14) || '00' })

const commit = (next, fire = true) => {
  const v = normalize(next, type.value.digits)
  if (!range.value.valueOk(v)) return false // 범위 밖 — 거부(MOCA 동일)
  if (!isControlled.value) inner.value = v
  emit('update:value', v)
  emit('change', v)
  if (fire) emit('dateSelected', v)
  return true
}

defineExpose({
  getValue: () => val.value,
  setValue: (v) => commit(v, false), // API 세팅은 이벤트(dateSelected) 미발화 (MOCA setValue 동일)
  setReadOnly: (b) => { ro.value = !!b },
  clear: () => commit('', false),
  focus: () => inputRef.value?.focus(),
})

// 팝업 열기 — 기준 위치(보는 달·연대)와 시각을 현재 값으로 맞춘 뒤 연다
const openPop = () => {
  const base = val.value || mdate.getToday()
  viewYm.value = base.slice(0, 6)
  decade.value = Math.floor(Number(base.slice(0, 4)) / 10) * 10
  if (type.value.timeParts > 0) {
    time.value = { h: val.value.slice(8, 10) || '00', m: val.value.slice(10, 12) || '00', s: val.value.slice(12, 14) || '00' }
  }
  open.value = true
}

// ── 팝업 위치 — body 로 Teleport + fixed (overflow:auto 영역 안에서 잘리지 않게) ──
const pos = ref({ top: 0, left: 0 })
const place = () => {
  const box = rootRef.value?.getBoundingClientRect()
  if (!box) return
  const ph = popRef.value?.offsetHeight ?? 250
  const pw = popRef.value?.offsetWidth ?? 240
  const below = box.bottom + 2
  const flipUp = below + ph > window.innerHeight && box.top - 2 - ph >= 0
  pos.value = { top: flipUp ? box.top - 2 - ph : below, left: Math.max(4, Math.min(box.left, window.innerWidth - pw - 4)) }
}

// 바깥 클릭 · ESC 로 닫기 + 스크롤·리사이즈 따라가기 — 팝업은 body 에 있으므로 두 영역을 다 본다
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
const tPart = () => `${time.value.h}${time.value.m}${type.value.timeParts === 3 ? time.value.s : ''}`

const pick = (picked) => {
  if (type.value.timeParts === 0) {
    if (commit(picked)) open.value = false
    return
  }
  commit(`${picked}${tPart()}`, false) // 일시 타입 — 날짜만 갱신하고 [확인]으로 확정 (MOCA 동일)
}
const confirmTime = () => {
  const base = (val.value || today).slice(0, 8)
  if (commit(`${base}${tPart()}`)) open.value = false
}
/* [오늘] — 오늘을 고른다(보기만 옮기지 않는다). 고르는 단위(연/월/일)에 맞춰 잘라 넣는다 */
const goToday = () => pick(today.slice(0, type.value.digits > 8 ? 8 : type.value.digits))

const move = (dir) => {
  if (type.value.mode === 'year') decade.value += dir * 10
  else if (type.value.mode === 'month') viewYm.value = mdate.shiftYm(viewYm.value, dir * 12)
  else viewYm.value = mdate.shiftYm(viewYm.value, dir)
}

const title = computed(() => (type.value.mode === 'year'
  ? `${decade.value} ~ ${decade.value + 9}`
  : type.value.mode === 'month'
    ? `${String(viewYm.value).slice(0, 4)}년`
    : `${String(viewYm.value).slice(0, 4)}년 ${Number(String(viewYm.value).slice(4, 6))}월`))

const hours = Array.from({ length: 24 }, (_, i) => pad2(i))
const minutes = Array.from({ length: 60 }, (_, i) => pad2(i))

const onInput = (e) => { typing.value = true; text.value = e.target.value }
const onBlur = () => {
  if (!typing.value) return
  typing.value = false
  const digits = text.value.replace(/[^\d]/g, '')
  if (digits === '') { commit(''); return }
  if (!commit(digits)) {
    // 범위 밖 타이핑 — 값은 그대로 두고 표시만 되돌린다(MOCA 도 확정 시 거부)
    console.warn(`MocaVueInputCalendar: 입력값 ${digits} 은 선택가능 범위(${props.dateMin ?? '-'} ~ ${props.dateMax ?? '-'}) 밖입니다.`)
  }
}
const px = (v) => (typeof v === 'number' ? `${v}px` : v)
</script>

<template>
  <div ref="rootRef" :class="`mic${ro ? ' mic-ro' : ''}${className ? ` ${className}` : ''}`" :style="width ? { width: px(width) } : undefined">
    <div class="mic-box">
      <input
        ref="inputRef"
        class="mic-input"
        type="text"
        :value="typing ? text : format(val, mask)"
        :placeholder="placeholder ?? mask.replace(/#/g, '0')"
        :readonly="ro"
        :maxlength="mask.length || type.digits"
        @input="onInput"
        @blur="onBlur"
        @keydown.enter="$event.currentTarget.blur()"
      />
      <button type="button" class="mic-btn" title="달력" :disabled="ro" @click="open ? (open = false) : openPop()">📅</button>
    </div>

    <Teleport to="body">
      <div v-if="open && !ro" ref="popRef" class="mic-pop" :style="{ top: `${pos.top}px`, left: `${pos.left}px` }">
        <CalPanel
          :mode="type.mode"
          :view-ym="viewYm"
          :decade="decade"
          :selected="val"
          :range="range"
          :title="title"
          :on-pick="pick"
          :on-move="move"
          :on-today="goToday"
        />
        <!-- 시각 선택 + 확인 — 일시 타입만. 초는 고르지 않는다(값의 초 자리는 열 때 읽은 것을 유지) -->
        <div v-if="type.timeParts > 0" class="mic-foot">
          <div class="mic-time">
            <select v-model="time.h" class="mic-time-sel"><option v-for="v in hours" :key="v" :value="v">{{ v }}</option></select><i>시</i>
            <select v-model="time.m" class="mic-time-sel"><option v-for="v in minutes" :key="v" :value="v">{{ v }}</option></select><i>분</i>
          </div>
          <button type="button" class="mic-ok" @click="confirmTime">확인</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
