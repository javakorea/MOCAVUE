<script setup>
import { computed, inject } from 'vue'
import { MocaVueGrid } from '@teammoca/vue-grid'
import { BLOCKS } from './blocks.js'
import { KIND_TOKEN, flexOf, isFloating } from './layoutTokens.js'
import DropZone from './DropZone.vue'

/* 캔버스의 블록 하나 — 모양은 React 판 config.jsx 의 render 와 같다(dz- 클래스도 같다).
   끌기는 왼쪽 위 손잡이(⠿)로만 한다 — 그리드 안을 누르거나 끌 때 블록이 딸려 오지 않게 */
defineOptions({ name: 'DesignBlock' })
const props = defineProps({ block: Object })
const dz = inject('dz')

const P = computed(() => props.block.props || {})
const isSel = computed(() => dz.selected.value === P.value.id)

/* 칸 나누기 — 자식마다 같은 토큰 규칙(layoutTokens)으로 flex 를 준다(실제 MocaVueLayout 과 같은 비율) */
const kidStyle = (list, i, k) => {
  if (isFloating(k)) return { flex: '0 0 auto' }
  const given = String(P.value.ratio || '').split(':').map((s) => s.trim()).filter(Boolean)
  const kids = list.filter((x) => !isFloating(x))
  return flexOf(given[kids.indexOf(k)] || KIND_TOKEN[k.type] || 'auto')
}

const gridCols = computed(() => (P.value.columns || []).map((c) => ({ key: c.key || '?', title: c.title || c.key || '?', width: c.width || undefined, align: c.align })))
const gridData = computed(() => [1, 2, 3].map((n) => Object.fromEntries(gridCols.value.map((c) => [c.key, `${c.title} ${n}`]))))
const firstCode = (codes) => (String(codes || '').split(',')[0] || '').split(':')[1] || '선택'
</script>

<template>
  <div :class="['dzb', { sel: isSel }]" :data-kind="block.type" @click.stop="dz.select(P.id)">
    <span class="dzb-handle" draggable="true" title="끌어서 옮기기" @dragstart.stop="dz.dragStart($event, { move: P.id })" @dragend="dz.dragEnd()">⠿ {{ BLOCKS[block.type]?.label || block.type }}</span>

    <div v-if="block.type === 'Title'" class="dz-title"><span class="dz-title-id">[ID]</span> 📄 메뉴 이름 <span class="dz-dim">— 그룹 › 화면</span><span class="dz-title-btn">⟳</span></div>

    <div v-else-if="block.type === 'SearchBox'" class="dz-search">
      <span v-for="(it, i) in P.items || []" :key="i" class="dz-cond">
        <label>{{ it.label }}</label>
        <span v-if="it.kind === 'date'" class="dz-input">____-__-__ 📅</span>
        <span v-else-if="it.kind === 'combo'" class="dz-input">{{ firstCode(it.codes) }} ▾</span>
        <span v-else class="dz-input" />
      </span>
      <span class="dz-btn">조회</span>
    </div>

    <div v-else-if="block.type === 'Grid'" class="dz-grid">
      <MocaVueGrid :label="(P.label || '') + (P.queryId ? '  ·  ' + P.queryId : '')" :columns="gridCols" :data="gridData"
        :search="!!P.search" :sortable="!!P.sortable" :row-status="!!P.rowStatus" :del-check="!!P.rowStatus" />
    </div>

    <div v-else-if="block.type === 'Split'" class="dz-split-wrap">
      <div class="dz-split-tag">layout="{{ P.dir === 'h' ? 'h' : 'v' }}{{ P.ratio || '(칸마다 자동)' }}"</div>
      <div :class="['dz-split', P.dir === 'h' ? 'h' : 'v']">
        <DropZone v-if="!(P.items || []).length" :list="P.items" :index="0" :dir="P.dir === 'h' ? 'h' : 'v'" empty />
        <template v-else>
          <template v-for="(k, i) in P.items" :key="k.props.id">
            <DropZone :list="P.items" :index="i" :dir="P.dir === 'h' ? 'h' : 'v'" />
            <div class="dz-cell" :style="kidStyle(P.items, i, k)"><DesignBlock :block="k" /></div>
          </template>
          <DropZone :list="P.items" :index="P.items.length" :dir="P.dir === 'h' ? 'h' : 'v'" />
        </template>
      </div>
    </div>

    <div v-else-if="block.type === 'Text'" class="dz-text">{{ P.text }}</div>

    <div v-else-if="block.type === 'Fab'" class="dz-fab">{{ P.icon }} {{ P.label }} <span class="dz-dim">({{ P.position }} · 화면 위에 떠 있음)</span></div>

    <div v-else class="dz-text">모르는 블록: {{ block.type }}</div>
  </div>
</template>
