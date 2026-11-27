<script setup>
import { h, ref, shallowRef } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueScheduleCalendar } from '@teammoca/vue-schedule-calendar'
import { mdate } from '@teammoca/vue-input-calendar'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 일정 달력 데모 — 화면이 하는 일 셋: ① monthChange 에서 그 달 일정 "조회" ② schedules 로 넘기기 ③ dayClick 에서 getDayItems
// (React 판 ScheduleTest 의 축약판 — 조회는 화면 안에서 만드는 가짜 데이터)
defineProps({ menuInfo: Object })

const COLORS = [['#e3f2ff', '#35495e'], ['#e8f7ee', '#1f7a4a'], ['#fff2e0', '#9a5a08'], ['#f3e8ff', '#6b3fa0']]
const TITLES = ['주간 회의', '고객 미팅', '배포 준비', '코드 리뷰', '교육', '출장', '보고서 작성', '워크숍']
/** 그 달 일정 "조회" — 달마다 같은 결과가 나오게 연월로 씨앗을 만든다 */
const fetchMonth = (ym) => {
  const out = []
  const seed = Number(ym) % 97
  const days = mdate.monthMeta(ym).days
  for (let i = 0; i < 14; i++) {
    const d = 1 + ((i * 7 + seed) % days)
    const len = i % 5 === 0 ? 3 : 1
    const start = `${ym}${String(d).padStart(2, '0')}`
    const [bg, fg] = COLORS[i % COLORS.length]
    out.push({
      start, end: len > 1 ? mdate.addDay(start, len - 1) : start, title: TITLES[(i + seed) % TITLES.length],
      time: `${String(9 + (i % 8)).padStart(2, '0')}00`, bg, fg, done: i % 6 === 3, crucial: i % 7 === 2, seq: i, ico: i % 4 === 1 ? '📌' : '',
    })
  }
  const today = mdate.getToday()
  if (today.slice(0, 6) === ym) out.push({ start: today, title: '오늘 할 일', bg: '#ffe4e6', fg: '#a1213a', crucial: true, seq: 99 })
  return out
}

const calRef = ref(null)
const ym0 = mdate.getToday().slice(0, 6)
const schedules = shallowRef(fetchMonth(ym0)) // 첫 조회는 화면이 직접(monthChange 는 초기화 때 안 나간다)
const dayInfo = { [`${ym0}15`]: { holi: '창립기념일', wthr: '☀️' }, [`${ym0}20`]: { wthr: '🌧️', badges: ['🎂'] } }
const picked = ref(null)
const items = ref([])
const onMonth = (ym) => { schedules.value = fetchMonth(ym) }
const onDay = (day) => { picked.value = day.ymd; items.value = calRef.value.getDayItems(day.ymd) }
const dayRenderer = (day) => (day.dow === 5 && day.inMonth ? h('small', { style: 'opacity:.55;font-size:10px' }, '불금') : null)
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto">
      <ComTitle :menu="menuInfo" />
      <MocaVueLayout layout="h7:3">
        <MocaVueScheduleCalendar ref="calRef" :schedules="schedules" :day-info="dayInfo" today-flag menu-button
          :day-renderer="dayRenderer" @month-change="onMonth" @day-click="onDay" @menu-click="picked = '(메뉴 버튼)'" />
        <div class="dm-log">
          <b>{{ picked ? `${picked} 일정 ${items.length}건` : '날짜를 누르세요' }}</b>
          <span v-for="(it, i) in items" :key="i">
            {{ it.time ? `${it.time.slice(0, 2)}:${it.time.slice(2)}` : '--:--' }} · {{ it.title }}
            {{ it.done ? '(완료)' : '' }}{{ it.crucial ? ' ◆' : '' }} · {{ it.pos }}
          </span>
        </div>
      </MocaVueLayout>
    </MocaVueLayout>
  </div>
</template>
