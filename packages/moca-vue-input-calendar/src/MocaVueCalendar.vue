<script setup>
import { computed, ref, watch } from 'vue'
import mdate from './date.js'
import { makeRange, normalize, resolveType } from './calCore.js'
import CalPanel from './CalPanel.vue'
import './MocaVueInputCalendar.css'

// MOCA Vue Calendar — 화면에 늘 펼쳐진 "붙박이" 날짜 선택 달력 (React 판 MocaReactCalendar 이식)
//
// - 뷰 전환: dateType 이 기본 뷰(yyyyMMdd 일자 · yyyyMM 월 · yyyy 연). 제목을 누르면 한 단계 위로, 위 뷰에서 칸을 고르면 아래로.
// - 공휴일·비영업일은 화면이 dayInfo 로 알려준다: { '20260815': { holi:'광복절', off:true, badge:'휴', class:'' } }.
//   weekendOff 로 주말을 비영업일 처리하되 off:false 가 우선. 달을 옮기면 viewChange 가 나가므로 그 자리에서 다시 조회한다.
// - 헤더 [오늘] 은 오늘을 고른다(readOnly 거나 상위 뷰면 이동만). ref.today() 는 이동 전용.
//
// props  dateType · value · defaultValue · dayInfo · weekendOff · legend · startYm · header · todayButton ·
//        dateMin · dateMax · readOnly · className   (React 판과 같다)
// emits  change(value) · update:value · select(value, view) — React 판 onSelect · viewChange(ym, view) — onViewChange
// ref    getValue · setValue · clear · setData · getDayInfo · setDateRange · getDateRange · getViewYm · setViewYm ·
//        today · next · prev · setReadOnly
const props = defineProps({
  dateType: { type: String, default: 'yyyyMMdd' },
  value: { type: [String, Number], default: undefined },
  defaultValue: [String, Number],
  dayInfo: Object,
  weekendOff: { type: Boolean, default: false },
  legend: { type: Boolean, default: false },
  startYm: [String, Number],
  header: { type: Boolean, default: true },
  todayButton: { type: Boolean, default: true },
  dateMin: [String, Number],
  dateMax: [String, Number],
  readOnly: { type: Boolean, default: false },
  className: String,
})
const emit = defineEmits(['change', 'update:value', 'select', 'viewChange'])

const EMPTY_INFO = {}
const type = computed(() => resolveType(props.dateType, 'MocaVueCalendar'))

const inner = ref(normalize(mdate.resolveRelative(props.defaultValue), type.value.digits))
const isControlled = computed(() => props.value !== undefined)
const val = computed(() => (isControlled.value ? normalize(props.value, type.value.digits) : inner.value))

const ro = ref(props.readOnly)
watch(() => props.readOnly, (b) => { ro.value = b })

// 선택가능 범위 — 속성이 기본이고 setDateRange 가 런타임에 덮는다(MOCA 우선순위 규약)
const rangeOv = ref(null)
const effMin = computed(() => (rangeOv.value ? rangeOv.value.min : props.dateMin))
const effMax = computed(() => (rangeOv.value ? rangeOv.value.max : props.dateMax))
const range = computed(() => makeRange(effMin.value, effMax.value))

// 업무 표시 데이터 — props(dayInfo) 또는 setData 로 들어온 것
const dataOv = ref(null)
const info = computed(() => dataOv.value ?? props.dayInfo ?? EMPTY_INFO)

// 지금 보고 있는 뷰와 기준
const view = ref(type.value.mode)
watch(() => type.value.mode, (m) => { view.value = m })
const cursor = ref(String(props.startYm || (val.value ? val.value.slice(0, 6) : mdate.getToday().slice(0, 6))).slice(0, 6))
const decade = ref(Math.floor(Number(cursor.value.slice(0, 4)) / 10) * 10)
const setDecadeOf = (ym) => { decade.value = Math.floor(Number(String(ym).slice(0, 4)) / 10) * 10 }

const commit = (next, fire = true) => {
  const v = normalize(next, type.value.digits)
  if (!range.value.valueOk(v)) return false
  if (!isControlled.value) inner.value = v
  emit('update:value', v)
  emit('change', v)
  if (fire) emit('select', v, view.value)
  return true
}
// 기준 이동 알림 — 화면이 그 달의 공휴일을 다시 조회하는 자리(MOCA onviewchange)
const fireView = (ym, v) => emit('viewChange', String(ym).slice(0, 6), v)

const move = (dir) => {
  if (view.value === 'year') {
    decade.value += dir * 10
    fireView(`${decade.value}01`, view.value)
    return
  }
  if (view.value === 'month') {
    const ym = `${Number(cursor.value.slice(0, 4)) + dir}${cursor.value.slice(4, 6)}`
    cursor.value = ym
    setDecadeOf(ym)
    fireView(ym, view.value)
    return
  }
  cursor.value = mdate.shiftYm(cursor.value, dir)
  fireView(cursor.value, view.value)
}
const moveToToday = () => {
  const t = mdate.getToday()
  if (view.value === 'year') { setDecadeOf(t); fireView(t.slice(0, 6), view.value); return }
  if (t.slice(0, 6) !== cursor.value) { cursor.value = t.slice(0, 6); fireView(cursor.value, view.value) }
}

// 칸 클릭 — 타입의 뷰면 값 확정, 위 뷰면 한 단계 내려간다(MOCA 동일)
const pick = (picked) => {
  if (view.value === type.value.mode) {
    if (ro.value) return // 선택만 잠긴다 — 이동·둘러보기는 그대로
    commit(picked)
    return
  }
  const next = view.value === 'year' ? 'month' : 'day'
  const ym = picked.length >= 6 ? picked.slice(0, 6) : `${picked}01`
  cursor.value = ym
  setDecadeOf(ym)
  view.value = next
  fireView(ym, next)
}
/* 헤더 [오늘] — 오늘을 고른다(달력 3종 같은 동작). 선택이 잠겼거나 상위 뷰면 이동만 */
const goToday = () => {
  if (ro.value || view.value !== type.value.mode) { moveToToday(); return }
  moveToToday()
  pick(mdate.getToday().slice(0, type.value.digits > 8 ? 8 : type.value.digits))
}
// 제목 클릭 — 한 단계 위로(일→월→연)
const drillUp = () => {
  if (view.value === 'year') return
  const next = view.value === 'day' ? 'month' : 'year'
  view.value = next
  fireView(cursor.value, next)
}

defineExpose({
  getValue: () => val.value,
  setValue: (v) => {
    const nv = normalize(v, type.value.digits)
    if (!commit(nv, false)) return false
    if (nv) { // 선택 + "그 값이 보이는 달로 이동" 이 setValue 의 규약(MOCA 동일)
      cursor.value = nv.slice(0, 6).padEnd(6, '0')
      setDecadeOf(nv)
      view.value = type.value.mode
    }
    return true
  },
  clear: () => commit('', false),
  setData: (d) => { dataOv.value = d?.dayInfo ?? {} },
  getDayInfo: (ymd) => ({ ...(info.value[ymd] ?? {}) }),
  setDateRange: (min, max) => { rangeOv.value = { min: min || undefined, max: max || undefined } },
  getDateRange: () => ({ min: effMin.value ?? '', max: effMax.value ?? '' }),
  getViewYm: () => cursor.value,
  setViewYm: (ym) => {
    const next = String(ym).slice(0, 6)
    if (next === cursor.value) return
    cursor.value = next
    setDecadeOf(next)
    fireView(next, view.value)
  },
  today: moveToToday, // 이동만 — 선택값은 건드리지 않는다(MOCA today())
  next: () => move(1),
  prev: () => move(-1),
  setReadOnly: (b) => { ro.value = !!b },
})

const title = computed(() => (view.value === 'year'
  ? `${decade.value} ~ ${decade.value + 9}`
  : view.value === 'month'
    ? `${cursor.value.slice(0, 4)}년`
    : `${cursor.value.slice(0, 4)}년 ${Number(cursor.value.slice(4, 6))}월`))

// 범례 — 일자 뷰에서만, "지금 달력에 실제로 있는 표시만" 설명한다(MOCA _legendHtml)
const legendItems = computed(() => {
  if (!props.legend || view.value !== 'day') return []
  const items = [{ key: 'today', cls: 'mic-lg-today', label: '오늘' }, { key: 'sel', cls: 'mic-lg-sel', label: '선택' }]
  const vals = Object.values(info.value)
  if (vals.some((d) => d?.holi)) items.push({ key: 'holi', cls: 'mic-lg-holi', label: '공휴일' })
  if (props.weekendOff || vals.some((d) => d?.off === true)) items.push({ key: 'off', cls: 'mic-lg-off', label: '비영업일' })
  return items
})
</script>

<template>
  <div :class="`mrc${ro ? ' mrc-ro' : ''}${className ? ` ${className}` : ''}`">
    <CalPanel
      :mode="view"
      :view-ym="cursor"
      :decade="decade"
      :selected="val"
      :range="range"
      :title="title"
      :on-pick="pick"
      :on-move="move"
      :on-today="goToday"
      :day-info="info"
      :weekend-off="weekendOff"
      :on-title-click="view === 'year' ? undefined : drillUp"
      :show-header="header"
      :show-today="todayButton"
    />
    <div v-if="legendItems.length > 0" class="mic-legend">
      <span v-for="it in legendItems" :key="it.key" class="mic-lg"><i :class="it.cls" />{{ it.label }}</span>
    </div>
  </div>
</template>
