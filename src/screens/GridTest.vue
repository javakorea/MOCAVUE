<script setup>
import { markRaw } from 'vue'
import { MocaVueGrid } from '@teammoca/vue-grid'
import { MocaVueLayout } from '@teammoca/vue-layout'
import ComTitle from './com/ComTitle.vue'

// 가상 스크롤 데모 — 10만 행을 만들어도 DOM 에는 보이는 구간만 그려진다 (React 판 GridTest 이식)
defineProps({ menuInfo: Object })

const depts = ['개발팀', '기획팀', '디자인팀', '영업팀', '인사팀']
// 대용량 배열은 markRaw 로 넘긴다 — 반응형 프록시를 씌우지 않아 10만 행도 가볍다
const sampleData = markRaw(Array.from({ length: 100000 }, (_, i) => ({
  id: i + 1,
  name: `사원${i + 1}`,
  dept: depts[i % depts.length],
  salary: (3000 + (i % 50) * 100) * 1000, // 숫자 그대로 — 표시 서식은 컬럼의 format 이 맡는다
  joined: `${2010 + (i % 15)}-${String((i % 12) + 1).padStart(2, '0')}-01`,
  // 행상태 데모 — 데이터에 심어서 표시를 확인한다 (C:신규 U:수정 D:삭제)
  _status: i % 17 === 1 ? 'C' : i % 17 === 2 ? 'U' : i % 17 === 3 ? 'D' : '',
})))

const columns = [
  { key: 'name', title: '이름' }, // 폭 없음 = 남은 폭을 흡수하는 칸
  { key: 'dept', title: '부서', width: 110 },
  // 연봉은 숫자로 들고 format 으로 콤마를 찍는다 — 문자열이면 정렬이 문자 비교로 떨어진다
  { key: 'salary', title: '연봉(원)', width: 130, align: 'right', format: (v) => Number(v).toLocaleString() },
  { key: 'joined', title: '입사일', width: 124 },
]
</script>

<template>
  <!-- 화면 골격 표준: 루트 div(패딩) → MocaVueLayout → ComTitle + 내용 -->
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto">
      <ComTitle :menu="menuInfo" />
      <MocaVueGrid :columns="columns" :data="sampleData" label="대용량 데이터"
        row-height-select search sortable filterable />
    </MocaVueLayout>
  </div>
</template>
