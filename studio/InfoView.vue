<script setup>
import { computed, ref } from 'vue'
import { COMPONENTS, splitExample, findAttr } from './catalog.js'

/* 속성 — 커서가 든 컴포넌트 태그의 속성·이벤트·ref 메서드. 이미 쓴 것은 굵게, 값도 함께 */
const props = defineProps({ node: Object })
const openAttr = ref(null)
const c = computed(() => props.node && COMPONENTS[props.node.name])
// 템플릿에 쓴 속성(:columns · date-type · @row-selected) → 카탈로그 이름별 값
const written = computed(() => {
  const out = {}
  if (!c.value) return out
  for (const [k, v] of Object.entries(props.node.attrs)) {
    const a = findAttr(c.value, k)
    if (a) out[a.name] = (k.startsWith(':') ? ':' : '') + (v === true ? 'true' : v)
  }
  return out
})
</script>

<template>
  <div v-if="!c" class="empty">MOCA Vue 컴포넌트 태그 안에 커서를 두면 속성 설명이 나옵니다</div>
  <div v-else class="info">
    <div class="info-name">{{ c.name }} <span class="pkg">{{ c.pkg }}</span></div>
    <div class="info-desc">{{ splitExample(c.desc).text }}</div>
    <ul class="attrs">
      <li v-for="a in c.attrs" :key="a.name" :class="{ set: written[a.name] !== undefined, ev: a.event }">
        <div class="attr-row" @click="openAttr = openAttr === a.name ? null : a.name">
          <span class="an">{{ a.name }}</span>
          <span class="av">{{ written[a.name] ?? '' }}</span>
        </div>
        <div v-if="openAttr === a.name" class="attr-desc">{{ a.desc }}</div>
      </li>
    </ul>
    <template v-if="c.methods.length">
      <div class="info-sub">ref 메서드</div>
      <ul class="attrs">
        <li v-for="m in c.methods" :key="m.name" :title="m.desc"><div class="attr-row"><span class="an">{{ m.sig }}</span></div></li>
      </ul>
    </template>
  </div>
</template>
