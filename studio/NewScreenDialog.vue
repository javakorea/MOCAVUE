<script setup>
import { computed, reactive, ref } from 'vue'
import { TEMPLATES } from './registry.js'

/* 새 화면 — 파일(src/screens/이름.vue)을 템플릿으로 만들고 registry.js 에 lazy 한 줄 + 메뉴 한 줄을 넣는다 */
const props = defineProps({ groups: Array, fromDesign: Boolean, initialTitle: String, onCreate: Function })
const emit = defineEmits(['close'])

const v = reactive({
  name: '', key: '', title: props.initialTitle || '', icon: '📄',
  group: props.groups[1]?.key || props.groups[0]?.key || '',
  template: props.fromDesign ? 'design' : 'blank', queryId: '',
})
const keyTouched = ref(false)
const err = ref('')
const busy = ref(false)
const onName = () => { if (!keyTouched.value) v.key = v.name.toLowerCase() }
const tpl = computed(() => TEMPLATES.find((t) => t.id === v.template))

const submit = async () => {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(v.name)) return (err.value = '컴포넌트 이름은 영문 대문자로 시작합니다 (예: SaleList)')
  if (!/^[a-z][a-z0-9_-]*$/.test(v.key)) return (err.value = '화면 key 는 영문 소문자로 씁니다 (예: salelist)')
  if (!v.title.trim()) return (err.value = '메뉴 이름을 적어 주세요')
  busy.value = true; err.value = ''
  try { await props.onCreate({ ...v, title: v.title.trim() }) } catch (x) { err.value = x.message; busy.value = false }
}
</script>

<template>
  <div class="modal" @mousedown.self="emit('close')">
    <form class="dlg" @submit.prevent="submit">
      <h3>새 화면</h3>
      <label>메뉴 이름<input v-model="v.title" autofocus placeholder="예: 판매 목록" /></label>
      <label>컴포넌트 이름(파일명)<input v-model="v.name" placeholder="예: SaleList" @input="onName" /></label>
      <div class="row2">
        <label>화면 key<input v-model="v.key" placeholder="예: salelist" @input="keyTouched = true" /></label>
        <label>아이콘<input v-model="v.icon" style="width: 60px" /></label>
      </div>
      <label>메뉴 그룹
        <select v-model="v.group">
          <option v-for="g in groups" :key="g.key" :value="g.key">{{ g.icon }} {{ g.title }}</option>
        </select>
      </label>
      <div v-if="fromDesign" class="dim small">화면 설계로 만든 코드가 들어갑니다 — 설계는 studio/designs/{{ v.name || '이름' }}.json 에 함께 남습니다</div>
      <label v-else>템플릿
        <select v-model="v.template">
          <option v-for="t in TEMPLATES" :key="t.id" :value="t.id">{{ t.label }}</option>
        </select>
        <span class="hint">{{ tpl?.desc }}</span>
      </label>
      <label v-if="v.template === 'list'">조회 queryId<input v-model="v.queryId" placeholder="예: selectDemoUserList" /></label>
      <div class="dim small">만들 파일: src/screens/{{ v.name || '이름' }}.vue · 등록: registry.js</div>
      <div v-if="err" class="err">{{ err }}</div>
      <div class="btns">
        <button type="button" @click="emit('close')">취소</button>
        <button type="submit" class="primary" :disabled="busy">{{ busy ? '만드는 중…' : '만들기' }}</button>
      </div>
    </form>
  </div>
</template>
