<script setup>
import { markRaw, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { __registerHost } from './popup.js'
import PopupFrame from './PopupFrame.vue'
import './MocaVuePopupHost.css'

// 팝업 호스트 — 앱 루트에 한 번만 놓는다(App.vue).
// popup.open(...) 요청이 여기로 와서 실제 모달 창으로 그려진다.
//
// ── 스택으로 겹쳐 열린다 ───────────────────────────────────────────────────
//   메시지박스는 큐(하나씩)지만 팝업은 스택이다 — 팝업 안에서 또 팝업을 여는 흐름이
//   업무 화면에서 흔하고(품목검색 → 거래처검색), MOCA 도 그렇게 동작한다.
//   각 팝업은 자기 데이터·결과만 소유하므로 겹쳐도 섞이지 않는다.
//
// ESC 는 맨 위 팝업을 취소로 닫는다.
//
// 스택은 shallowRef — 팝업 컴포넌트 정의를 반응형 프록시로 감싸면 Vue 가 경고하고 느려진다.
// 배열을 통째로 갈아끼우는 것으로 갱신한다.

const stack = shallowRef([])

let unregister = null
onMounted(() => {
  unregister = __registerHost((req) => {
    if (req.action === 'closeAll') {
      stack.value.forEach((it) => it.resolve(undefined))
      stack.value = []
      return
    }
    if (req.action === 'close') {
      const s = stack.value
      const target = req.id ? s.find((it) => it.id === req.id) : s[s.length - 1]
      if (!target) return
      target.resolve(undefined)
      stack.value = s.filter((it) => it !== target)
      return
    }
    stack.value = [...stack.value, { ...req, component: markRaw(req.component) }]
  })
})

/** 팝업 닫기 — result 가 undefined 면 취소(콜백 미발화) */
const closeItem = (id, result) => {
  const target = stack.value.find((it) => it.id === id)
  if (!target) return
  stack.value = stack.value.filter((it) => it !== target)
  target.resolve(result)
}

// ESC — 맨 위 팝업을 취소로 닫는다
let offKey = null
watch(stack, (s) => {
  offKey?.()
  offKey = null
  if (s.length === 0) return
  const onKey = (e) => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    const top = stack.value[stack.value.length - 1]
    if (top) closeItem(top.id, undefined)
  }
  document.addEventListener('keydown', onKey)
  offKey = () => document.removeEventListener('keydown', onKey)
})

onBeforeUnmount(() => { unregister?.(); offKey?.() })
</script>

<template>
  <Teleport to="body">
    <PopupFrame
      v-for="(item, i) in stack"
      :key="item.id"
      :item="item"
      :index="i"
      @close="(result) => closeItem(item.id, result)"
    />
  </Teleport>
</template>
