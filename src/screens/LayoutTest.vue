<script setup>
import { ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueGrid } from '@teammoca/vue-grid'
import ComTitle from './com/ComTitle.vue'

// 레이아웃 데모 — MOCA layout 컴포넌트의 Vue 판 (React 판 LayoutTest 이식).
// 골격: vfit:fit:auto (타이틀 + 버튼줄 + 본문). 본문은 h3:7 중첩 분할.
// 버튼으로 setRatio 런타임 변경(비율/접기/방향), Alt+L 로 골격 미리보기.
defineProps({ menuInfo: Object })

const DEPTS = ['개발팀', '기획팀', '영업팀', '디자인팀', '인사팀']
const buildRows = (n, tag) => Array.from({ length: n }, (_, i) => ({
  id: i + 1, name: `${tag} ${i + 1}`, dept: DEPTS[i % DEPTS.length], score: 60 + ((i * 17) % 40),
}))
const cols = [
  { key: 'id', title: '번호', width: 60, align: 'center' },
  { key: 'name', title: '이름' },
  { key: 'dept', title: '부서', width: 90, align: 'center' },
  { key: 'score', title: '점수', width: 70, align: 'right' },
]
const RATIOS = ['h3:7', 'h5:5', 'h7:3', 'h0:10', 'v5:5']

const bodyRef = ref(null) // 중첩(본문) 레이아웃 — setRatio 대상
const cur = ref('h3:7')
const left = buildRows(300, '목록')
const right = buildRows(1000, '상세')
const apply = (r) => { bodyRef.value?.setRatio(r); cur.value = r }
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:fit:auto">
      <ComTitle :menu="menuInfo" />
      <!-- fit 칸 — 내용 높이만큼(검색영역 자리). setRatio 데모 버튼들 -->
      <div class="lt-bar">
        <b>본문 분할</b>
        <button v-for="r in RATIOS" :key="r" :class="`lt-btn${cur === r ? ' lt-on' : ''}`" @click="apply(r)">
          {{ r === 'h0:10' ? 'h0:10 (좌측 접기)' : r }}
        </button>
        <span class="lt-hint">Alt+L = 골격 미리보기 (와이어프레임)</span>
      </div>
      <!-- auto 칸 — 남은 높이 전부. 안에서 다시 h3:7 중첩 분할 -->
      <MocaVueLayout ref="bodyRef" layout="h3:7">
        <MocaVueGrid label="목록 (3)" :columns="cols" :data="left" :row-status="false" :del-check="false" />
        <MocaVueGrid label="상세 (7)" :columns="cols" :data="right" search :row-status="false" :del-check="false" />
      </MocaVueLayout>
    </MocaVueLayout>
  </div>
</template>

<style>
.lt-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 10px 12px; border: 1px solid #d8dee5; border-radius: 6px; font-size: 13px; }
.lt-btn { border: 1px solid #c4ccd5; background: transparent; border-radius: 6px;
  padding: 5px 10px; cursor: pointer; font-size: 12px; color: inherit; }
.lt-btn:hover { background: rgba(127, 127, 127, 0.12); }
.lt-on { border-color: #35495e; color: #35495e; font-weight: 700; }
.lt-hint { margin-left: auto; opacity: 0.6; font-size: 12px; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .lt-bar { border-color: #30363d; }
  :root:not([data-theme="light"]) .lt-btn { border-color: #3a424b; }
  :root:not([data-theme="light"]) .lt-on { border-color: #5fd3a0; color: #5fd3a0; }
}
:root[data-theme="dark"] .lt-bar { border-color: #30363d; }
:root[data-theme="dark"] .lt-btn { border-color: #3a424b; }
:root[data-theme="dark"] .lt-on { border-color: #5fd3a0; color: #5fd3a0; }
</style>
