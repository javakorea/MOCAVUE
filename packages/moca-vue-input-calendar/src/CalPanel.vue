<script setup>
import { computed } from 'vue'
import mdate from './date.js'
import { WEEK, dayCells, pad2 } from './calCore.js'

// 달력 한 판(헤더 + 격자) — 팝업 달력(단일·기간)과 붙박이 달력이 모두 이것을 쓴다 (내부용 · React 판 CalPanel 이식).
// 상태를 갖지 않는 표시 전용 컴포넌트다: 보고 있는 기준(viewYm/decade)과 선택값은 부모가 들고,
// 여기서는 "무엇을 그리고 무엇이 잠기는가"만 계산한다. 콜백은 React 판처럼 함수 props 로 받는다
// (onTitleClick 이 있으면 제목이 버튼이 된다 — 있고 없음이 의미라서 이벤트가 아니라 prop 이다).
const props = defineProps({
  mode: String, // 'day' | 'month' | 'year'
  viewYm: String,
  decade: Number,
  selected: { type: String, default: '' },
  range: Object,
  title: String,
  onPick: Function,
  onMove: Function,
  onToday: Function,
  edge: Object, // { from, to } — 기간의 양 끝
  inRangeSel: Function, // (value) => boolean — 기간 사이 칸
  dayInfo: Object, // { yyyyMMdd: { holi, off, badge, class } }
  weekendOff: { type: Boolean, default: false },
  onTitleClick: Function,
  showHeader: { type: Boolean, default: true },
  showToday: { type: Boolean, default: true },
})

const today = mdate.getToday()
const y4 = computed(() => Number(String(props.viewYm).slice(0, 4)))

// 이동 버튼 잠금 — 갈 곳에 유효한 칸이 하나도 없으면 잠근다(MOCA 동일)
const spanOk = (dir) => {
  const r = props.range
  if (props.mode === 'year') {
    const d = props.decade + dir * 10
    return r.overlaps(`${d}0101`, `${d + 9}1231`)
  }
  if (props.mode === 'month') return r.okYear(y4.value + dir)
  return r.okMonth(mdate.shiftYm(props.viewYm, dir))
}
const todayOk = computed(() => (props.mode === 'day' ? props.range.okMonth(today.slice(0, 6)) : props.range.okYear(today.slice(0, 4))))

/** 그 날이 비영업일인가 — dayInfo.off 가 주말 자동판정보다 우선(off:false 로 예외 지정 가능) */
const isOff = (ymd, info) => (info.off === true)
  || (props.weekendOff && [0, 6].includes(mdate.getDow(ymd)) && info.off !== false)

// 칸 하나의 표시 정보 — 선택/오늘/기간내/잠김/업무표시를 한 곳에서 결정
const cell = (key, value, label, extraClass = '') => {
  const r = props.range
  const mode = props.mode
  const dis = mode === 'day' ? !r.okDay(value) : mode === 'month' ? !r.okMonth(value) : !r.okYear(value)
  const n = value.length
  const isSel = props.selected.slice(0, n) === value
  const e = props.edge
  const isEdge = e && (String(e.from ?? '').slice(0, n) === value || String(e.to ?? '').slice(0, n) === value)
  const isBetween = !isEdge && props.inRangeSel?.(value)
  const info = mode === 'day' && props.dayInfo ? (props.dayInfo[value] ?? {}) : {}
  const off = mode === 'day' ? isOff(value, info) : false
  return {
    key, value, label, dis, info,
    cls: `mic-cell${isSel || isEdge ? ' mic-sel' : ''}${isBetween ? ' mic-between' : ''}` +
      `${today.slice(0, n) === value ? ' mic-today-cell' : ''}${dis ? ' mic-dis' : ''}` +
      `${info.holi ? ' mic-holi' : ''}${off ? ' mic-off' : ''}${info.class ? ` ${info.class}` : ''}${extraClass}`,
  }
}

const cells = computed(() => {
  if (props.mode === 'year') return Array.from({ length: 10 }, (_, i) => props.decade + i).map((y) => cell(y, String(y), y))
  if (props.mode === 'month') {
    return Array.from({ length: 12 }, (_, i) => i + 1).map((m) => cell(m, `${String(props.viewYm).slice(0, 4)}${pad2(m)}`, `${m}월`))
  }
  // 일자 격자 — 빈 칸은 null(6줄 고정 · 빈 칸에도 글자 한 줄을 넣어 높이를 유지한다)
  return dayCells(props.viewYm).map((ymd, i) => {
    if (!ymd) return { key: `e${i}`, empty: true }
    const dow = i % 7
    return cell(ymd, ymd, Number(ymd.slice(6, 8)), dow === 0 ? ' mic-sun' : dow === 6 ? ' mic-sat' : '')
  })
})
</script>

<template>
  <div class="mic-panel">
    <div v-if="showHeader" class="mic-head">
      <button type="button" class="mic-nav" :disabled="!spanOk(-1)" @click="onMove(-1)">‹</button>
      <!-- 제목 — onTitleClick 이 있으면 버튼(한 단계 위 뷰로 올라간다. MOCA 동일) -->
      <button v-if="onTitleClick" type="button" class="mic-title mic-title-btn" title="위 단위로 보기" @click="onTitleClick()">{{ title }}</button>
      <span v-else class="mic-title">{{ title }}</span>
      <button v-if="showToday" type="button" class="mic-today" :disabled="!todayOk" @click="onToday()">오늘</button>
      <button type="button" class="mic-nav" :disabled="!spanOk(1)" @click="onMove(1)">›</button>
    </div>

    <div class="mic-body">
      <div v-if="mode === 'day'" class="mic-week">
        <span v-for="(w, i) in WEEK" :key="w" :class="i === 0 ? 'mic-sun' : i === 6 ? 'mic-sat' : ''">{{ w }}</span>
      </div>
      <div :class="`mic-grid ${mode === 'day' ? 'mic-grid-7' : 'mic-grid-4'}`">
        <template v-for="c in cells" :key="c.key">
          <span v-if="c.empty" class="mic-cell mic-empty">&nbsp;</span>
          <button v-else type="button" :title="c.info.holi || undefined" :class="c.cls" :disabled="c.dis" @click="onPick(c.value)">
            {{ c.label }}
            <span v-if="c.info.holi" class="mic-holinm">{{ c.info.holi }}</span>
            <span v-if="c.info.badge" class="mic-badge">{{ c.info.badge }}</span>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
