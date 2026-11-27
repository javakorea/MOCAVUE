<script setup>
import { COMPONENTS } from './catalog.js'

/* Outline — 템플릿의 컴포넌트 태그 트리(자기 자신을 다시 그린다). 누르면 그 줄로 간다 */
defineOptions({ name: 'OutlineTree' })
defineProps({ nodes: Array, current: Object, depth: { type: Number, default: 0 } })
const emit = defineEmits(['pick'])
const label = (n) => {
  const a = n.attrs
  const hint = a.layout || a.label || a[':label'] || a.title || a.ref || a.key
  return typeof hint === 'string' ? hint : ''
}
</script>

<template>
  <li v-for="(n, i) in nodes" :key="n.line + ':' + i">
    <div :class="['ol-row', { on: n === current, moca: COMPONENTS[n.name] }]" :style="{ paddingLeft: 8 + depth * 12 + 'px' }" @click="emit('pick', n)">
      <span class="tag">{{ n.name }}</span><span class="hint">{{ label(n) }}</span><span class="ln">{{ n.line }}</span>
    </div>
    <ul v-if="n.children.length"><OutlineTree :nodes="n.children" :current="current" :depth="depth + 1" @pick="(x) => emit('pick', x)" /></ul>
  </li>
</template>
