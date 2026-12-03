// `npm run dev`: make sure dependencies are installed, then run the API (with file watching) and
// Vite together. Extra CLI args (e.g. `-- --host 0.0.0.0 --port 5000` from older Replit workflows)
// are accepted: --port is forwarded to Vite via WEB_PORT, everything else is ignored.
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
await import('./ensure-deps.mjs')

const args = process.argv.slice(2)
const portIdx = args.indexOf('--port')
if (portIdx >= 0 && args[portIdx + 1] && !process.env.WEB_PORT) process.env.WEB_PORT = args[portIdx + 1]

const children = []
function run(name, cmd, cmdArgs) {
  const child = spawn(cmd, cmdArgs, { cwd: root, stdio: 'inherit', env: process.env })
  child.on('exit', (code, signal) => {
    console.log(`[cmg] ${name} exited (${signal || code})`)
    shutdown(code ?? 1)
  })
  children.push(child)
}

let stopping = false
function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM')
  setTimeout(() => process.exit(code), 1500).unref()
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

run('api', process.execPath, ['--watch-path=server', 'server/index.js'])
run('web', process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')])
