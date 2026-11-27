<script setup>
// MOCA Vue 표식 — 녹색→청록 둥근 사각 안에 V 획 하나와 남색 점. Vue 공식 로고(겹친 두 삼각형)를 그대로 쓰지 않고
// 「Vue 판」 임만 알아보게 만든 자체 표식이다. 셸 헤더 · 로그인 화면이 같이 쓴다.
defineProps({ size: { type: Number, default: 22 } })
const gid = `vm-${Math.random().toString(36).slice(2, 8)}`
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true">
    <defs>
      <linearGradient :id="gid" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#42b883" />
        <stop offset="1" stop-color="#33c2c8" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="30" height="30" rx="9" :fill="`url(#${gid})`" />
    <path d="M8.5 9.5 L16 23 L23.5 9.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="16" cy="9.6" r="2.2" fill="#35495e" />
  </svg>
</template>
