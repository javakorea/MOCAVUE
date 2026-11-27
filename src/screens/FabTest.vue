<script setup>
import { ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { MocaVueFloatingButton } from '@teammoca/vue-floating-button'
import ComTitle from './com/ComTitle.vue'
import './demo.css'

// 플로팅 버튼 데모 — 원형/알약형 · 4모서리 · 아이콘 4형태 · 꾹 눌러 옮기기 (React 판 FabTest 의 축약판)
// absolute 로 아래 영역 안에 띄운다(fixed 면 화면 전체 기준이라 다른 탭에도 떠 있게 된다)
defineProps({ menuInfo: Object })
const log = ref([])
const add = (s) => { log.value = [`${new Date().toLocaleTimeString()} · ${s}`, ...log.value].slice(0, 8) }
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:auto:fit">
      <ComTitle :menu="menuInfo" />
      <div class="dm-card" style="position: relative; min-height: 260px">
        <h4>버튼을 누르면 아래에 기록됩니다 · 꾹(0.35초) 누른 채 끌면 옮겨집니다</h4>
        <MocaVueFloatingButton absolute @click="add('기본(plus · 우하단)')" />
        <MocaVueFloatingButton absolute position="lb" label="새 글" icon="✏️" @click="add('알약형 + 글리프 아이콘 · 좌하단')" />
        <MocaVueFloatingButton absolute position="rt" icon="⭐" bg-color="#f2b705" color="#2b2100" @click="add('색 지정 · 우상단')" />
        <MocaVueFloatingButton absolute position="lt" label="고정" :draggable="false" @click="add('드래그 끔 · 좌상단')" />
      </div>
      <div class="dm-log">
        <b>이벤트</b>
        <span v-if="log.length === 0" class="dm-empty">버튼을 눌러 보세요</span>
        <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
      </div>
    </MocaVueLayout>
  </div>
</template>
