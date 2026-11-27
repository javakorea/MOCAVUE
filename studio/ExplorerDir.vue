<script setup>
/* 탐색기 트리의 폴더 하나(자기 자신을 다시 그린다) */
defineOptions({ name: 'ExplorerDir' })
defineProps({ dir: Object, depth: Number, open: Object, filter: String, active: String, dirty: Object })
const emit = defineEmits(['toggle', 'open'])
const sorted = (d) => [...d.dirs.values()].sort((a, b) => a.name.localeCompare(b.name))
</script>

<template>
  <li v-for="c in sorted(dir)" :key="c.path">
    <div class="ex-row dir" :style="{ paddingLeft: 8 + depth * 12 + 'px' }" @click="emit('toggle', c.path)">
      <span class="chev">{{ filter || open.has(c.path) ? '▾' : '▸' }}</span>{{ c.name }}
    </div>
    <ul v-if="filter || open.has(c.path)">
      <ExplorerDir :dir="c" :depth="depth + 1" :open="open" :filter="filter" :active="active" :dirty="dirty"
        @toggle="(p) => emit('toggle', p)" @open="(f) => emit('open', f)" />
    </ul>
  </li>
  <li v-for="f in dir.files" :key="f">
    <div :class="['ex-row', 'file', { on: f === active }]" :style="{ paddingLeft: 20 + depth * 12 + 'px' }" :title="f" @click="emit('open', f)">
      {{ f.split('/').pop() }}<span v-if="dirty.has(f)" class="dot">●</span>
    </div>
  </li>
</template>
