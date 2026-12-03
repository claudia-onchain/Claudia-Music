// Runs before `npm run dev`: if any dependency in package.json isn't installed (e.g. after pulling
// new code into an existing Replit workspace), install them first instead of failing in Vite.
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
const missing = names.filter((n) => !fs.existsSync(path.join(root, 'node_modules', n, 'package.json')))

if (missing.length) {
  console.log(`[cmg] Installing missing dependencies: ${missing.join(', ')}`)
  execSync('npm install --no-audit --no-fund', { cwd: root, stdio: 'inherit' })
}
