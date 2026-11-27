<script setup>
import { computed, ref } from 'vue'
import { MocaVueGrid } from '@teammoca/vue-grid'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { msgbox } from '@teammoca/vue-msgbox'

// 품목 검색 팝업 — MOCA /ui/page/POP_ITEMSEARCH.html 대응 (React 판 PopItemSearch 이식).
//   받는다  props.data = { keyword }   ← 호출측 popup.open 의 data (MOCA getParameter())
//   돌려준다 close(선택행) → 호출측 callback/await 로 전달 · 그냥 close() → 취소(콜백 미발화)
// 골격은 업무 화면과 같이 레이아웃으로 짠다: vfit:auto:fit (검색 · 목록 · 버튼).
const props = defineProps({ data: Object, close: Function })

const ITEM = [
  { ITEM_CD: 'A-1001', ITEM_NM: '무선 마우스', SPEC: '2.4G / 정숙형', UNIT: 'EA', PRICE: 18900 },
  { ITEM_CD: 'A-1002', ITEM_NM: '기계식 키보드', SPEC: '적축 / 텐키리스', UNIT: 'EA', PRICE: 89000 },
  { ITEM_CD: 'A-1003', ITEM_NM: '27인치 모니터', SPEC: 'QHD / 75Hz', UNIT: 'EA', PRICE: 249000 },
  { ITEM_CD: 'B-2001', ITEM_NM: 'USB-C 허브', SPEC: '7포트 / PD', UNIT: 'EA', PRICE: 42000 },
  { ITEM_CD: 'B-2002', ITEM_NM: '노트북 거치대', SPEC: '알루미늄', UNIT: 'EA', PRICE: 32000 },
  { ITEM_CD: 'C-3001', ITEM_NM: 'A4 복사용지', SPEC: '80g / 2500매', UNIT: 'BOX', PRICE: 26500 },
  { ITEM_CD: 'C-3002', ITEM_NM: '토너 카트리지', SPEC: '검정 / 대용량', UNIT: 'EA', PRICE: 118000 },
  { ITEM_CD: 'D-4001', ITEM_NM: '회의용 화이트보드', SPEC: '1200x900', UNIT: 'EA', PRICE: 96000 },
]
const comma = (v) => (v == null ? '' : Number(v).toLocaleString())
const columns = [
  { key: 'ITEM_CD', title: '코드', width: 80 },
  { key: 'ITEM_NM', title: '품목명', width: 150 },
  { key: 'SPEC', title: '규격' },
  { key: 'UNIT', title: '단위', width: 50, align: 'center' },
  { key: 'PRICE', title: '단가', width: 90, align: 'right', format: comma },
]

const kw = ref(props.data?.keyword ?? '')
const sel = ref(null)
const rows = computed(() => {
  const q = kw.value.trim()
  if (!q) return ITEM
  const up = q.toUpperCase()
  return ITEM.filter((r) => r.ITEM_NM.includes(q) || r.ITEM_CD.includes(up))
})
const pick = () => {
  if (!sel.value) { msgbox.alert('품목을 선택하세요.'); return }
  props.close(sel.value) // 선택행을 그대로 돌려준다 — 반영은 호출측 몫
}
const vFocus = { mounted: (el) => el.focus() }
</script>

<template>
  <!-- minHeight 가 목록 팝업의 핵심 — 호출측이 height 를 안 주면 팝업은 내용 높이로 잡혀 auto 칸이 0 이 된다 -->
  <div style="height: 100%; min-height: 400px; padding: 10px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto:fit" :gap="8" :wireframe-button="false">
      <div class="pis-search">
        <label>품목명/코드</label>
        <input v-model="kw" v-focus placeholder="검색어" />
      </div>
      <MocaVueGrid :columns="columns" :data="rows" :row-status="false" :del-check="false" @row-selected="(row) => (sel = row)" />
      <div class="pis-btns">
        <button class="pis-btn pis-primary" @click="pick">선택</button>
        <button class="pis-btn" @click="close()">닫기</button>
      </div>
    </MocaVueLayout>
  </div>
</template>

<style>
.pis-search { display: flex; align-items: center; gap: 8px; font-size: 12.5px; }
.pis-search label { color: #5a6b7c; }
.pis-search input { flex: 1; min-width: 0; padding: 5px 8px; border: 1px solid #c4ccd5;
  border-radius: 5px; font-size: 12px; background: transparent; color: inherit; }
.pis-btns { display: flex; justify-content: flex-end; gap: 6px; }
.pis-btn { border: 1px solid #c4ccd5; background: transparent; border-radius: 5px;
  padding: 5px 14px; font-size: 12.5px; color: inherit; cursor: pointer; }
.pis-btn:hover { background: rgba(127,127,127,0.12); }
.pis-primary { background: #2f9e6b; border-color: #2f9e6b; color: #fff; font-weight: 700; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .pis-search label { color: #9ba6b1; }
  :root:not([data-theme="light"]) .pis-search input, :root:not([data-theme="light"]) .pis-btn { border-color: #3a424b; }
  :root:not([data-theme="light"]) .pis-primary { background: #42b883; border-color: #42b883; color: #0c1a12; }
}
:root[data-theme="dark"] .pis-search label { color: #9ba6b1; }
:root[data-theme="dark"] .pis-search input, :root[data-theme="dark"] .pis-btn { border-color: #3a424b; }
:root[data-theme="dark"] .pis-primary { background: #42b883; border-color: #42b883; color: #0c1a12; }
</style>
