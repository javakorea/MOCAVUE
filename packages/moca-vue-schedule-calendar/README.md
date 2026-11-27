# @teammoca/vue-schedule-calendar

MOCA Vue ScheduleCalendar — 월간 일정 달력. React 판 `@teammoca/react-schedule-calendar` 와 같은 속성·메서드.

```vue
<MocaVueScheduleCalendar ref="cal" :schedules="items" :day-info="info" today-flag
  @month-change="(ym) => items = fetch(ym)" @day-click="(day) => list = cal.getDayItems(day.ymd)" />
```

- 일정 아이템: `{ start(필수), end, title, ico, done, crucial, span, bg, fg, mark, time, endTime, seq, data }`
- 속성: `schedules` · `dayInfo`({ holi, wthr, badges[] }) · `hideOutside` · `startYm` · `header` · `menuButton` · `todayFlag` · `dayRenderer`((day) => VNode) · `className`. 스코프 슬롯 `#day="{ day }"` 도 된다
- 이벤트: `monthChange(ym)`(초기화 때는 안 나간다) · `dayClick(day)` · `menuClick()`
- ref: `setData` · `getDayItems` · `getDayInfo` · `getYm` · `setYm` · `today` · `next` · `prev` · `refresh`
