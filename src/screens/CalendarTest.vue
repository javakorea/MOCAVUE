<script setup>
import { ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueInputCalendar, mdate } from '@teammoca/vue-input-calendar'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 날짜 선택 데모 — dateType 5종 · 상대일 기본값 · 선택범위 · ref API (React 판 CalendarTest 의 축약판)
defineProps({ menuInfo: Object })

const today = mdate.getToday()
const cases = [
  { key: 'd', title: '일자 (yyyyMMdd · 기본값 오늘)', dateType: 'yyyyMMdd', defaultValue: '오늘' },
  { key: 'm', title: '연월 (yyyyMM)', dateType: 'yyyyMM', defaultValue: '당월' },
  { key: 'y', title: '연 (yyyy)', dateType: 'yyyy', defaultValue: today.slice(0, 4) },
  { key: 'dt', title: '일시 분 (yyyyMMddHHmm)', dateType: 'yyyyMMddHHmm', defaultValue: `${today}0930` },
  { key: 'r', title: `범위 제한 (오늘 ±7일)`, dateType: 'yyyyMMdd', defaultValue: '오늘', dateMin: mdate.addDay(today, -7), dateMax: mdate.addDay(today, 7) },
]
const values = ref({})
const log = ref([])
const add = (s) => { log.value = [s, ...log.value].slice(0, 8) }

// 제어 모드(v-model:value) — 값을 화면이 소유한다
const ctl = ref(today)
const calRefs = {} // 반응형이 아닌 그릇 — 함수 ref 가 렌더마다 다시 꽂혀도 다시 그리기를 부르지 않게
const setBy = (key, v) => { calRefs[key]?.setValue(v); add(`ref.setValue(${v}) → getValue() = ${calRefs[key]?.getValue()}`) }
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto:fit">
      <ComTitle :menu="menuInfo" />
      <div class="dm-cards">
        <div v-for="c in cases" :key="c.key" class="dm-card">
          <h4>{{ c.title }}</h4>
          <MocaVueInputCalendar
            :ref="(el) => (calRefs[c.key] = el)"
            :date-type="c.dateType"
            :default-value="c.defaultValue"
            :date-min="c.dateMin"
            :date-max="c.dateMax"
            @change="(v) => (values[c.key] = v)"
            @date-selected="(v) => add(`${c.title} → dateSelected ${v}`)"
          />
          <span class="dm-val">값: {{ values[c.key] ?? '(아직 변경 없음)' }}</span>
        </div>
        <div class="dm-card">
          <h4>제어 모드 (v-model:value)</h4>
          <MocaVueInputCalendar v-model:value="ctl" />
          <span class="dm-val">화면 값: {{ ctl }}</span>
          <div style="display: flex; gap: 6px">
            <button type="button" class="dm-btn" @click="ctl = mdate.addDay(ctl || today, 1)">하루 뒤로</button>
            <button type="button" class="dm-btn" @click="setBy('d', '20261225')">일자 칸 ref.setValue</button>
          </div>
        </div>
      </div>
      <div class="dm-log">
        <b>이벤트</b>
        <span v-if="log.length === 0" class="dm-empty">달력을 열어 날짜를 골라 보세요</span>
        <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
      </div>
    </MocaVueLayout>
  </div>
</template>
