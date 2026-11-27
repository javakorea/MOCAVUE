<script setup>
import { reactive, ref } from 'vue'
import { MocaVueGrid } from '@teammoca/vue-grid'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { useSelect } from '@teammoca/vue-tran'
import ComTitle from './com/ComTitle.vue'

// 사용자 목록 — 실 데이터: MOCA 서버(8080)의 selectDemoUserList 로 TDEMO_USER 를 조회한다 (React 판 UserList 이식).
// 검색조건(이름·부서)을 reactive 로 두고 useSelect 에 넘기면 값이 바뀔 때 자동 재조회된다.
// 서버 없이(오프라인 둘러보기) 열면 "조회 실패" 가 보인다 — 정상이다.
defineProps({ menuInfo: Object })

const columns = [
  { key: 'USER_ID', title: '사용자ID', width: 110 },
  { key: 'USER_NM', title: '이름', width: 100 },
  { key: 'DEPT_NM', title: '부서', width: 110, align: 'center' },
  { key: 'POSITION_NM', title: '직위', width: 90, align: 'center' },
  { key: 'EMAIL', title: '이메일' },
  { key: 'PHONE_NO', title: '연락처', width: 130, align: 'center' },
  { key: 'USE_YN', title: '사용', width: 50, align: 'center' },
  { key: 'REG_DT', title: '등록일', width: 96, align: 'center' },
]

const q = reactive({ USER_NM: '', DEPT_NM: '' })
const { rows, loading, error, reload } = useSelect('selectDemoUserList', q)
const selected = ref(null)
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:fit:auto">
      <ComTitle :menu="menuInfo" @refresh="reload" />
      <div class="ul-search">
        <label>이름</label>
        <input v-model="q.USER_NM" placeholder="이름 검색" />
        <label>부서</label>
        <input v-model="q.DEPT_NM" placeholder="부서 검색" />
        <span class="ul-state">
          {{ loading ? '조회중…' : error ? `조회 실패: ${error.message}` : `${rows.length}명` }}
          {{ selected ? ` · 선택: ${selected.USER_NM}(${selected.DEPT_NM})` : '' }}
        </span>
      </div>
      <MocaVueGrid label="사용자 목록" :columns="columns" :data="rows" search :row-status="false" :del-check="false"
        @row-selected="(row) => (selected = row)" />
    </MocaVueLayout>
  </div>
</template>

<style>
.ul-search { display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 9px 12px; border: 1px solid #d8dee5; border-radius: 6px; font-size: 13px; }
.ul-search label { color: #6b7280; }
.ul-search input { padding: 5px 8px; border: 1px solid #c4ccd5; border-radius: 5px;
  font-size: 12px; background: transparent; color: inherit; width: 130px; }
.ul-state { margin-left: auto; font-size: 12px; opacity: 0.7; }
:root[data-theme="dark"] .ul-search { border-color: #30363d; }
:root[data-theme="dark"] .ul-search input { border-color: #3a424b; background: #141619; }
</style>
