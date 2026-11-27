<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import * as echarts from 'echarts'
import './MocaVueEchart.css'

// MOCA Vue Echart — Apache ECharts 를 감싼 차트 컴포넌트 (MOCA plugins/echart.js 이식 · React 판과 같은 속성·메서드)
//
// 화면은 option 만 넘긴다 — option 문법은 ECharts 그대로이고 래퍼는 인스턴스(생성·리사이즈·해제)만 관리한다.
// - 자동 리사이즈 : ResizeObserver + window resize(레이아웃 setRatio·MDI 가 쏜다)로 chart.resize()
// - 테마 : 'auto'(기본) = OS 다크면 echarts 'dark'. 바뀌면 인스턴스를 다시 만든다(echarts 테마는 init 시점 고정)
// - 해제 : 언마운트 시 dispose
//
// props  option · merge(기본 false = 전체 교체) · theme('auto'|테마명|null) · height · className
// ref    getChart(cb) · getChartObj() · resize() · clear()
const props = defineProps({
  option: Object,
  merge: { type: Boolean, default: false },
  theme: { type: [String, null], default: 'auto' },
  height: [Number, String],
  className: String,
})

const elRef = ref(null)
const chart = shallowRef(null) // echarts 인스턴스는 반응형 프록시로 감싸지 않는다

// OS 다크 감지 — theme="auto" 일 때만 쓴다
const mq = window.matchMedia('(prefers-color-scheme: dark)')
const osDark = ref(mq.matches)
const onMq = () => { osDark.value = mq.matches }
mq.addEventListener('change', onMq)

const resolvedTheme = computed(() => (props.theme === 'auto' ? (osDark.value ? 'dark' : undefined) : props.theme ?? undefined))

let ro = null
const onWinResize = () => chart.value?.resize()
const applyOption = () => {
  const c = chart.value
  if (!c) return
  if (!props.option) { c.clear(); return }
  c.setOption(props.option, !props.merge) // 전체 교체(notMerge)가 기본 (MOCA setValue 동일)
}
const create = () => {
  ro?.disconnect()
  chart.value?.dispose()
  const c = echarts.init(elRef.value, resolvedTheme.value)
  chart.value = c
  // 숨김(0×0) 상태로 마운트돼도 표시되는 순간 ResizeObserver 가 살린다
  ro = new ResizeObserver(() => c.resize())
  ro.observe(elRef.value)
  applyOption()
}
onMounted(() => {
  create()
  window.addEventListener('resize', onWinResize)
})
watch(resolvedTheme, create) // 테마가 바뀌면 다시 만든다(option 도 다시 넣는다)
watch(() => [props.option, props.merge], applyOption)
onBeforeUnmount(() => {
  mq.removeEventListener('change', onMq)
  window.removeEventListener('resize', onWinResize)
  ro?.disconnect()
  chart.value?.dispose()
  chart.value = null
})

defineExpose({
  getChart(cb) {
    if (chart.value && cb) cb(chart.value)
    return chart.value
  },
  getChartObj: () => chart.value,
  resize: () => chart.value?.resize(),
  clear: () => chart.value?.clear(),
})

const px = (v) => (typeof v === 'number' ? `${v}px` : v)
</script>

<template>
  <div ref="elRef" :class="`mre${className ? ` ${className}` : ''}`" :style="height != null ? { height: px(height) } : undefined" />
</template>
