<script setup>
import { computed, ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueCalendar, mdate } from '@teammoca/vue-input-calendar'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 붙박이 달력 데모 — 공휴일·비영업일(dayInfo) · 주말 휴무 · 범례 · 뷰 전환 · viewChange (React 판 CalendarInlineTest 의 축약판)
// 공휴일은 화면이 알려준다 — 여기서는 화면 안의 고정 목록(실제 화면이면 viewChange 에서 조회)
defineProps({ menuInfo: Object })

const HOLI = {
  '0101': '신정', '0301': '삼일절', '0505': '어린이날', '0606': '현충일', '0815': '광복절',
  '1003': '개천절', '1009': '한글날', '1225': '성탄절',
}
const calRef = ref(null)
const viewYm = ref(mdate.getToday().slice(0, 6))
const picked = ref('')
const log = ref([])
const add = (s) => { log.value = [s, ...log.value].slice(0, 8) }

// 지금 보이는 해의 공휴일 + 그 달 둘째 토요일은 "근무하는 토요일"(off:false 로 주말 휴무 예외) + 25일 마감 뱃지
const dayInfo = computed(() => {
  const y = viewYm.value.slice(0, 4)
  const info = {}
  for (const [md, nm] of Object.entries(HOLI)) info[`${y}${md}`] = { holi: nm, off: true }
  const { firstDow } = mdate.monthMeta(viewYm.value)
  const secondSat = 1 + ((6 - firstDow + 7) % 7) + 7
  info[`${viewYm.value}${String(secondSat).padStart(2, '0')}`] = { off: false, badge: '근무' }
  info[`${viewYm.value}25`] = { ...(info[`${viewYm.value}25`] ?? {}), badge: '마감' }
  return info
})
const onView = (ym, view) => { viewYm.value = ym; add(`viewChange ${ym} (${view})`) }
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:fit:auto">
      <ComTitle :menu="menuInfo" />
      <div class="dm-bar">
        <span>선택: <b>{{ picked || '-' }}</b></span>
        <button type="button" class="dm-btn" @click="calRef.prev()">ref.prev()</button>
        <button type="button" class="dm-btn" @click="calRef.next()">ref.next()</button>
        <button type="button" class="dm-btn" @click="calRef.today()">ref.today() — 이동만</button>
        <button type="button" class="dm-btn" @click="calRef.setValue('20261225')">ref.setValue(20261225)</button>
        <span style="opacity: 0.6">제목을 누르면 월 → 연 목록으로 올라갑니다</span>
      </div>
      <MocaVueLayout layout="h5:5">
        <div style="max-width: 420px">
          <MocaVueCalendar ref="calRef" :day-info="dayInfo" weekend-off legend
            @change="(v) => (picked = v)" @select="(v, view) => add(`select ${v} (${view})`)" @view-change="onView" />
        </div>
        <div class="dm-log">
          <b>이벤트</b>
          <span v-if="log.length === 0" class="dm-empty">날짜를 고르거나 달을 넘겨 보세요</span>
          <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
        </div>
      </MocaVueLayout>
    </MocaVueLayout>
  </div>
</template>
