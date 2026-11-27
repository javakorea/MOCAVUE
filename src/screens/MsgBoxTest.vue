<script setup>
import { h, ref } from 'vue'
import { MocaVueLayout } from '@teammoca/vue-layout'
import { msgbox } from '@teammoca/vue-msgbox'
import ComTitle from './com/ComTitle.vue'

// 메시지박스 데모 — msgbox 의 호출 형태를 버튼 하나씩으로 눌러 본다 (React 판 MsgBoxTest 의 축약판).
// 결과는 아래 기록줄에 남는다 — "답을 그 자리에서 받는다" 가 이 API 의 핵심이다.
defineProps({ menuInfo: Object })

const log = ref([])
const add = (s) => { log.value = [`${new Date().toLocaleTimeString()} · ${s}`, ...log.value].slice(0, 8) }

const cases = [
  { label: 'alert', run: async () => { await msgbox.alert('저장되었습니다.'); add('alert 닫힘') } },
  { label: 'alert (콜백)', run: () => msgbox.alert('완료 — 콜백 호출', () => add('alert 콜백 실행')) },
  { label: 'error', run: async () => { await msgbox.error('저장 중 오류가 발생했습니다.\n잠시 후 다시 시도해 주세요.'); add('error 닫힘') } },
  { label: 'confirm', run: async () => add(`confirm → ${await msgbox.confirm('저장하시겠습니까?')}`) },
  {
    label: 'confirm (선택목록)',
    run: async () => {
      const mode = await msgbox.confirm('어디에 추가할까요?', {
        radios: [
          { value: 'top', label: '맨 위', desc: '목록 첫 줄에 넣는다' },
          { value: 'sel', label: '선택 행 아래', desc: '지금 고른 행 바로 아래', checked: true },
          { value: 'end', label: '맨 아래' },
        ],
      })
      add(`선택목록 → ${mode ?? '(취소)'}`)
    },
  },
  { label: '강조 문구(VNode)', run: () => msgbox.alert(h('span', ['성공 ', h('b', '12건'), ' / 건너뜀 2건'])) },
  { label: '연속 3개(큐)', run: () => { msgbox.alert('첫 번째'); msgbox.alert('두 번째'); msgbox.alert('세 번째'); add('3개 요청 — 하나씩 뜬다') } },
  {
    label: '진행 모달 2초',
    run: () => {
      msgbox.showProgress('처리중입니다', 0)
      setTimeout(() => msgbox.setProgressMsg('거의 끝났습니다…'), 1000)
      setTimeout(() => { msgbox.hideProgress(); add('진행 모달 닫힘') }, 2000)
    },
  },
  { label: 'requiredFail', run: () => add(`requiredFail 반환값 → ${msgbox.requiredFail('사용자명')}`) },
]
</script>

<template>
  <div style="height: 100%; padding: 12px; box-sizing: border-box">
    <MocaVueLayout layout="vfit:fit:auto">
      <ComTitle :menu="menuInfo" />
      <div class="mt-btns">
        <button v-for="c in cases" :key="c.label" type="button" class="mt-btn" @click="c.run">{{ c.label }}</button>
      </div>
      <div class="mt-log">
        <b>결과</b>
        <span v-if="log.length === 0" class="mt-empty">버튼을 눌러 보세요</span>
        <template v-else><span v-for="(s, i) in log" :key="i">{{ s }}</span></template>
      </div>
    </MocaVueLayout>
  </div>
</template>

<style>
.mt-btns { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 12px; border: 1px solid #d8dee5; border-radius: 6px; }
.mt-btn { border: 1px solid #c4ccd5; background: transparent; border-radius: 6px; padding: 6px 12px;
  cursor: pointer; font-size: 12.5px; color: inherit; }
.mt-btn:hover { background: rgba(127, 127, 127, 0.12); }
.mt-log { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; font-size: 12.5px;
  border: 1px dashed #d8dee5; border-radius: 6px; overflow: auto; }
.mt-empty { opacity: 0.6; }
:root[data-theme="dark"] .mt-btns, :root[data-theme="dark"] .mt-log { border-color: #30363d; }
:root[data-theme="dark"] .mt-btn { border-color: #3a424b; }
</style>
