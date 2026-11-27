<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

// 셀 입력칸 (내부용) — 편집 중인 칸 하나에만 뜬다. 고치는 값(draft)은 여기서만 들고 있어 타이핑이
// 그리드 본체를 다시 그리지 않는다(React 판 MocaGridEditor 이식).
// 가상 스크롤로 그 행이 화면 밖으로 나가면 이 컴포넌트가 사라지는데, 그때도 고친 값을 잃지 않게
// 사라질 때 반영한다.
const props = defineProps({
  type: { type: String, default: 'text' },
  value: null,
  options: Array,
})
const emit = defineEmits(['commit', 'cancel', 'tab'])

const draft = ref(props.value == null ? '' : String(props.value))
const elRef = ref(null)
let done = false
const finish = (fn) => { if (done) return; done = true; fn() }
const commit = (v = draft.value) => finish(() => emit('commit', v))
const cancel = () => finish(() => emit('cancel'))

onMounted(() => {
  const el = elRef.value
  el?.focus()
  if (el?.select && props.type !== 'select') el.select()
})
onBeforeUnmount(() => commit()) // 스크롤 밖으로 나가 사라질 때도 반영 (이미 끝났으면 아무 일 없음)

const onKey = (e) => {
  e.stopPropagation() // 화면·MDI 단축키로 새지 않게
  if (e.key === 'Enter') { e.preventDefault(); commit() }
  else if (e.key === 'Escape') { e.preventDefault(); cancel() }
  else if (e.key === 'Tab') { e.preventDefault(); finish(() => emit('tab', draft.value, e.shiftKey ? -1 : 1)) }
}
const onSelect = (e) => { draft.value = e.target.value; commit(e.target.value) }
const hasDraftOption = () => (props.options ?? []).some((o) => String(o.cd) === draft.value)
</script>

<template>
  <select
    v-if="type === 'select'"
    ref="elRef"
    class="mrg-editor"
    :value="draft"
    @keydown="onKey"
    @blur="commit()"
    @click.stop
    @dblclick.stop
    @change="onSelect"
  >
    <option v-if="!hasDraftOption()" :value="draft">{{ draft }}</option>
    <option v-for="o in options ?? []" :key="o.cd" :value="String(o.cd)">{{ o.nm }}</option>
  </select>
  <input
    v-else
    ref="elRef"
    class="mrg-editor"
    :type="type === 'date' ? 'date' : 'text'"
    :inputmode="type === 'number' ? 'decimal' : undefined"
    :value="draft"
    @input="draft = $event.target.value"
    @keydown="onKey"
    @blur="commit()"
    @click.stop
    @dblclick.stop
  />
</template>
