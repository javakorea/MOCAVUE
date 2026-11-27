# @teammoca/vue-grid

MOCA Vue Grid — 가상 스크롤 · 컬럼 리사이징 · 특수컬럼(행상태/행번호/삭제체크) · 트리 · 소계/합계 · 세로/가로 병합 ·
정렬/필터 · 찾기 · 셀 편집 · 다단 헤더 · 엑셀 내보내기. React 판 `@teammoca/react-grid` 와 같은 속성·같은 CSS class(`mrg-*`).

```vue
<MocaVueGrid ref="grid" label="사원" :columns="cols" :data="rows"
  search sortable filterable editable excel="사원목록"
  @row-selected="(row, idx) => (sel = row)" @cell-edit="onEdit" />
```

## React 판과 다른 점 (이름은 같고 Vue 문법만 다르다)

| React 판 | Vue 판 |
|---|---|
| `onRowSelected={fn}` | `@row-selected="fn"` (`:onRowSelected` 도 된다) |
| `onCellEdit={fn}` | `@cell-edit="fn"` |
| 컬럼 `render: (v,row,i) => <b>…</b>` | `render: (v,row,i) => h('b', …)` 또는 스코프 슬롯 `#cell-<key>="{ value, row, rowIndex }"` |
| `ref.current.exportExcel()` | `gridRef.value.exportExcel()` (`getChangedRows()` · `stopEdit()` 도 같다) |

## data 계약

- 그리드는 data 를 손대지 않는다(편집 반영만 행 객체를 그 자리에서 고친다 — `_status` U/C/D).
- 재조회는 **배열을 통째로 갈아끼운다**. 같은 배열에 push 하면 그리드는 모른다.
- 대용량은 `markRaw(배열)` 이나 `shallowRef` 로 넘긴다 — 그리드는 내부에서 `toRaw` 로 읽는다.

속성 전체 목록은 `src/MocaVueGrid.vue` 머리 주석과 `defineProps` 를 본다(React 판 README 의 표와 같다).
