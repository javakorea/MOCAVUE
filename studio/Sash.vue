<script setup>
/* 끌어 크기 바꾸는 막대 — 움직인 만큼(dx)을 알린다 */
const emit = defineEmits(['drag'])
const down = (e) => {
  e.preventDefault()
  let x = e.clientX
  const move = (ev) => { emit('drag', ev.clientX - x); x = ev.clientX }
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.classList.remove('dragging') }
  document.body.classList.add('dragging')
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <div class="sash" @pointerdown="down" />
</template>
