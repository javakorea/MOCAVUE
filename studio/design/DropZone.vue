<script setup>
import { inject, ref } from 'vue'

/* 블록 사이의 놓는 자리 — 팔레트에서 끌어 온 새 블록 · 캔버스에서 옮기는 블록 모두 여기로 떨어진다 */
const props = defineProps({ list: Array, index: Number, dir: { type: String, default: 'v' }, empty: Boolean })
const dz = inject('dz')
const over = ref(false)
const onOver = (e) => { if (!dz.dragging.value) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; over.value = true }
const onDrop = (e) => { e.preventDefault(); e.stopPropagation(); over.value = false; dz.drop(props.list, props.index) }
</script>

<template>
  <div
    :class="['dz-drop', dir, { over, empty, live: dz.dragging.value }]"
    @dragover="onOver" @dragenter="onOver" @dragleave="over = false" @drop="onDrop">
    <span v-if="empty">여기에 블록을 끌어 놓으세요</span>
  </div>
</template>
