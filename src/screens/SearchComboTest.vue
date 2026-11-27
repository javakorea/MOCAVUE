<script setup>
import { ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueSearchCombo } from '@teammoca/vue-search-combo'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 검색 콤보 데모 — 타이핑으로 좁히기 · displayFormat · 제어 모드 · 검색창 용법(clearOnSelect) · ref (React 판 SearchComboTest 의 축약판)
defineProps({ menuInfo: Object })

const CITIES = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '수원', '창원', '고양', '용인', '성남', '청주', '전주', '천안', '포항', '제주']
const cities = CITIES.map((nm, i) => ({ cd: String(1000 + i * 10), nm }))
const items = Array.from({ length: 300 }, (_, i) => ({ code: `P-${String(i + 1).padStart(4, '0')}`, name: `품목 ${i + 1}호 ${['볼트', '너트', '와셔', '스프링'][i % 4]}` }))

const city = ref('1050')
const picked = ref('')
const log = ref([])
const add = (s) => { log.value = [s, ...log.value].slice(0, 8) }
const comboRef = ref(null)
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto:fit">
      <ComTitle :menu="menuInfo" />
      <div class="dm-cards">
        <div class="dm-card">
          <h4>기본 (비제어 · 도시 18개)</h4>
          <MocaVueSearchCombo ref="comboRef" :list="cities" default-value="1000" :width="220"
            @change="(v, row, changed) => add(`도시 → ${v} ${row.nm} (changed=${changed})`)" />
          <div style="display: flex; gap: 6px">
            <button type="button" class="dm-btn" @click="add(`getValue=${comboRef.getValue()} getLabel=${comboRef.getLabel()}`)">ref.getValue</button>
            <button type="button" class="dm-btn" @click="comboRef.setValue('1100')">setValue(1100)</button>
            <button type="button" class="dm-btn" @click="comboRef.clear()">clear</button>
          </div>
        </div>
        <div class="dm-card">
          <h4>displayFormat + cdKey/nmKey (300건)</h4>
          <MocaVueSearchCombo :list="items" cd-key="code" nm-key="name" display-format="[[value]] [label]" :width="260"
            placeholder="코드나 이름으로 검색" @change="(v) => (picked = v)" />
          <span class="dm-val">값: {{ picked || '-' }}</span>
        </div>
        <div class="dm-card">
          <h4>제어 모드 (v-model:value)</h4>
          <MocaVueSearchCombo v-model:value="city" :list="cities" :width="220" />
          <span class="dm-val">화면 값: {{ city }}</span>
          <button type="button" class="dm-btn" @click="city = '1170'">화면에서 1170(제주)로</button>
        </div>
        <div class="dm-card">
          <h4>검색창 용법 (clearOnSelect) · 읽기전용</h4>
          <MocaVueSearchCombo :list="cities" clear-on-select placeholder="도시 검색" :width="220"
            @change="(v, row) => add(`검색 → ${row.nm}`)" />
          <MocaVueSearchCombo :list="cities" default-value="1010" read-only :width="220" />
        </div>
      </div>
      <div class="dm-log">
        <b>이벤트</b>
        <span v-if="log.length === 0" class="dm-empty">입력칸에 몇 글자 쳐 보세요 (↑↓ · Enter · Esc)</span>
        <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
      </div>
    </MocaVueLayout>
  </div>
</template>
