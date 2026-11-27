<script setup>
import { computed, ref } from 'vue'
import ExplorerDir from './ExplorerDir.vue'

/* 탐색기 — 파일 목록을 폴더 트리로. 펼친 폴더는 기억한다 */
const props = defineProps({ files: Array, active: String, dirty: Object, filter: String })
const emit = defineEmits(['open'])

const LS = 'moca-vue-studio.openDirs'
const load = () => { try { return new Set(JSON.parse(localStorage.getItem(LS)) || ['src', 'src/screens']) } catch { return new Set(['src', 'src/screens']) } }
const open = ref(load())
const toggle = (p) => {
  const n = new Set(open.value)
  if (n.has(p)) n.delete(p); else n.add(p)
  open.value = n
  try { localStorage.setItem(LS, JSON.stringify([...n])) } catch { /* 프라이빗 모드 */ }
}

function buildTree(files) {
  const root = { name: '', path: '', dirs: new Map(), files: [] }
  for (const f of files) {
    const parts = f.split('/')
    let d = root
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts.slice(0, i + 1).join('/')
      if (!d.dirs.has(parts[i])) d.dirs.set(parts[i], { name: parts[i], path: p, dirs: new Map(), files: [] })
      d = d.dirs.get(parts[i])
    }
    d.files.push(f)
  }
  return root
}
const tree = computed(() => {
  const f = (props.filter || '').toLowerCase()
  return buildTree(f ? props.files.filter((x) => x.toLowerCase().includes(f)) : props.files)
})
</script>

<template>
  <ul class="ex-tree">
    <ExplorerDir :dir="tree" :depth="0" :open="open" :filter="filter" :active="active" :dirty="dirty" @toggle="toggle" @open="(f) => emit('open', f)" />
  </ul>
</template>
