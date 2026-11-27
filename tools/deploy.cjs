#!/usr/bin/env node
/*
 * dist → MOCA WAS 배포 (npm run deploy 가 vite build 뒤에 부른다) — React 판 tools/deploy.cjs 와 같은 틀.
 *
 * 빌드 산출물을 MOCA 서버의 webapp/system/vue/ 로 통째로 갈아끼운다.
 * MOCA 는 war 패키징이라 webapp 아래가 그대로 WAR 에 들어간다 — 개발(8080)과 운영이 같은 경로로 동작한다.
 * 서버 쪽 정적 핸들러는 moca2026ai 의 WebMvcConfig 에 등록돼 있다(/system/vue/**).
 *
 * 대상: 형제 폴더 moca2026ai. 경로가 다르면 환경변수로 준다(세미콜론으로 여러 개):
 *   MOCA_HOMES="D:\a\moca2026ai" npm run deploy
 */
const fs = require('fs')
const path = require('path')

const projectRoot = path.resolve(__dirname, '..')
const dist = path.join(projectRoot, 'dist')
const workspace = path.resolve(projectRoot, '..')
const DEFAULT_HOMES = ['moca2026ai'].map((name) => path.join(workspace, name))

const envHomes = process.env.MOCA_HOMES || process.env.MOCA_HOME
const homes = envHomes ? envHomes.split(';').map((s) => s.trim()).filter(Boolean) : DEFAULT_HOMES

const fail = (msg) => { console.error(`\n[deploy] ${msg}\n`); process.exit(1) }
if (!fs.existsSync(dist)) fail(`빌드 산출물이 없다: ${dist}\n          먼저 npm run build (또는 npm run deploy) 를 쓴다.`)

// 어디에 올릴지 먼저 확정한다 — 한 곳이라도 엉뚱한 폴더면 아무것도 복사하지 않고 멈춘다
const targets = []
for (const home of homes) {
  if (!fs.existsSync(home)) {
    if (envHomes) fail(`지정한 경로가 없다: ${home}`)
    console.log(`[deploy] 건너뜀(폴더 없음): ${home}`)
    continue
  }
  if (!fs.existsSync(path.join(home, 'pom.xml'))) fail(`MOCA 프로젝트가 아니다(pom.xml 없음): ${home}`)
  targets.push(path.join(home, 'src', 'main', 'webapp', 'system', 'vue'))
}
if (!targets.length) fail('배포할 MOCA 프로젝트를 찾지 못했다. MOCA_HOMES 환경변수로 경로를 지정한다.')

const measure = (dir) => {
  const acc = { files: 0, bytes: 0, mapFiles: 0 }
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) { walk(p); continue }
      acc.files++; acc.bytes += fs.statSync(p).size
      if (e.name.endsWith('.map')) acc.mapFiles++
    }
  }
  walk(dir)
  return acc
}

console.log('')
for (const target of targets) {
  fs.rmSync(target, { recursive: true, force: true }) // 이전 배포본의 낡은 해시 파일이 남지 않게 통째로 교체
  fs.mkdirSync(target, { recursive: true })
  fs.cpSync(dist, target, { recursive: true })
  const { files, bytes, mapFiles } = measure(target)
  console.log(`[deploy] ${target}`)
  console.log(`[deploy]   파일 ${files}개 · ${(bytes / 1024 / 1024).toFixed(2)}MB (소스맵 ${mapFiles}개 — 0 이어야 한다)`)
}
console.log('[deploy] 확인: http://localhost:8080/system/vue/index.html\n')
