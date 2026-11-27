<script setup>
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { __registerHost } from './msgbox.js'
import './MocaVueMsgHost.css'

// 메시지박스 호스트 — 앱 루트에 한 번만 놓는다(App.vue).
// msgbox.alert/error/confirm/showProgress 요청이 여기로 와서 실제 모달로 그려진다.
//
//   <MocaVueMsgHost />
//
// ── 큐로 순차 표시 ─────────────────────────────────────────────────────────
//   MOCA 는 부를 때마다 body 에 모달을 쌓아 여러 개가 겹쳤다. 여기서는 **한 번에 하나**만
//   보여주고 나머지는 줄을 세운다 — 답을 받아야 다음이 뜨므로 사용자가 무엇에 답하는지 명확하다.
//   진행 모달은 이 큐와 별개로 항상 위에 뜬다(작업 중 알림이 겹칠 수 있으므로).
//
// 접근성: 열리면 기본 버튼에 포커스, Enter=확인 · ESC=취소(confirm)/확인(alert·error).

/** 메시지 렌더 — 문자열은 텍스트로(줄바꿈만 반영), VNode 는 그대로 (React 판 renderMessage 대응) */
const Msg = (props) => {
  const m = props.message
  if (typeof m !== 'string') return m
  return String(m).split('\n').map((line, i) => h('span', { key: i }, [i > 0 ? h('br') : null, line]))
}
Msg.props = ['message']

const queue = ref([]) // 대기 중 모달(첫 항목이 현재 표시)
const progress = ref(null) // { message } — 진행 모달
const radio = ref('') // confirm 선택목록의 현재 선택
const okRef = ref(null)
let progressTimer = null

let unregister = null
onMounted(() => {
  // 요청 수신 — 모달은 큐에 넣고, 진행 모달은 즉시 처리
  unregister = __registerHost((req) => {
    if (req.kind === 'progress') {
      if (req.action === 'show') {
        clearTimeout(progressTimer)
        if (req.delay > 0) progressTimer = setTimeout(() => { progress.value = { message: req.message } }, req.delay)
        else progress.value = { message: req.message }
      } else if (req.action === 'msg') {
        // 아직 지연 중이면 표시 문구만 갈아두고, 떠 있으면 즉시 교체
        if (progress.value) progress.value = { message: req.message }
      } else {
        clearTimeout(progressTimer)
        progress.value = null
      }
      return
    }
    queue.value = [...queue.value, req]
  })
})

const cur = computed(() => queue.value[0] ?? null)

// 모달이 바뀌면 선택목록 기본값을 잡고 기본 버튼에 포커스
let focusTimer = null
watch(cur, (c) => {
  clearTimeout(focusTimer)
  if (!c) return
  if (c.radios?.length) {
    const checked = c.radios.find((r) => r.checked) ?? c.radios[0]
    radio.value = String(checked.value)
  }
  focusTimer = setTimeout(() => okRef.value?.focus(), 0) // 페인트 후 포커스(모달이 붙은 다음)
})

const close = (result) => {
  const [done, ...rest] = queue.value
  queue.value = rest
  done?.resolve(result)
}
const okResult = () => (cur.value.kind === 'confirm' ? (cur.value.radios ? radio.value : true) : undefined)
const cancelResult = () => (cur.value.kind === 'confirm' ? (cur.value.radios ? null : false) : undefined)

// 키보드 — Enter=확인, ESC=취소(confirm)/확인(alert·error).
// 이 듣개를 붙인 때보다 먼저 생긴 키 입력은 무시한다 — 칸에서 Enter 로 조회하다 알림이 뜨면 같은 Enter 가
// document 로 올라와 알림을 곧바로 닫는다(React 판 2026-11-12 수정과 같은 방어). event.timeStamp 와 performance.now() 는 같은 시계다
let offKey = null
watch(cur, (c) => {
  offKey?.()
  offKey = null
  if (!c) return
  const since = performance.now()
  const onKey = (e) => {
    if (e.timeStamp && e.timeStamp < since) return
    if (e.key === 'Enter') { e.preventDefault(); close(okResult()) }
    else if (e.key === 'Escape') { e.preventDefault(); close(cancelResult()) }
  }
  document.addEventListener('keydown', onKey)
  offKey = () => document.removeEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  unregister?.()
  offKey?.()
  clearTimeout(progressTimer)
  clearTimeout(focusTimer)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="cur" class="mmb-dim">
      <div :class="`mmb-box mmb-${cur.kind}`" role="alertdialog" aria-modal="true">
        <div class="mmb-ico">{{ cur.kind === 'error' ? '✕' : cur.kind === 'confirm' ? '?' : '!' }}</div>
        <div class="mmb-msg"><Msg :message="cur.message" /></div>

        <!-- 선택목록 — [확인] 시 고른 value 가 결과로 넘어간다(MOCA radios 대응) -->
        <div v-if="cur.radios?.length > 0" class="mmb-radios">
          <label
            v-for="r in cur.radios"
            :key="r.value"
            :class="`mmb-radio${String(r.value) === radio ? ' mmb-radio-on' : ''}`"
          >
            <input
              type="radio"
              name="mmb-radio"
              :value="String(r.value)"
              :checked="String(r.value) === radio"
              @change="radio = String(r.value)"
            />
            <span class="mmb-radio-body">
              <b>{{ r.label }}</b>
              <i v-if="r.desc">{{ r.desc }}</i>
            </span>
          </label>
        </div>

        <div class="mmb-btns">
          <button v-if="cur.kind === 'confirm'" type="button" class="mmb-btn mmb-cancel" @click="close(cancelResult())">
            취소
          </button>
          <button ref="okRef" type="button" class="mmb-btn mmb-ok" @click="close(okResult())">확인</button>
        </div>
      </div>
    </div>

    <!-- 진행 모달 — 큐와 별개로 항상 위에 (작업 중 알림이 겹칠 수 있다) -->
    <div v-if="progress" class="mmb-dim mmb-dim-progress">
      <div class="mmb-progress" role="status" aria-live="polite">
        <span class="mmb-spin" />
        <span class="mmb-progress-msg"><Msg :message="progress.message" /></span>
      </div>
    </div>
  </Teleport>
</template>
