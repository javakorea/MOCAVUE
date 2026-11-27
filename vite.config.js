import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import studioPlugin from './tools/studio-plugin.js'

const here = path.dirname(fileURLToPath(import.meta.url))

/* docs/*.html 을 빌드 결과에 함께 넣는다 — 배포본(dist)만 옮기면 문서까지 따라가게(React 판 copyDocs 와 같다).
   배포하면 /system/vue/docs/ 로 열리고, 홈페이지 vue.html 이 그 주소로 링크를 건다 */
const copyDocs = () => ({
  name: 'moca-vue-copy-docs',
  closeBundle() {
    const from = path.join(here, 'docs')
    const to = path.join(here, 'dist', 'docs')
    if (!fs.existsSync(from)) return
    fs.mkdirSync(to, { recursive: true })
    for (const f of fs.readdirSync(from)) if (f.endsWith('.html')) fs.copyFileSync(path.join(from, f), path.join(to, f))
  },
})

// MOCA Vue 데모 앱 — React 판(moca_react) vite.config.js 와 같은 골격
export default defineConfig({
  plugins: [vue(), copyDocs(), studioPlugin()],
  // 빌드 결과의 자원 참조를 상대경로로 — dist 를 WAS 의 어느 경로에 올려도 그대로 돈다
  base: './',
  build: {
    sourcemap: false, // React 판과 같은 결정 — 공개 배포에서 원본 노출·용량(디스크 쿼터)을 피한다
    /* 입구 둘 — 앱(index.html)과 MOCA Vue Studio(studio.html → studio/).
       스튜디오는 앱과 같은 배포본에 실려 /system/vue/studio.html 로 열린다(React 판과 같다) */
    rollupOptions: {
      input: {
        main: path.join(here, 'index.html'),
        studio: path.join(here, 'studio.html'),
      },
    },
  },
  resolve: {
    // Vue 사본을 하나로 고정 — workspaces 패키지(@teammoca/vue-*)가 각자 vue 를 해석하면
    // 사본이 둘이 되어 반응형·provide/inject 가 끊긴다(React 판 dedupe 와 같은 이유)
    dedupe: ['vue'],
  },
  server: {
    // MOCA 서버(Spring Boot 8080)로 통신 API 프록시 — 브라우저 입장에서는 동일 출처가 되어
    // 세션(JSESSIONID)·CSRF 쿠키가 그대로 동작한다. 운영에서는 dist 를 같은 WAS 에 올리므로 프록시는 개발용
    proxy: {
      '/common': {
        target: 'http://localhost:8080',
        changeOrigin: false,
      },
    },
  },
})
