# @teammoca/vue-search-combo

MOCA Vue SearchCombo — 타이핑으로 목록을 좁혀 고르는 검색형 콤보. React 판 `@teammoca/react-search-combo` 와 같은 속성·메서드.

```vue
<MocaVueSearchCombo :list="cities" default-value="1000" @change="(value, item, changed) => ..." />
<MocaVueSearchCombo v-model:value="city" :list="cities" />
<MocaVueSearchCombo :list="items" cd-key="code" nm-key="name" display-format="[[value]] [label]" />
```

- 속성: `list` · `cdKey`/`nmKey`(기본 cd/nm) · `value` · `defaultValue` · `displayFormat` · `placeholder` · `readOnly` · `disabled` · `clearOnSelect` · `emptyText` · `maxHeight` · `width` · `className`
- 이벤트: `change(value, item, changed)` (React 판 `onChange`) · `update:value`
- ref: `getValue` · `getLabel` · `setValue` · `clear` · `focus` · `open` · `close` · `getList`
- 필터는 표시문구 부분일치(대소문자 무시). 타이핑만으로는 값이 바뀌지 않고 Enter·클릭으로 확정한다.
