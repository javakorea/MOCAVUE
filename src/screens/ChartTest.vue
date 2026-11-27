<script setup>
import { computed, ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueEchart } from '@teammoca/vue-echart'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 차트 데모 — option 만 넘기면 생성·리사이즈·해제는 컴포넌트가 한다 (React 판 ChartTest 의 축약판, 데이터는 화면 안에서 만든다)
defineProps({ menuInfo: Object })

const REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전']
const seed = ref(1)
const rnd = (i) => Math.round(40 + ((Math.sin(i * 7.3 + seed.value) + 1) / 2) * 160)
const sales = computed(() => REGIONS.map((_, i) => rnd(i)))
const barRef = ref(null)

const barOption = computed(() => ({
  title: { text: '지역별 매출(억)', left: 'center', textStyle: { fontSize: 13 } },
  tooltip: { trigger: 'axis' },
  grid: { left: 40, right: 16, top: 40, bottom: 28 },
  xAxis: { type: 'category', data: REGIONS },
  yAxis: { type: 'value' },
  series: [
    { type: 'bar', name: '매출', data: sales.value, itemStyle: { color: '#3aa76d' } },
    { type: 'line', name: '목표', data: sales.value.map((v) => Math.round(v * 0.9 + 15)), smooth: true },
  ],
}))
const pieOption = computed(() => ({
  title: { text: '지역 비중', left: 'center', textStyle: { fontSize: 13 } },
  tooltip: { trigger: 'item' },
  series: [{ type: 'pie', radius: ['35%', '65%'], top: 20, data: REGIONS.map((n, i) => ({ name: n, value: sales.value[i] })) }],
}))
const info = ref('')
const reload = () => { seed.value++ }
const showSize = () => {
  const c = barRef.value?.getChartObj()
  info.value = c ? `막대 차트 ${c.getWidth()} × ${c.getHeight()}px` : '인스턴스 없음'
}
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:fit:auto">
      <ComTitle :menu="menuInfo" @refresh="reload" />
      <div class="dm-bar">
        <button type="button" class="dm-btn" @click="reload">데이터 바꾸기</button>
        <button type="button" class="dm-btn" @click="showSize">ref.getChartObj() 크기</button>
        <span>{{ info }}</span>
      </div>
      <MocaVueLayout layout="h6:4">
        <MocaVueEchart ref="barRef" :option="barOption" />
        <MocaVueEchart :option="pieOption" />
      </MocaVueLayout>
    </MocaVueLayout>
  </div>
</template>
