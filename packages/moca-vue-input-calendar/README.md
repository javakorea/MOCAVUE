# @teammoca/vue-input-calendar

MOCA Vue 달력 3종 + 날짜 유틸. React 판 `@teammoca/react-input-calendar` 와 같은 구성·속성·메서드.

| 내보내는 것 | 하는 일 |
|---|---|
| `MocaVueInputCalendar` | 입력칸 + 팝업 달력 (dateType: yyyy · yyyyMM · yyyyMMdd · yyyyMMddHHmm · yyyyMMddHHmmss) |
| `MocaVueMultiCalendar` | 기간(from~to) — 빠른선택 · 최대 기간 · from>to 보정 |
| `MocaVueCalendar` | 붙박이 달력 — 공휴일·비영업일(dayInfo) · 범례 · 뷰 전환 |
| `mdate` | 날짜 유틸(yyyyMMdd 숫자문자열 기반) |

```vue
<MocaVueInputCalendar default-value="오늘" @date-selected="(v) => ..." />
<MocaVueInputCalendar v-model:value="ymd" date-type="yyyyMM" />
<MocaVueMultiCalendar default-value="당월" :max-term-by-month="3" @term-selected="({ from, to }) => ..." />
<MocaVueMultiCalendar v-model:from="from" v-model:to="to" />
<MocaVueCalendar :day-info="holidays" weekend-off legend @select="(v, view) => ..." @view-change="(ym) => reload(ym)" />
```

React 판 콜백 → Vue 이벤트: `onChange` → `change`(+ `update:value`/`update:from`/`update:to`) · `onDateSelected` → `date-selected` ·
`onTermSelected` → `term-selected` · `onSelect` → `select` · `onViewChange` → `view-change`. ref 메서드 이름은 그대로다.
