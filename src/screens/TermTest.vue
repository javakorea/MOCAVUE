<script setup>
import { ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueMultiCalendar } from '@teammoca/vue-input-calendar'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 기간 선택 데모 — 빠른선택 · 최대 기간 · 일시 · v-model:from/to (React 판 TermTest 의 축약판)
defineProps({ menuInfo: Object })

const terms = ref({})
const log = ref([])
const add = (s) => { log.value = [s, ...log.value].slice(0, 8) }
const from = ref('')
const to = ref('')
const termRef = ref(null)
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto:fit">
      <ComTitle :menu="menuInfo" />
      <div class="dm-cards">
        <div class="dm-card">
          <h4>기본 (당월 · 빠른선택 10종)</h4>
          <MocaVueMultiCalendar ref="termRef" default-value="당월" @change="(t) => (terms.a = t)"
            @term-selected="(t) => add(`기본 → termSelected ${t.from} ~ ${t.to}`)" />
          <span class="dm-val">{{ terms.a ? `${terms.a.from} ~ ${terms.a.to}` : '(아직 변경 없음)' }}</span>
          <button type="button" class="dm-btn" @click="add(`ref.getTerm() = ${JSON.stringify(termRef.getTerm())}`)">ref.getTerm()</button>
        </div>
        <div class="dm-card">
          <h4>최대 3개월 (maxTermByMonth=3)</h4>
          <MocaVueMultiCalendar default-value="전월" :max-term-by-month="3" quick-items="당월,전월,당분기,전분기"
            @term-selected="(t) => add(`최대 3개월 → ${t.from} ~ ${t.to}`)" />
        </div>
        <div class="dm-card">
          <h4>연월 기간 (yyyyMM)</h4>
          <MocaVueMultiCalendar date-type="yyyyMM" default-value="당년" :quick-items="false"
            @term-selected="(t) => add(`연월 → ${t.from} ~ ${t.to}`)" />
        </div>
        <div class="dm-card">
          <h4>일시 (yyyyMMddHHmm)</h4>
          <MocaVueMultiCalendar date-type="yyyyMMddHHmm" default-value="오늘"
            @term-selected="(t) => add(`일시 → ${t.from} ~ ${t.to}`)" />
        </div>
        <div class="dm-card">
          <h4>제어 모드 (v-model:from · v-model:to)</h4>
          <MocaVueMultiCalendar v-model:from="from" v-model:to="to" />
          <span class="dm-val">화면 값: {{ from || '-' }} ~ {{ to || '-' }}</span>
        </div>
      </div>
      <div class="dm-log">
        <b>이벤트</b>
        <span v-if="log.length === 0" class="dm-empty">달력을 열어 기간을 고르고 [확인]을 눌러 보세요</span>
        <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
      </div>
    </MocaVueLayout>
  </div>
</template>
