<script setup>
import { computed, provide, ref, watch } from 'vue'
import { BLOCKS, CATEGORIES, ROOT_FIELDS, EMPTY, newBlock, findBlock, contains, walkAll } from './blocks.js'
import { KIND_TOKEN, flexOf, isFloating } from './layoutTokens.js'
import { generateScreen } from './codegen.js'
import Block from './Block.vue'
import DropZone from './DropZone.vue'
import FieldEditor from './FieldEditor.vue'
import './design.css'

/*
 * 화면 설계 — 블록을 끌어 놓아 화면 골격을 그리고, 표준 골격의 .vue 로 만든다(React 판 Designer 의 Vue 판).
 * React 판은 Puck(React 전용)을 썼고, Vue 판은 같은 설계 데이터를 쓰는 작은 편집기를 여기 둔다:
 *   왼쪽 팔레트(끌기·누르기) · 가운데 캔버스(놓는 자리 · 손잡이로 옮기기 · 누르면 고르기) · 오른쪽 속성
 * 설계 데이터는 studio/designs/<이름>.json 에 남겨 다시 열 수 있다(코드 → 설계로 되돌리지는 않는다:
 * 손으로 고친 코드를 설계가 읽어 낼 방법이 없어서, 다시 만들면 코드를 덮는다고 묻는다).
 */
const props = defineProps({ ws: Object, files: Array, onMake: Function, onOverwrite: Function })

const DRAFT = 'moca-vue-studio.designDraft'
// 설계 파일이 React 판에서 왔어도 칸 나누기의 items 는 늘 배열이 되게
const normalize = (d) => {
  const o = d && d.content ? d : EMPTY()
  o.root = o.root || { props: { title: '새 화면' } }
  o.root.props = o.root.props || { title: '새 화면' }
  walkAll(o.content, (b) => { b.props = b.props || {}; if (b.type === 'Split' && !Array.isArray(b.props.items)) b.props.items = [] })
  return o
}
const loadDraft = () => { try { return normalize(JSON.parse(localStorage.getItem(DRAFT))) } catch { return EMPTY() } }

const data = ref(loadDraft())
const name = ref(null) // 열어 둔 설계 파일 이름(새 설계면 null)
const selected = ref(null)
const dragging = ref(null) // { type } 새 블록 | { move: id } 옮기기
const showCode = ref(false)

watch(data, (d) => { try { localStorage.setItem(DRAFT, JSON.stringify(d)) } catch { /* 넘침 — 초안만 못 남긴다 */ } }, { deep: true })

const designs = computed(() => (props.files || []).filter((f) => /^studio\/designs\/[\w$]+\.json$/.test(f)).map((f) => f.slice(15, -5)))
const title = computed(() => data.value?.root?.props?.title || '새 화면')
const code = computed(() => (showCode.value ? generateScreen(data.value, { name: name.value || 'NewScreen', title: title.value }) : ''))

const openDesign = async (n) => {
  selected.value = null
  if (!n) { data.value = EMPTY(); name.value = null; return }
  try {
    data.value = normalize(JSON.parse(await props.ws.read(`studio/designs/${n}.json`)))
    name.value = n
  } catch (e) { window.alert('설계를 열지 못했습니다: ' + e.message) }
}

/* ── 끌어 놓기 ── */
const sel = computed(() => (selected.value ? findBlock(data.value, selected.value) : null))
function insert(list, index, block) { list.splice(index, 0, block); selected.value = block.props.id }
const dz = {
  selected,
  dragging,
  select: (id) => { selected.value = id },
  dragStart(e, payload) {
    dragging.value = payload
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', payload.type || payload.move) // 파이어폭스는 데이터가 있어야 끌기가 시작된다
  },
  dragEnd() { dragging.value = null },
  drop(list, index) {
    const p = dragging.value
    dragging.value = null
    if (!p || !list) return
    if (p.type) return insert(list, index, newBlock(p.type, data.value))
    const hit = findBlock(data.value, p.move)
    if (!hit) return
    // 칸 나누기를 자기 안으로는 못 옮긴다
    if (hit.block.type === 'Split' && (hit.block.props.items === list || contains(hit.block, list[0]?.props?.id) || listInside(hit.block, list))) return
    let at = index
    if (hit.list === list && hit.index < index) at-- // 같은 목록 안에서 뒤로 옮기면 뺀 만큼 당긴다
    hit.list.splice(hit.index, 1)
    insert(list, at, hit.block)
  },
}
function listInside(block, list) {
  let yes = false
  walkAll(block.props.items, (b) => { if (b.type === 'Split' && b.props.items === list) yes = true })
  return yes
}
provide('dz', dz)

/* 팔레트를 누르면 — 칸 나누기를 골라 두었으면 그 안에, 아니면 맨 끝에 */
const addByClick = (type) => {
  const s = sel.value?.block
  const list = s?.type === 'Split' ? s.props.items : data.value.content
  insert(list, list.length, newBlock(type, data.value))
}

/* 고른 블록 — 위·아래 · 복제 · 삭제 */
const move = (d) => {
  const h = sel.value
  if (!h) return
  const j = h.index + d
  if (j < 0 || j >= h.list.length) return
  h.list.splice(h.index, 1)
  h.list.splice(j, 0, h.block)
}
const dup = () => {
  const h = sel.value
  if (!h) return
  const copy = JSON.parse(JSON.stringify(h.block))
  // 복제본과 그 안의 블록 id 를 새로(설계 안에서 겹치지 않게 — 번호 대신 시각+순번)
  let seq = 0
  const stamp = Date.now().toString(36)
  const renew = (b) => { b.props.id = `${b.type}-c${stamp}${seq++}`; if (b.type === 'Split') b.props.items.forEach(renew) }
  renew(copy)
  insert(h.list, h.index + 1, copy)
}
const remove = () => {
  const h = sel.value
  if (!h) return
  h.list.splice(h.index, 1)
  selected.value = null
}
const onKey = (e) => {
  if (!selected.value || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
  if (e.key === 'Delete') { e.preventDefault(); remove() }
}

const rootStyle = (k) => (isFloating(k) ? { flex: '0 0 auto' } : flexOf(KIND_TOKEN[k.type] || 'auto'))
const copyCode = () => navigator.clipboard?.writeText(code.value)
</script>

<template>
  <div class="designer" tabindex="-1" @keydown="onKey">
    <div class="dz-head">
      <span class="dz-head-title">화면 설계 — {{ title }}<span v-if="name" class="dim"> ({{ name }})</span></span>
      <span class="grow" />
      <select class="dz-pick" :value="name || ''" title="저장된 설계 열기" @change="openDesign($event.target.value)">
        <option value="">＋ 새 설계</option>
        <option v-for="n in designs" :key="n" :value="n">{{ n }}</option>
      </select>
      <button type="button" class="dz-act" @click="showCode = true">코드 보기</button>
      <button v-if="name" type="button" class="dz-act primary" @click="onOverwrite(name, data, generateScreen(data, { name, title }))">{{ name }}.vue 다시 만들기</button>
      <button v-else type="button" class="dz-act primary" @click="onMake(data, (n, t) => { name = n; if (t) data.root.props.title = t }, title)">화면으로 만들기</button>
    </div>

    <div class="dz-body">
      <aside class="dz-palette">
        <div v-for="c in CATEGORIES" :key="c.title" class="dz-cat">
          <div class="dz-cat-title">{{ c.title }}</div>
          <div v-for="t in c.types" :key="t" class="dz-pal-item" draggable="true" :title="'끌어 놓거나 누르면 들어갑니다'"
            @dragstart="dz.dragStart($event, { type: t })" @dragend="dz.dragEnd()" @click="addByClick(t)">
            {{ BLOCKS[t].label }}
          </div>
        </div>
        <p class="dim small dz-tip">끌어서 캔버스의 놓는 자리(녹색 줄)에 놓거나, 눌러서 맨 끝(고른 칸 나누기 안)에 넣습니다. 블록은 왼쪽 위 ⠿ 손잡이로 옮깁니다.</p>
      </aside>

      <section class="dz-canvas" @click="selected = null">
        <div class="dz-root">
          <div class="dz-root-col">
            <template v-for="(k, i) in data.content" :key="k.props.id">
              <DropZone :list="data.content" :index="i" />
              <div class="dz-cell" :style="rootStyle(k)"><Block :block="k" /></div>
            </template>
            <DropZone :list="data.content" :index="data.content.length" :empty="!data.content.length" />
          </div>
        </div>
      </section>

      <aside class="dz-props">
        <template v-if="sel">
          <div class="dz-props-title">{{ BLOCKS[sel.block.type]?.label || sel.block.type }} <span class="dim small">{{ sel.block.props.id }}</span></div>
          <div class="dz-props-tools">
            <button type="button" class="fe-mini" @click="move(-1)">↑ 위로</button>
            <button type="button" class="fe-mini" @click="move(1)">↓ 아래로</button>
            <button type="button" class="fe-mini" @click="dup">복제</button>
            <button type="button" class="fe-mini danger" @click="remove">삭제</button>
          </div>
          <FieldEditor :key="sel.block.props.id" :fields="BLOCKS[sel.block.type]?.fields || {}" :model="sel.block.props" />
        </template>
        <template v-else>
          <div class="dz-props-title">화면</div>
          <FieldEditor :fields="ROOT_FIELDS" :model="data.root.props" />
          <p class="dim small">캔버스의 블록을 누르면 그 블록의 속성이 나옵니다.</p>
        </template>
      </aside>
    </div>

    <div v-if="showCode" class="modal" @mousedown.self="showCode = false">
      <div class="dlg code-dlg">
        <h3>만들어질 코드 <span class="dim small">— src/screens/{{ name || 'NewScreen' }}.vue</span></h3>
        <pre class="code">{{ code }}</pre>
        <div class="btns">
          <button type="button" @click="copyCode">복사</button>
          <button type="button" class="primary" @click="showCode = false">닫기</button>
        </div>
      </div>
    </div>
  </div>
</template>
