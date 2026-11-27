<script setup>
import { computed, ref } from 'vue'

// 필터 드롭다운 (내부용 — MOCA _doFilterForSingle 의 .itemTable 이식, React 판 MocaGridFilterPanel 과 같다)
// 그 컬럼의 고유값을 건수와 함께 늘어놓고 체크로 고른다. 열려 있는 동안만 존재하는 별개 컴포넌트라,
// 검색어·정렬·임시 체크 같은 "적용 전 상태"가 그리드 본체를 다시 그리지 않는다.
// MOCA 와 다르게 간 곳: ① 검색으로 숨은 항목의 체크도 적용에 포함한다 ② 전체선택은 "지금 보이는 목록" 기준.
const props = defineProps({
  options: { type: Object, required: true }, // { over } | { over:false, list:[{v,cnt}] }
  current: Object, // Set — 지금 적용된 값
  limit: Number,
  panelStyle: Object,
})
const emit = defineEmits(['apply', 'clear', 'close'])

const q = ref('')
const order = ref('alpha') // 'alpha'(가나다순) | 'count'(건수순)
const all = computed(() => props.options.list ?? [])
// 처음 열 때는 "지금 적용된 값" 이 체크된 상태 — 적용된 필터가 없으면 전부 체크(MOCA 동일)
const checked = ref(new Set(props.current ?? all.value.map((o) => o.v)))

const sorted = computed(() => {
  const l = [...all.value]
  if (order.value === 'count') l.sort((a, b) => b.cnt - a.cnt || a.v.localeCompare(b.v, 'ko'))
  else l.sort((a, b) => a.v.localeCompare(b.v, 'ko', { numeric: true }))
  return l
})
const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return t ? sorted.value.filter((o) => o.v.toLowerCase().includes(t)) : sorted.value
})
const shownAllChecked = computed(() => shown.value.length > 0 && shown.value.every((o) => checked.value.has(o.v)))

const toggle = (v) => {
  const next = new Set(checked.value)
  if (next.has(v)) next.delete(v)
  else next.add(v)
  checked.value = next
}
const toggleShown = () => {
  const next = new Set(checked.value)
  const on = shownAllChecked.value
  for (const o of shown.value) {
    if (on) next.delete(o.v)
    else next.add(o.v)
  }
  checked.value = next
}
const vFocus = { mounted: (el) => el.focus() }
</script>

<template>
  <div v-if="options.over" class="mrg-fpanel" :style="panelStyle" @mousedown.stop>
    <div class="mrg-fover">
      고유값이 {{ limit.toLocaleString() }}개를 넘어 이 컬럼은 필터를 쓸 수 없습니다.
      <br />툴바의 찾기를 쓰거나 조회 조건을 좁혀 주세요.
    </div>
    <div class="mrg-fbtns"><button type="button" class="mrg-fbtn" @click="emit('close')">닫기</button></div>
  </div>
  <div v-else class="mrg-fpanel" :style="panelStyle" @mousedown.stop>
    <div class="mrg-fhead">
      <label class="mrg-fall">
        <input type="checkbox" class="mrg-fchk" :checked="shownAllChecked" @change="toggleShown" />
        전체선택
      </label>
      <button type="button" class="mrg-fbtn mrg-fbtn-ghost" title="목록 정렬 순서"
        @click="order = order === 'alpha' ? 'count' : 'alpha'">
        {{ order === 'alpha' ? '건수순' : '가나다순' }}
      </button>
    </div>
    <input v-focus class="mrg-finput" type="text" placeholder="값 검색" :value="q" @input="q = $event.target.value" />
    <ul class="mrg-flist">
      <li v-if="shown.length === 0" class="mrg-fempty">검색 결과가 없습니다</li>
      <li v-for="o in shown" :key="o.v" :class="checked.has(o.v) ? 'mrg-fon' : ''">
        <label>
          <input type="checkbox" class="mrg-fchk" :checked="checked.has(o.v)" @change="toggle(o.v)" />
          <span class="mrg-fv">{{ o.v === '' ? '(빈 값)' : o.v }}</span>
          <span class="mrg-fc">{{ o.cnt.toLocaleString() }}건</span>
        </label>
      </li>
    </ul>
    <div class="mrg-fbtns">
      <button type="button" class="mrg-fbtn mrg-fbtn-ghost" @click="emit('clear')">해제</button>
      <button type="button" class="mrg-fbtn mrg-fbtn-ghost" @click="emit('close')">취소</button>
      <button type="button" class="mrg-fbtn mrg-fbtn-main" @click="emit('apply', checked, all.length)">적용</button>
    </div>
  </div>
</template>
