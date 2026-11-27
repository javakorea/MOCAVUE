import { defineAsyncComponent, h } from 'vue'

// 화면은 전부 지연 로딩 — MOCA frame 의 화면 지연 로드와 같은 컨셉(React 판 lazy() 자리).
// 빌드 시 화면(+그 화면만 쓰는 라이브러리, 예: 차트의 echarts)이 별도 청크로 잘리고,
// 사용자가 그 탭을 처음 열 때 네트워크로 가져온다. 받는 동안은 "화면 로딩중…" 을 보여 준다.
const Loading = { render: () => h('div', { class: 'mdi-screen-loading' }, '화면 로딩중…') }
const lazy = (loader) => defineAsyncComponent({ loader, loadingComponent: Loading, delay: 0 })

const UserList = lazy(() => import('./UserList.vue'))
const GridTest = lazy(() => import('./GridTest.vue'))
const GridEditTest = lazy(() => import('./GridEditTest.vue'))
const LayoutTest = lazy(() => import('./LayoutTest.vue'))
const FabTest = lazy(() => import('./FabTest.vue'))
const ChartTest = lazy(() => import('./ChartTest.vue'))
const CalendarTest = lazy(() => import('./CalendarTest.vue'))
const TermTest = lazy(() => import('./TermTest.vue'))
const CalendarInlineTest = lazy(() => import('./CalendarInlineTest.vue'))
const ScheduleTest = lazy(() => import('./ScheduleTest.vue'))
const SearchComboTest = lazy(() => import('./SearchComboTest.vue'))
const MsgBoxTest = lazy(() => import('./MsgBoxTest.vue'))
const PopupTest = lazy(() => import('./PopupTest.vue'))

// 메뉴 레지스트리 — MOCA 처럼 2단 구조 (React 판 registry.jsx 와 같은 모양·같은 화면 key).
//   그룹:  key · title · icon · children
//   화면:  key(같은 key 의 창은 중복으로 열리지 않음) · title · icon · component
// (React 판의 대시보드·공지·메뉴관리·트리·소계 화면은 아직 옮기지 않았다 — WORKLOG.md)
const menus = [
  {
    key: 'work',
    title: '업무',
    icon: '🗂️',
    children: [
      { key: 'userlist', title: '사용자 목록', icon: '👥', component: UserList },
    ],
  },
  {
    key: 'sample',
    title: '샘플',
    icon: '🧪',
    children: [
      { key: 'gridtest', title: '가상 그리드', icon: '⚡', component: GridTest },
      { key: 'gridedit', title: '편집·엑셀 그리드', icon: '✏️', component: GridEditTest },
      { key: 'layouttest', title: '레이아웃', icon: '📐', component: LayoutTest },
      { key: 'fabtest', title: '플로팅 버튼', icon: '🔘', component: FabTest },
      { key: 'charttest', title: '차트', icon: '📊', component: ChartTest },
      { key: 'calendartest', title: '날짜 선택(달력)', icon: '📅', component: CalendarTest },
      { key: 'termtest', title: '기간 선택(달력)', icon: '🗓️', component: TermTest },
      { key: 'calinline', title: '붙박이 달력', icon: '📆', component: CalendarInlineTest },
      { key: 'scheduletest', title: '일정 달력', icon: '🗒️', component: ScheduleTest },
      { key: 'searchcombo', title: '검색 콤보', icon: '🔎', component: SearchComboTest },
      { key: 'msgboxtest', title: '메시지박스', icon: '💬', component: MsgBoxTest },
      { key: 'popuptest', title: '팝업', icon: '🪟', component: PopupTest },
    ],
  },
]

export default menus
