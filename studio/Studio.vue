<script setup>
import { computed, defineAsyncComponent, markRaw, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { loadMonaco, langOf, langLabel, importEdit } from './monaco.js'
import { COMPONENTS, splitExample } from './catalog.js'
import { outline, nodeAtLine } from './sfc.js'
import { REGISTRY_PATH, parseRegistry, screenOfFile, addScreen, TEMPLATES } from './registry.js'
import { devAvailable, devWorkspace, pickLocalWorkspace } from './fs.js'
import Explorer from './Explorer.vue'
import OutlineTree from './OutlineTree.vue'
import InfoView from './InfoView.vue'
import Sash from './Sash.vue'
import NewScreenDialog from './NewScreenDialog.vue'

// 화면 설계는 누를 때 싣는다 — 코드 편집만 쓰는 사람은 받지 않게(React 판과 같다)
const Designer = defineAsyncComponent(() => import('./design/Designer.vue'))

/*
 * MOCA Vue Studio — MOCA Vue 화면(.vue)을 브라우저에서 편집하는 웹 IDE (MOCA React Studio 의 Vue 판).
 *   탐색기 · 탭 편집기(Monaco) · 카탈로그 자동완성/호버 · 컴포넌트 Outline · 팔레트 · 미리보기 · 새 화면 등록 · 화면 설계
 * 지식(컴포넌트·속성·이벤트·메서드)은 docs/catalog.js 하나에서 읽는다 — 여기에 목록을 옮겨 적지 않는다.
 */
const LS = 'moca-vue-studio'
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(LS + '.' + k)); return v ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(LS + '.' + k, JSON.stringify(v)) } catch { /* 프라이빗 모드 */ } }
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark'
const isOutlined = (p) => /\.vue$/.test(p || '')

const monacoReady = ref(false)
const bootErr = ref('')
const ws = shallowRef(null)
const files = ref([])
const filter = ref('')
const tabs = ref([])
const active = ref(null)
const dirty = ref(new Set())
const registry = ref({ groups: [], lazies: {} })
const nodes = shallowRef([])
const cursorLine = ref(1)
const rightTab = ref('outline')
const sizes = ref(load('sizes', { left: 240, right: 300, preview: 520 }))
const preview = ref(load('preview', true))
const previewKey = ref(null)
const newDlg = ref(false)
const msg = ref(null)
const mode = ref(load('mode', 'code')) // code | design
const designReq = ref(null) // 설계 → 화면 만들기 대화상자에 넘길 것

const hostRef = ref(null)
const iframeRef = ref(null)
let editor = null // Monaco 편집기 — 반응형으로 감싸지 않는다(내부 객체가 크다)
const docs = new Map() // path → { model, saved }

let flashT = 0
const flash = (kind, text) => {
  msg.value = { kind, text }
  clearTimeout(flashT)
  flashT = setTimeout(() => (msg.value = null), kind === 'err' ? 6000 : 2500)
}
const setDirty = (path, on) => {
  if (on === dirty.value.has(path)) return
  const n = new Set(dirty.value)
  if (on) n.add(path); else n.delete(path)
  dirty.value = n
}

watch(sizes, (v) => save('sizes', v), { deep: true })
watch(preview, (v) => save('preview', v))
watch(mode, (v) => save('mode', v))

/* ── 편집기 기동 ── */
onMounted(() => {
  loadMonaco().then(async (monaco) => {
    editor = markRaw(monaco.editor.create(hostRef.value, {
      model: null, automaticLayout: true, fontSize: 13, minimap: { enabled: false },
      theme: isDark() ? 'vs-dark' : 'vs', tabSize: 2, scrollBeyondLastLine: false,
      fontFamily: "Consolas, 'D2Coding', 'Malgun Gothic', monospace",
      // 한글 주석·문자열에 「헷갈리는 글자」 노란 상자가 덮이지 않게
      unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false, nonBasicASCII: false },
    }))
    editor.onDidChangeCursorPosition((e) => (cursorLine.value = e.position.lineNumber))
    monacoReady.value = true
    // 개발 서버면 이 저장소를 바로 연다(지난번에 열어 둔 탭도 되살린다)
    const info = await devAvailable()
    if (!info) return
    const last = load('tabs', [])
    const act = load('active', null)
    const list = await openWorkspace(devWorkspace(info))
    for (const p of last) if (list.includes(p)) await openFile(p)
    if (act && last.includes(act)) openFile(act)
  }).catch((e) => (bootErr.value = e.message))
})
onBeforeUnmount(() => { editor?.dispose(); for (const d of docs.values()) d.model.dispose() })

/* ── 작업 공간 ── */
async function openWorkspace(w) {
  for (const d of docs.values()) d.model.dispose()
  docs.clear()
  tabs.value = []; active.value = null; dirty.value = new Set(); nodes.value = []
  editor?.setModel(null)
  ws.value = markRaw(w)
  const list = await w.list()
  files.value = list
  registry.value = list.includes(REGISTRY_PATH) ? parseRegistry(await w.read(REGISTRY_PATH)) : { groups: [], lazies: {} }
  return list
}

async function openFile(path) {
  const w = ws.value
  if (!w || !editor) return
  let d = docs.get(path)
  if (!d) {
    let text
    try { text = await w.read(path) } catch (e) { flash('err', `열지 못했습니다: ${e.message}`); return }
    const monaco = window.monaco
    const model = monaco.editor.createModel(text, langOf(path), monaco.Uri.parse('file:///' + path))
    d = { model, saved: text }
    docs.set(path, d)
    let t
    model.onDidChangeContent(() => {
      setDirty(path, model.getValue() !== d.saved)
      clearTimeout(t)
      t = setTimeout(() => { if (active.value === path) nodes.value = isOutlined(path) ? outline(model.getValue()) : [] }, 250)
    })
    if (!tabs.value.includes(path)) tabs.value = [...tabs.value, path]
  }
  editor.setModel(d.model)
  editor.focus()
  active.value = path
  nodes.value = isOutlined(path) ? outline(d.model.getValue()) : []
}

watch([tabs, active], () => { if (ws.value?.kind === 'dev') { save('tabs', tabs.value); save('active', active.value) } })

function closeTab(path) {
  if (dirty.value.has(path) && !window.confirm(`${path.split('/').pop()} 의 고친 내용을 버리고 닫을까요?`)) return
  const d = docs.get(path)
  const rest = tabs.value.filter((t) => t !== path)
  tabs.value = rest
  setDirty(path, false)
  if (active.value === path) {
    const next = rest[rest.length - 1]
    if (next) openFile(next)
    else { editor?.setModel(null); active.value = null; nodes.value = [] }
  }
  docs.delete(path)
  d?.model.dispose()
}

/* ── 저장 ── */
async function saveFile(path) {
  const d = docs.get(path)
  if (!d || !ws.value) return false
  const text = d.model.getValue()
  try { await ws.value.write(path, text) } catch (e) { flash('err', `저장 실패: ${e.message}`); return false }
  d.saved = text
  setDirty(path, false)
  if (path === REGISTRY_PATH) registry.value = parseRegistry(text)
  return true
}
async function saveActive() {
  const p = active.value
  if (p && await saveFile(p)) flash('ok', `저장했습니다 — ${p.split('/').pop()}`)
}
async function saveAll() {
  let n = 0
  for (const p of [...dirty.value]) if (await saveFile(p)) n++
  flash('ok', `${n}개 파일을 저장했습니다`)
}
const onKey = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (e.shiftKey) saveAll(); else saveActive() }
}
// 닫기 전 경고 — 저장 안 한 파일이 있을 때만
const onUnload = (e) => { if (dirty.value.size) { e.preventDefault(); e.returnValue = '' } }
// 다른 편집기(VS Code·Claude)가 바꾼 파일 — 창으로 돌아오면 저장 안 한 것만 빼고 새로 읽는다
const onFocus = async () => {
  const w = ws.value
  if (!w) return
  for (const [p, d] of docs) {
    if (d.model.getValue() !== d.saved) continue
    try {
      const t = await w.read(p)
      if (t !== d.saved) { d.saved = t; d.model.setValue(t); if (p === REGISTRY_PATH) registry.value = parseRegistry(t) }
    } catch { /* 지워진 파일 — 그대로 둔다 */ }
  }
  try { files.value = await w.list() } catch { /* 목록 실패는 넘어간다 */ }
}

/* ── 미리보기 — 지금 파일이 메뉴 화면이면 그 화면을 앱 안에서 연다 ── */
const activeScreen = computed(() => (active.value ? screenOfFile(registry.value, active.value) : null))
watch(() => activeScreen.value?.screen.key, (k) => { if (k) previewKey.value = k })
const previewSrc = ref('./index.html?open=')
watch(ws, () => { previewSrc.value = './index.html?open=' + encodeURIComponent(previewKey.value || '') })
const postOpen = () => {
  const key = previewKey.value
  if (key) iframeRef.value?.contentWindow?.postMessage({ type: 'moca-studio-open', key }, window.location.origin)
}
watch(previewKey, postOpen)
// 앱이 로그인을 마치면 「준비됨」을 보낸다 — 그때 지금 화면을 연다(로그인 전에 보낸 것은 앱이 못 받는다)
const onMsg = (e) => { if (e.origin === window.location.origin && e.data?.type === 'moca-studio-ready') postOpen() }
const reloadPreview = () => { if (iframeRef.value) iframeRef.value.src = './index.html?open=' + encodeURIComponent(previewKey.value || '') }

onMounted(() => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('beforeunload', onUnload)
  window.addEventListener('focus', onFocus)
  window.addEventListener('message', onMsg)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeunload', onUnload)
  window.removeEventListener('focus', onFocus)
  window.removeEventListener('message', onMsg)
})

/* ── Outline 선택 · 팔레트 끼워 넣기 ── */
const current = computed(() => nodeAtLine(nodes.value, cursorLine.value))
function pickNode(n) {
  if (!editor) return
  editor.revealLineInCenter(n.line)
  editor.setPosition({ lineNumber: n.line, column: editor.getModel().getLineFirstNonWhitespaceColumn(n.line) })
  editor.focus()
}
function insertComponent(name) {
  if (!editor || !editor.getModel()) return
  const sel = editor.getSelection()
  editor.executeEdits('palette', [{ range: sel, text: `<${name} />` }])
  // import 줄도 — 자동완성과 같은 규칙(.vue 면 <script setup> 안, 이미 있으면 안 넣는다)
  const edits = importEdit(window.monaco, editor.getModel(), name)
  if (edits.length) editor.executeEdits('palette', edits)
  editor.focus()
}

/* ── 새 화면 ── */
async function createScreen(v) {
  const w = ws.value
  const file = `src/screens/${v.name}.vue`
  if (files.value.includes(file)) throw new Error(`이미 있는 파일입니다: ${file}`)
  // 레지스트리는 편집 중인 것이 있으면 그것을 기준으로(저장 안 한 내용을 덮지 않게)
  const regDoc = docs.get(REGISTRY_PATH)
  const base = regDoc ? regDoc.model.getValue() : await w.read(REGISTRY_PATH)
  const next = addScreen(base, v)
  const tpl = TEMPLATES.find((t) => t.id === v.template)
  await w.write(file, v.code ?? tpl.make(v))
  // 화면 설계로 만든 것이면 설계도 남긴다 — 다시 열어 고칠 수 있게
  if (v.design) await w.write(`studio/designs/${v.name}.json`, JSON.stringify(v.design, null, 2) + '\n')
  await w.write(REGISTRY_PATH, next)
  if (regDoc) { regDoc.saved = next; regDoc.model.setValue(next) }
  registry.value = parseRegistry(next)
  files.value = await w.list()
  mode.value = 'code'
  await openFile(file)
  previewKey.value = v.key
  flash('ok', `새 화면을 만들고 메뉴에 등록했습니다 — ${v.title}`)
}

/* ── 화면 설계 → 코드 ── */
// 새로 만들기 — 이름·메뉴를 묻는 대화상자로 넘긴다(만들 코드는 그 이름으로 그때 만든다)
const makeFromDesign = (data, onNamed, title) => { designReq.value = { data: JSON.parse(JSON.stringify(data)), onNamed, title } }
// 이미 만든 설계를 다시 — 코드를 덮으므로 묻는다(손으로 고친 코드가 있을 수 있다)
async function overwriteFromDesign(name, data, code) {
  const w = ws.value
  const file = `src/screens/${name}.vue`
  if (!window.confirm(`${file} 을(를) 설계대로 다시 만듭니다.\n손으로 고친 코드는 덮어씁니다. 계속할까요?`)) return
  try {
    await w.write(file, code)
    await w.write(`studio/designs/${name}.json`, JSON.stringify(data, null, 2) + '\n')
    const d = docs.get(file)
    if (d) { d.saved = code; d.model.setValue(code) }
    const scr = screenOfFile(registry.value, file)
    if (scr) previewKey.value = scr.screen.key
    flash('ok', `설계대로 다시 만들었습니다 — ${name}.vue`)
  } catch (e) { flash('err', `다시 만들지 못했습니다: ${e.message}`) }
}
async function createFromDesign(v) {
  const { generateScreen } = await import('./design/codegen.js')
  const req = designReq.value
  // 대화상자에서 정한 메뉴 이름을 설계의 이름으로도 남긴다(다시 열었을 때 「새 화면」으로 보이지 않게)
  req.data.root = { ...(req.data.root || {}), props: { ...(req.data.root?.props || {}), title: v.title } }
  await createScreen({ ...v, code: generateScreen(req.data, { name: v.name, title: v.title }), design: req.data })
  req.onNamed(v.name, v.title)
  designReq.value = null
}

async function pickLocal() {
  if (dirty.value.size && !window.confirm('저장 안 한 파일이 있습니다. 버리고 다른 폴더를 열까요?')) return
  try { await openWorkspace(await pickLocalWorkspace()) } catch (e) { if (e.name !== 'AbortError') flash('err', e.message) }
}
async function openDev() {
  const info = await devAvailable()
  if (!info) { flash('err', '개발 서버(npm run dev)에서 연 스튜디오에서만 됩니다'); return }
  if (dirty.value.size && !window.confirm('저장 안 한 파일이 있습니다. 버리고 이 저장소를 열까요?')) return
  openWorkspace(devWorkspace(info))
}

const canPreview = computed(() => ws.value?.preview && preview.value)
const grow = (k, min, max, sign = 1) => (dx) => { sizes.value = { ...sizes.value, [k]: Math.max(min, Math.min(max, sizes.value[k] + dx * sign)) } }
const compList = Object.values(COMPONENTS)
</script>

<template>
  <div class="studio">
    <div class="titlebar">
      <span class="brand"><span class="brand-mark">V</span>MOCA Vue Studio</span>
      <span class="ws">{{ ws ? ws.name : '작업 공간 없음' }}</span>
      <span class="modes" role="tablist">
        <button type="button" :class="{ on: mode === 'code' }" title="코드 편집 — 자동완성·Outline·미리보기" @click="mode = 'code'">코드</button>
        <button type="button" :class="{ on: mode === 'design' }" :disabled="!ws" title="화면 설계 — 블록을 끌어 놓아 화면을 그리고 코드로 만듭니다" @click="mode = 'design'">화면 설계</button>
      </span>
      <span class="grow" />
      <button type="button" title="이 스튜디오를 띄운 개발 서버의 저장소를 엽니다(npm run dev)" @click="openDev">이 저장소</button>
      <button type="button" title="이 PC 의 폴더를 엽니다 (Chrome·Edge)" @click="pickLocal">로컬 폴더</button>
      <span class="sep" />
      <button type="button" :disabled="!ws || !registry.groups.length" title="화면 파일을 만들고 메뉴(registry.js)에 등록합니다" @click="newDlg = true">＋ 새 화면</button>
      <button type="button" :disabled="!active" title="저장 (Ctrl+S)" @click="saveActive">저장</button>
      <button type="button" :disabled="!dirty.size" title="모두 저장 (Ctrl+Shift+S)" @click="saveAll">모두 저장{{ dirty.size ? ` (${dirty.size})` : '' }}</button>
      <button type="button" :class="{ on: preview }" title="미리보기 — 저장하면 바로 바뀝니다(개발 서버)" @click="preview = !preview">미리보기</button>
      <a class="help" href="./docs/moca-vue-guide.html" target="_blank" rel="noreferrer" title="MOCA Vue 가이드">가이드</a>
    </div>

    <div v-if="mode === 'design' && ws" class="design-area">
      <Designer :ws="ws" :files="files" :on-make="makeFromDesign" :on-overwrite="overwriteFromDesign" />
    </div>
    <!-- 코드 화면은 설계 중에도 그대로 둔다(숨김) — 편집기·열린 탭·고친 내용이 살아 있게 -->
    <div class="main" :style="mode === 'design' && ws ? { display: 'none' } : undefined">
      <aside class="side left" :style="{ width: sizes.left + 'px' }">
        <div class="sec-title">탐색기</div>
        <input v-model="filter" class="filter" placeholder="파일 찾기" />
        <div class="scroll">
          <Explorer v-if="ws" :files="files" :active="active" :dirty="dirty" :filter="filter" @open="openFile" />
          <div v-else class="empty">위의 「이 저장소」(개발 서버) 또는 「로컬 폴더」로 moca_vue 저장소를 엽니다</div>
        </div>
      </aside>
      <Sash @drag="grow('left', 160, 520)($event)" />

      <section class="center">
        <div class="tabs">
          <div v-for="t in tabs" :key="t" :class="['tab', { on: t === active }]" :title="t" @click="openFile(t)">
            {{ t.split('/').pop() }}
            <button type="button" class="x" aria-label="닫기" @click.stop="closeTab(t)">{{ dirty.has(t) ? '●' : '×' }}</button>
          </div>
        </div>
        <div class="crumb">
          {{ active ? active.split('/').join(' › ') : '' }}
          <span v-if="activeScreen" class="screen-badge">메뉴 화면 · {{ activeScreen.group.title }} › {{ activeScreen.screen.title }} [{{ activeScreen.screen.key }}]</span>
        </div>
        <div class="editor-wrap">
          <div ref="hostRef" class="editor" />
          <div v-if="!active" class="welcome">
            <p v-if="bootErr" class="err">{{ bootErr }}</p>
            <p v-else-if="!monacoReady">편집기를 불러오는 중…</p>
            <template v-else>
              <h2>MOCA Vue Studio</h2>
              <p>왼쪽 탐색기에서 화면(<code>src/screens/*.vue</code>)을 열거나 <b>＋ 새 화면</b>으로 시작합니다.</p>
              <ul>
                <li><code>&lt;template&gt;</code> 안에서 <code>&lt;Moca</code> 를 치면 컴포넌트, 태그 안에서는 속성·<code>:바인딩</code>·<code>@이벤트</code>·<code>v-model</code> 이 설명과 함께 나옵니다(고르면 <code>&lt;script setup&gt;</code> 에 import 줄도 들어갑니다)</li>
                <li><code>ref="grid"</code> 를 붙인 컴포넌트는 스크립트의 <code>grid.value.</code> 에서 그 메서드만, <code>tran.</code>·<code>msgbox.</code>·<code>popup.</code> 도 됩니다</li>
                <li>저장(Ctrl+S)하면 오른쪽 미리보기가 그 자리에서 바뀝니다(개발 서버)</li>
              </ul>
            </template>
          </div>
        </div>
      </section>

      <template v-if="canPreview">
        <Sash @drag="grow('preview', 280, 1400, -1)($event)" />
        <section class="preview" :style="{ width: sizes.preview + 'px' }">
          <div class="sec-title">미리보기
            <span v-if="previewKey" class="dim">· {{ previewKey }}</span>
            <span v-else class="dim">· 메뉴 화면을 열면 그 화면이 뜹니다</span>
            <span class="grow" />
            <button type="button" class="mini" title="다시 싣기" @click="reloadPreview">⟳</button>
          </div>
          <iframe ref="iframeRef" title="미리보기" :src="previewSrc" />
        </section>
      </template>

      <Sash @drag="grow('right', 200, 560, -1)($event)" />
      <aside class="side right" :style="{ width: sizes.right + 'px' }">
        <div class="rtabs">
          <button v-for="[k, l] in [['outline', 'Outline'], ['info', '속성'], ['palette', '팔레트']]" :key="k" type="button" :class="{ on: rightTab === k }" @click="rightTab = k">{{ l }}</button>
        </div>
        <div class="scroll">
          <template v-if="rightTab === 'outline'">
            <ul v-if="nodes.length" class="ol-tree"><OutlineTree :nodes="nodes" :current="current" @pick="pickNode" /></ul>
            <div v-else class="empty">컴포넌트 태그가 없습니다</div>
          </template>
          <InfoView v-else-if="rightTab === 'info'" :node="current" />
          <ul v-else class="palette">
            <li v-for="c in compList" :key="c.name" :title="splitExample(c.desc).text" @click="insertComponent(c.name)">
              <span class="an">{{ c.name }}</span><span class="pkg">{{ c.pkg.replace('@teammoca/', '') }}</span>
            </li>
          </ul>
        </div>
      </aside>
    </div>

    <div class="statusbar">
      <span>{{ ws ? ws.name : '—' }}</span>
      <span>컴포넌트 {{ compList.length }}</span>
      <span v-if="active">{{ langLabel(active) }} · {{ cursorLine }}행</span>
      <span class="grow" />
      <span v-if="msg" :class="['msg', msg.kind]">{{ msg.text }}</span>
    </div>

    <NewScreenDialog v-if="designReq" :groups="registry.groups" from-design :initial-title="designReq.title" :on-create="createFromDesign" @close="designReq = null" />
    <NewScreenDialog v-if="newDlg" :groups="registry.groups" :on-create="async (v) => { await createScreen(v); newDlg = false }" @close="newDlg = false" />
  </div>
</template>
