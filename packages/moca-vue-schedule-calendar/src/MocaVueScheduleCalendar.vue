<script setup>
import { computed, isVNode, onBeforeUnmount, onMounted, ref, shallowRef, useSlots } from 'vue'
import { mdate } from '@teammoca/vue-input-calendar'
import './MocaVueScheduleCalendar.css'

// MOCA Vue ScheduleCalendar — 월간 일정 달력 (MOCA scheduleCalendar 이식 · React 판과 같은 속성·메서드)
//
// 화면이 하는 일은 셋: ① 월이 바뀌면(monthChange) 그 달 일정 조회 ② schedules 로 넘기기(또는 ref.setData)
// ③ 일자 클릭(dayClick)에서 getDayItems 로 그 날 목록을 꺼내 쓰기 — 연속일정 전개·정렬·바·공휴일/날씨·스와이프는 컴포넌트 몫.
//
// 일정 아이템: { start(필수), end, title, ico, done, crucial, span, bg, fg, mark, time, endTime, seq, data }
// 정렬: ① 완료는 뒤 ② 연속 우선 ③ 시작일 ④ 시작시간(없으면 2359) ⑤ seq 최근 우선
//
// props  schedules · dayInfo · hideOutside · startYm · header · menuButton · todayFlag · dayRenderer · className
//        dayRenderer: (day) => VNode|문자열 (React 판 ReactNode 자리) — 또는 스코프 슬롯 #day="{ day }"
// emits  monthChange(ym) — 초기화 시엔 미발화(첫 조회는 getYm()) · dayClick(day) · menuClick()
// ref    setData · getDayItems · getDayInfo · getYm · setYm · today · next · prev · refresh
const props = defineProps({
  schedules: Array,
  dayInfo: Object,
  hideOutside: { type: Boolean, default: false },
  startYm: [String, Number],
  header: { type: Boolean, default: true },
  menuButton: { type: Boolean, default: false },
  todayFlag: { type: Boolean, default: false },
  dayRenderer: Function,
  className: String,
})
const emit = defineEmits(['monthChange', 'dayClick', 'menuClick'])
const slots = useSlots()

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
const EMPTY_ARR = []
const EMPTY_OBJ = {}

/** 일정 목록 → 일자별 인덱스 — 연속일정을 시작~종료 일자로 전개(pos: one/s/m/e, 최대 100일 가드)하고 정렬 */
const indexSchedules = (list) => {
  const idx = {}
  list.forEach((it) => {
    let s = it.start
    let e = it.end || s
    if (!s) return
    if (e < s) { const t = s; s = e; e = t }
    const span = it.span !== undefined ? !!it.span : s !== e
    let ymd = s
    let guard = 0
    while (ymd <= e && guard++ < 100) {
      const pos = s === e ? 'one' : ymd === s ? 's' : ymd === e ? 'e' : 'm'
      ;(idx[ymd] = idx[ymd] || []).push({ it, span, pos, ymd })
      const next = mdate.addDay(ymd, 1)
      if (!next || next <= ymd) break // 날짜가 아닌 값이면 전진하지 못한다 — 거기서 끊는다
      ymd = next
    }
  })
  const cmp = (a, b) => {
    const A = a.it
    const B = b.it
    if (!A.done !== !B.done) return A.done ? 1 : -1
    if (a.span !== b.span) return a.span ? -1 : 1
    if (A.start !== B.start) return A.start < B.start ? -1 : 1
    const ta = A.time || '2359'
    const tb = B.time || '2359'
    if (ta !== tb) return ta < tb ? -1 : 1
    const sa = String(A.seq ?? '')
    const sb = String(B.seq ?? '')
    return sa > sb ? -1 : sa < sb ? 1 : 0
  }
  Object.keys(idx).forEach((k) => idx[k].sort(cmp))
  return idx
}

/** 그 달 6주 격자 — 앞뒤월 칸을 포함해 항상 42칸 */
const buildMatrix = (ym) => {
  const { firstDow } = mdate.monthMeta(ym)
  const today = mdate.getToday()
  const start = mdate.addDay(`${ym}01`, -firstDow)
  return Array.from({ length: 42 }, (_, i) => {
    const ymd = mdate.addDay(start, i)
    return { ymd, dd: Number(ymd.slice(6, 8)), dow: i % 7, inMonth: ymd.slice(0, 6) === ym, today: ymd === today }
  })
}

const ym = ref(String(props.startYm || mdate.getToday().slice(0, 6)).slice(0, 6))
// 명령형 setData 로 들어온 값(있으면 props 보다 우선) — MOCA 계약과 선언형을 함께 지원
const ov = shallowRef(null)
const list = computed(() => ov.value?.schedules ?? props.schedules ?? EMPTY_ARR)
const info = computed(() => ov.value?.dayInfo ?? props.dayInfo ?? EMPTY_OBJ)
const hideOut = computed(() => ov.value?.hideOutside ?? props.hideOutside)
const nonce = ref(0) // refresh() — dayRenderer 안에서 외부 값을 읽는 화면이 강제로 다시 그릴 때
const idx = computed(() => indexSchedules(list.value))
const matrix = computed(() => buildMatrix(ym.value))

const go = (next) => {
  const v = String(next).slice(0, 6)
  if (v === ym.value) return
  ym.value = v
  emit('monthChange', v)
}

defineExpose({
  setData: (d) => {
    ov.value = { schedules: d?.schedules ?? EMPTY_ARR, dayInfo: d?.dayInfo ?? EMPTY_OBJ, hideOutside: !!d?.hideOutside }
  },
  getDayItems: (ymd) => (idx.value[ymd] ?? []).map((b) => ({ ...b.it, pos: b.pos, ymd: b.ymd })),
  getDayInfo: (ymd) => ({ ...(info.value[ymd] ?? {}) }),
  getYm: () => ym.value,
  setYm: (v) => go(v),
  today: () => go(mdate.getToday().slice(0, 6)),
  next: () => go(mdate.shiftYm(ym.value, 1)),
  prev: () => go(mdate.shiftYm(ym.value, -1)),
  refresh: () => { nonce.value++ },
})

// ── 좌우 스와이프로 월 이동 (모바일 — 마우스는 헤더 버튼으로) ──
const bodyRef = ref(null)
let sx = 0, sy = 0, active = false
const onDown = (e) => {
  if (!e.isPrimary || e.pointerType === 'mouse') return
  sx = e.clientX; sy = e.clientY; active = true
}
const onUp = (e) => {
  if (!active) return
  active = false
  const dx = e.clientX - sx
  const dy = e.clientY - sy
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return
  go(mdate.shiftYm(ym.value, dx < 0 ? 1 : -1)) // 왼쪽으로 밀면 다음 달
}
const onCancel = () => { active = false }
onMounted(() => {
  const el = bodyRef.value
  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointerup', onUp)
  el.addEventListener('pointercancel', onCancel)
})
onBeforeUnmount(() => {
  const el = bodyRef.value
  el?.removeEventListener('pointerdown', onDown)
  el?.removeEventListener('pointerup', onUp)
  el?.removeEventListener('pointercancel', onCancel)
})

// 칸 목록 — 표시 월 밖 칸은 hideOutside 면 일정·메타 없이 날짜만
const cells = computed(() => {
  void nonce.value
  return matrix.value.map((day, ci) => {
    const skip = !day.inMonth && hideOut.value
    return { day, ci, skip, di: skip ? EMPTY_OBJ : (info.value[day.ymd] ?? EMPTY_OBJ), bars: skip ? EMPTY_ARR : (idx.value[day.ymd] ?? EMPTY_ARR) }
  })
})
// 일정 바 표시 — 완료면 배경 없음 + 마커·아이콘 숨김. 제목 공백 제거(좁은 칸에서 글자 수 확보)
const barStyle = (it) => (it.done ? undefined : { background: it.bg || 'var(--msc-primary-l)', color: it.fg || 'var(--msc-text)' })
const markColor = (it) => it.mark || it.fg || 'var(--msc-text)'
const titleOf = (it) => String(it.title ?? '').replace(/\s/g, '')
const extra = (day) => (slots.day ? slots.day({ day }) : props.dayRenderer ? props.dayRenderer(day) : null)
const Node = (p) => (p.node == null ? null : isVNode(p.node) || Array.isArray(p.node) ? p.node : String(p.node))
Node.props = ['node']
const hasExtra = computed(() => !!(slots.day || props.dayRenderer))
</script>

<template>
  <div :class="`msc${className ? ` ${className}` : ''}`">
    <div v-if="header" class="msc-head">
      <button v-if="menuButton" type="button" class="msc-hbtn msc-menu" title="메뉴" @click="emit('menuClick')">☰</button>
      <button type="button" class="msc-hbtn" title="이전 달" @click="go(mdate.shiftYm(ym, -1))">‹</button>
      <span class="msc-title">{{ ym.slice(0, 4) }}.{{ ym.slice(4, 6) }}</span>
      <button type="button" class="msc-hbtn" title="다음 달" @click="go(mdate.shiftYm(ym, 1))">›</button>
      <button type="button" class="msc-hbtn msc-today-btn" title="오늘" @click="go(mdate.getToday().slice(0, 6))">오늘</button>
    </div>

    <div class="msc-week">
      <span v-for="(w, i) in WEEK" :key="w" :class="i === 0 ? 'msc-sun' : i === 6 ? 'msc-sat' : ''">{{ w }}</span>
    </div>

    <div ref="bodyRef" class="msc-body">
      <div
        v-for="c in cells"
        :key="c.day.ymd"
        :class="`msc-day${!c.day.inMonth ? ' msc-out' : ''}${c.day.today ? ' msc-today' : ''}${c.day.dow === 0 ? ' msc-sun' : c.day.dow === 6 ? ' msc-sat' : ''}`"
        @click="emit('dayClick', c.day)"
      >
        <!-- 오늘 깃발 — 첫 주는 위 공간이 없어 칸 안쪽에 세운다(MOCA 동일) -->
        <span v-if="todayFlag && c.day.today && c.day.inMonth" :class="`msc-flag${c.ci < 7 ? ' msc-flag-in' : ''}`">TODAY</span>

        <!-- 날짜 영역 — 공휴일이면 이름을 날짜 위에 얹고 날씨·뱃지를 오른쪽에 둔다 -->
        <span :class="`msc-datewrap${c.di.holi ? ' msc-date-holiday' : ''}`">
          <span v-if="c.di.holi" class="msc-date-top">
            <span class="msc-holi">{{ c.di.holi }}</span>
            <span v-if="c.di.wthr || c.di.badges?.length" class="msc-meta">
              <i v-if="c.di.wthr" class="msc-wthr">{{ c.di.wthr }}</i>
              <i v-if="c.di.badges?.length" class="msc-badge">{{ c.di.badges.join('') }}</i>
            </span>
          </span>
          <span :class="`msc-date${c.day.today ? ' msc-now' : ''}`">{{ c.day.dd }}</span>
          <span v-if="!c.di.holi && (c.di.wthr || c.di.badges?.length)" class="msc-meta">
            <i v-if="c.di.wthr" class="msc-wthr">{{ c.di.wthr }}</i>
            <i v-if="c.di.badges?.length" class="msc-badge">{{ c.di.badges.join('') }}</i>
          </span>
        </span>

        <span v-if="hasExtra && !c.skip" class="msc-dayextra"><Node :node="extra(c.day)" /></span>

        <span class="msc-day-body">
          <span
            v-for="(b, i) in c.bars"
            :key="`${b.it.seq ?? b.it.start}-${i}`"
            :class="`msc-bar msc-bar-${b.pos}${b.it.done ? ' msc-bar-done' : ''}`"
            :style="barStyle(b.it)"
            :title="b.it.title"
          >
            <template v-if="b.pos === 'e'">
              <em>{{ titleOf(b.it) }}</em><template v-if="!b.it.done && b.it.ico">{{ b.it.ico }}</template><i v-if="!b.it.done" class="msc-mark" :style="{ background: markColor(b.it) }" />
            </template>
            <template v-else-if="b.pos !== 'm'">
              <i v-if="!b.it.done" class="msc-mark" :style="{ background: markColor(b.it) }" /><b v-if="b.it.crucial" class="msc-cru">◆</b><template v-if="!b.it.done && b.it.ico">{{ b.it.ico }}</template><em>{{ titleOf(b.it) }}</em>
            </template>
          </span>
        </span>
      </div>
    </div>
  </div>
</template>
