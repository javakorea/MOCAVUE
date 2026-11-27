<script setup>
import { onErrorCaptured, ref } from 'vue'

// 화면(탭) 단위 오류 격리 — React 판 ErrorBoundary 대응(Vue 는 onErrorCaptured 로 만든다).
// 탭 하나의 화면이 렌더링 중 죽어도 앱 전체(셸·다른 탭)는 살아 있고, 그 탭에만 오류 안내가 표시된다.
const error = ref(null)
const nonce = ref(0) // [다시 시도] — 자식을 새로 마운트한다

onErrorCaptured((err, instance, info) => {
  console.error('[ErrorBoundary] 화면 렌더링 오류:', err, info)
  error.value = err
  return false // 위로 올리지 않는다 — 셸까지 죽지 않게
})
const retry = () => { error.value = null; nonce.value++ }
</script>

<template>
  <div v-if="error" style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:10px;padding:20px;box-sizing:border-box;text-align:center">
    <div style="font-size:32px">⚠️</div>
    <b>화면 렌더링 중 오류가 발생했습니다</b>
    <code style="font-size:12px;opacity:0.7;word-break:break-all">{{ String(error?.message ?? error) }}</code>
    <button type="button"
      style="padding:6px 14px;border-radius:6px;border:1px solid #c4ccd5;background:transparent;color:inherit;cursor:pointer"
      @click="retry">다시 시도</button>
  </div>
  <slot v-else :key="nonce" />
</template>
