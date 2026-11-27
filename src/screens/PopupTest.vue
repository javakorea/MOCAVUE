<script setup>
import { defineAsyncComponent, ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { popup } from '@teammoca/vue-popup'
import ComTitle from './com/ComTitle.vue'

// 팝업 데모 — 팝업 3동사(열기 · data 로 받기 · close 로 닫기)를 눌러 본다 (React 판 PopupTest 의 축약판).
defineProps({ menuInfo: Object })

// 팝업 화면도 지연 로딩할 수 있다 — 업무 화면과 같다
const PopItemSearch = defineAsyncComponent(() => import('./pop/PopItemSearch.vue'))

const keyword = ref('')
const item = ref(null)
const log = ref([])
const add = (s) => { log.value = [`${new Date().toLocaleTimeString()} · ${s}`, ...log.value].slice(0, 8) }

// await 로 받기(권장 — 답에 따라 다음 줄이 갈린다). 취소면 undefined
const openAwait = async () => {
  const row = await popup.open(PopItemSearch, { title: '품목 검색', width: 640, data: { keyword: keyword.value } })
  if (row) { item.value = row; add(`await → ${row.ITEM_NM}`) } else add('await → 취소')
}
// 콜백(MOCA openPop 호환) — 취소면 콜백이 불리지 않는다
const openCallback = () => {
  popup.open(PopItemSearch, { title: '품목 검색 (콜백)', width: 640, data: { keyword: keyword.value },
    callback: (row) => { item.value = row; add(`callback → ${row.ITEM_NM}`) } })
}
// 모달 없이 — 뒤 화면을 계속 쓸 수 있다. 제목바를 잡아 옮긴다
const openModeless = () => {
  popup.open(PopItemSearch, { title: '품목 검색 (모달 없음)', width: 600, height: 460, modal: false,
    callback: (row) => { item.value = row; add(`모달 없음 → ${row.ITEM_NM}`) } })
}
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:fit:auto">
      <ComTitle :menu="menuInfo" />
      <div class="pt-bar">
        <label>검색어</label>
        <input v-model="keyword" placeholder="팝업에 넘길 값 (data.keyword)" />
        <button type="button" class="pt-btn" @click="openAwait">품목 검색 (await)</button>
        <button type="button" class="pt-btn" @click="openCallback">콜백으로</button>
        <button type="button" class="pt-btn" @click="openModeless">모달 없이</button>
        <span class="pt-sel">선택: <b>{{ item ? `${item.ITEM_NM} (${item.ITEM_CD})` : '없음' }}</b></span>
      </div>
      <div class="mt-log">
        <b>결과</b>
        <span v-if="log.length === 0" class="mt-empty">버튼을 눌러 팝업을 열어 보세요</span>
        <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
      </div>
    </MocaVueLayout>
  </div>
</template>

<style>
.pt-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 12px;
  border: 1px solid #d8dee5; border-radius: 6px; font-size: 12.5px; }
.pt-bar input { padding: 5px 8px; border: 1px solid #c4ccd5; border-radius: 5px; font-size: 12px;
  background: transparent; color: inherit; width: 200px; }
.pt-btn { border: 1px solid #c4ccd5; background: transparent; border-radius: 6px; padding: 6px 12px;
  cursor: pointer; font-size: 12.5px; color: inherit; }
.pt-btn:hover { background: rgba(127, 127, 127, 0.12); }
.pt-sel { margin-left: auto; }
.mt-log { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; font-size: 12.5px;
  border: 1px dashed #d8dee5; border-radius: 6px; overflow: auto; }
.mt-empty { opacity: 0.6; }
:root[data-theme="dark"] .pt-bar, :root[data-theme="dark"] .mt-log { border-color: #30363d; }
:root[data-theme="dark"] .pt-bar input, :root[data-theme="dark"] .pt-btn { border-color: #3a424b; }
</style>
