# @teammoca/vue-echart

MOCA Vue Echart — Apache ECharts 래퍼. React 판 `@teammoca/react-echart` 와 같은 속성·메서드. `echarts`(5 이상)가 필요하다.

```vue
<MocaVueEchart ref="chart" :option="option" />   <!-- option 문법은 ECharts 그대로 -->
chart.value.getChart((ec) => ec.dispatchAction({ type: 'highlight', seriesIndex: 0 }))
```

- 속성: `option`(바뀌면 전체 교체) · `merge`(true 면 병합) · `theme`('auto' 기본 = OS 다크면 dark · 테마명 · null) · `height` · `className`
- ref: `getChart(cb)` · `getChartObj()` · `resize()` · `clear()`
- 크기 변화(ResizeObserver · window resize)를 따라 자동으로 resize, 해제 시 dispose.
