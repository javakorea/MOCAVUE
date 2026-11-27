<script setup>
import { ref } from 'vue'

/* 오른쪽 속성 패널의 필드들 — blocks.js 의 fields 정의(text · textarea · number · select · radio · array)를 그대로 그린다.
   model 을 그 자리에서 고친다(설계 데이터는 reactive 라 캔버스가 바로 따라 바뀐다) */
defineOptions({ name: 'FieldEditor' })
const props = defineProps({ fields: Object, model: Object })
const open = ref(new Set())
const toggle = (k) => { const s = new Set(open.value); if (s.has(k)) s.delete(k); else s.add(k); open.value = s }

const setNum = (key, v) => { props.model[key] = v === '' ? null : Number(v) }
const addItem = (key, f) => {
  if (!Array.isArray(props.model[key])) props.model[key] = []
  props.model[key].push(JSON.parse(JSON.stringify(f.defaultItemProps || {})))
  toggle(key + ':' + (props.model[key].length - 1))
}
const moveItem = (key, i, d) => {
  const a = props.model[key]
  const j = i + d
  if (j < 0 || j >= a.length) return
  ;[a[i], a[j]] = [a[j], a[i]]
}
const delItem = (key, i) => props.model[key].splice(i, 1)
</script>

<template>
  <div class="fe">
    <template v-for="(f, key) in fields" :key="key">
      <label v-if="f.type === 'text'" class="fe-row">{{ f.label }}<input v-model="model[key]" /></label>
      <label v-else-if="f.type === 'textarea'" class="fe-row">{{ f.label }}<textarea v-model="model[key]" rows="4" /></label>
      <label v-else-if="f.type === 'number'" class="fe-row">{{ f.label }}<input type="number" :value="model[key] ?? ''" @input="setNum(key, $event.target.value)" /></label>
      <label v-else-if="f.type === 'select'" class="fe-row">{{ f.label }}
        <select v-model="model[key]"><option v-for="o in f.options" :key="String(o.value)" :value="o.value">{{ o.label }}</option></select>
      </label>
      <div v-else-if="f.type === 'radio'" class="fe-row">{{ f.label }}
        <div class="fe-radio">
          <button v-for="o in f.options" :key="String(o.value)" type="button" :class="{ on: model[key] === o.value }" @click="model[key] = o.value">{{ o.label }}</button>
        </div>
      </div>
      <div v-else-if="f.type === 'array'" class="fe-row">
        <div class="fe-arr-head">{{ f.label }} <span class="dim">({{ (model[key] || []).length }})</span><button type="button" class="fe-mini" @click="addItem(key, f)">＋ 추가</button></div>
        <ul class="fe-arr">
          <li v-for="(it, i) in model[key] || []" :key="i">
            <div class="fe-arr-sum" @click="toggle(key + ':' + i)">
              <span class="chev">{{ open.has(key + ':' + i) ? '▾' : '▸' }}</span>
              <span class="fe-arr-txt">{{ f.summary ? f.summary(it) : i + 1 }}</span>
              <button type="button" class="fe-mini" title="위로" @click.stop="moveItem(key, i, -1)">↑</button>
              <button type="button" class="fe-mini" title="아래로" @click.stop="moveItem(key, i, 1)">↓</button>
              <button type="button" class="fe-mini" title="삭제" @click.stop="delItem(key, i)">✕</button>
            </div>
            <FieldEditor v-if="open.has(key + ':' + i)" class="fe-sub" :fields="f.arrayFields" :model="it" />
          </li>
        </ul>
      </div>
    </template>
    <div v-if="!Object.keys(fields || {}).length" class="dim small">고칠 속성이 없습니다 — 공통 제목줄은 메뉴 정보(menuInfo)로 그려집니다</div>
  </div>
</template>
