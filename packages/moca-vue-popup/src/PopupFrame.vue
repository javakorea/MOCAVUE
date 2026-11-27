<script setup>
import { computed, ref } from 'vue'

// 팝업 창 하나 (내부용 — MocaVuePopupHost 가 스택의 항목마다 하나씩 그린다).
// 제목바를 잡아 옮길 수 있다(draggable, 기본 켜짐) — 모달 없이 띄운 보조창에서 특히 쓸모 있다.
const props = defineProps({
  item: { type: Object, required: true },
  index: { type: Number, default: 0 },
})
const emit = defineEmits(['close'])

const boxRef = ref(null)
const offset = ref(null) // 드래그로 옮긴 위치(px). null 이면 중앙

const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
const modal = computed(() => props.item.modal ?? true)
const draggable = computed(() => props.item.draggable ?? true)

// 제목바 드래그 — 화면 밖으로 나가지 않게 클램프
const onDragStart = (e) => {
  if (!draggable.value || e.button !== 0) return
  const r = boxRef.value.getBoundingClientRect()
  const sx = e.clientX
  const sy = e.clientY
  const base = offset.value ?? { x: r.left, y: r.top }
  const onMove = (ev) => {
    offset.value = {
      x: clamp(base.x + ev.clientX - sx, 0, window.innerWidth - r.width),
      y: clamp(base.y + ev.clientY - sy, 0, window.innerHeight - 40),
    }
  }
  const onUp = () => {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
    document.body.classList.remove('mrp-dragging')
  }
  document.body.classList.add('mrp-dragging')
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
}

const css = (v) => (typeof v === 'number' ? `${v}px` : v)
const boxStyle = computed(() => ({
  width: css(props.item.width),
  height: css(props.item.height),
  ...(offset.value ? { position: 'fixed', left: `${offset.value.x}px`, top: `${offset.value.y}px`, margin: 0 } : null),
}))

// data = MOCA getParameter() · close = MOCA $p.close() — 팝업 화면은 props 두 개로 받는다
const close = (result) => emit('close', result)
</script>

<template>
  <!-- 모달이 아니면 딤을 통과시켜 뒤 화면을 계속 쓸 수 있게 한다(pointer-events 없음) -->
  <div :class="`mrp-dim${modal ? '' : ' mrp-modeless'}`" :style="{ zIndex: 7500 + index * 2 }">
    <div ref="boxRef" class="mrp-box" :style="boxStyle" role="dialog" :aria-modal="modal" :aria-label="item.title">
      <div :class="`mrp-head${draggable ? ' mrp-head-drag' : ''}`" @mousedown="onDragStart">
        <span class="mrp-title">{{ item.title }}</span>
        <button type="button" class="mrp-x" title="닫기" @click="close(undefined)">×</button>
      </div>
      <div class="mrp-body">
        <component :is="item.component" :data="item.data" :close="close" />
      </div>
    </div>
  </div>
</template>
