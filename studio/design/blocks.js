/*
 * 화면 설계 부품 — 끌어 놓는 블록 6종(React 판 design/config.jsx 와 같은 종류 · 같은 필드 · 같은 설계 데이터).
 *   Title(공통 제목줄) · SearchBox(검색조건) · Grid(목록) · Split(칸 나누기) · Text(안내문) · Fab(떠 있는 버튼)
 * React 판은 Puck(React 전용 편집기)을 썼다. Vue 판은 같은 데이터 모양을 그대로 쓰는 작은 편집기를 직접 둔다
 * (Designer.vue) — 그래서 studio/designs/*.json 은 두 스튜디오가 서로 열 수 있다.
 *   데이터 = { root: { props: { title } }, content: [ { type, props: { id, … } } ] } — Split 은 props.items 에 자식
 *
 * 블록을 더할 때는 이 파일(필드·기본값) + Block.vue(캔버스 모양) + codegen.js(코드) + layoutTokens.js(KIND_TOKEN)
 * + design.css 를 함께 고친다(React 판 규칙과 같다).
 */
const yesNo = [{ label: '예', value: true }, { label: '아니오', value: false }]

export const CATEGORIES = [
  { title: '골격', types: ['Title', 'Split'] },
  { title: '조회·목록', types: ['SearchBox', 'Grid'] },
  { title: '기타', types: ['Text', 'Fab'] },
]

export const ROOT_FIELDS = { title: { type: 'text', label: '메뉴 이름' } }

export const BLOCKS = {
  Title: {
    label: '제목줄 (ComTitle)',
    fields: {},
    defaultProps: {},
  },
  SearchBox: {
    label: '검색조건',
    fields: {
      items: {
        type: 'array', label: '조건',
        arrayFields: {
          label: { type: 'text', label: '라벨' },
          key: { type: 'text', label: '파라미터 키' },
          kind: { type: 'select', label: '입력 방식', options: [{ label: '글자', value: 'text' }, { label: '날짜', value: 'date' }, { label: '고르기', value: 'combo' }] },
          codes: { type: 'text', label: '고르기 항목 (코드:이름,…)' },
        },
        defaultItemProps: { label: '이름', key: 'NAME', kind: 'text', codes: '' },
        summary: (it) => `${it.label || '?'} (${it.key || '?'})`,
      },
    },
    defaultProps: { items: [{ label: '이름', key: 'USER_NM', kind: 'text', codes: '' }] },
  },
  Grid: {
    label: '목록 그리드',
    fields: {
      label: { type: 'text', label: '그리드 제목' },
      queryId: { type: 'text', label: '조회 queryId (MOCA 매퍼)' },
      columns: {
        type: 'array', label: '컬럼',
        arrayFields: {
          key: { type: 'text', label: '필드' },
          title: { type: 'text', label: '머리글' },
          width: { type: 'number', label: '폭(px, 비우면 나머지)' },
          align: { type: 'select', label: '정렬', options: [{ label: '왼쪽', value: 'left' }, { label: '가운데', value: 'center' }, { label: '오른쪽', value: 'right' }] },
        },
        defaultItemProps: { key: 'COL', title: '컬럼', width: 100, align: 'left' },
        summary: (c) => `${c.title || '?'} (${c.key || '?'})`,
      },
      search: { type: 'radio', label: '찾기 상자', options: yesNo },
      sortable: { type: 'radio', label: '머리글 정렬', options: yesNo },
      rowStatus: { type: 'radio', label: '행 상태·삭제 칸', options: yesNo },
    },
    defaultProps: {
      label: '목록', queryId: '', search: true, sortable: false, rowStatus: false,
      columns: [{ key: 'ID', title: 'ID', width: 90, align: 'center' }, { key: 'NAME', title: '이름', width: null, align: 'left' }],
    },
  },
  Split: {
    label: '칸 나누기 (MocaVueLayout)',
    fields: {
      dir: { type: 'radio', label: '방향', options: [{ label: '가로(좌|우)', value: 'h' }, { label: '세로(위/아래)', value: 'v' }] },
      ratio: { type: 'text', label: '비율 (예: 3:7, 300px:auto — 비우면 자동)' },
    },
    defaultProps: { dir: 'h', ratio: '3:7', items: [] },
  },
  Text: {
    label: '안내문',
    fields: { text: { type: 'textarea', label: '내용' } },
    defaultProps: { text: '안내 문구를 적습니다.' },
  },
  Fab: {
    label: '떠 있는 버튼',
    fields: {
      label: { type: 'text', label: '글자 (비우면 아이콘만)' },
      icon: { type: 'text', label: '아이콘 (이모지 또는 plus)' },
      position: { type: 'select', label: '위치', options: [{ label: '오른쪽 아래', value: 'rb' }, { label: '오른쪽 위', value: 'rt' }, { label: '왼쪽 아래', value: 'lb' }, { label: '왼쪽 위', value: 'lt' }] },
    },
    defaultProps: { label: '저장', icon: '💾', position: 'rb' },
  },
}

export const EMPTY = () => ({
  root: { props: { title: '새 화면' } },
  content: [
    { type: 'Title', props: { id: 'Title-1' } },
    { type: 'SearchBox', props: { id: 'SearchBox-1', items: [{ label: '이름', key: 'USER_NM', kind: 'text', codes: '' }] } },
    { type: 'Grid', props: { id: 'Grid-1', label: '목록', queryId: '', search: true, sortable: false, rowStatus: false, columns: [{ key: 'ID', title: 'ID', width: 90, align: 'center' }, { key: 'NAME', title: '이름', width: null, align: 'left' }] } },
  ],
})

/** 블록 하나 새로 — id 는 「종류-번호」(설계 안에서 겹치지 않게) */
export function newBlock(type, data) {
  let n = 0
  walkAll(data.content, (b) => {
    const m = new RegExp('^' + type + '-(\\d+)$').exec(b.props?.id || '')
    if (m) n = Math.max(n, +m[1])
  })
  return { type, props: { id: `${type}-${n + 1}`, ...JSON.parse(JSON.stringify(BLOCKS[type].defaultProps)) } }
}

/** 슬롯(Split.items) 안까지 모든 블록 — fn(block, list, index) */
export function walkAll(list, fn) {
  ;(list || []).forEach((b, i) => {
    fn(b, list, i)
    if (b.type === 'Split') walkAll(b.props.items, fn)
  })
}

/** id → { block, list, index } */
export function findBlock(data, id) {
  let hit = null
  walkAll(data.content, (b, list, index) => { if (!hit && b.props?.id === id) hit = { block: b, list, index } })
  return hit
}

/** a 블록 안(자손)에 id 가 있는가 — 칸 나누기를 자기 안으로 옮기지 못하게 */
export function contains(block, id) {
  let yes = false
  if (block.type === 'Split') walkAll(block.props.items, (b) => { if (b.props?.id === id) yes = true })
  return yes
}
