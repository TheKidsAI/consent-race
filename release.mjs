// Use trusted local modules only. Imports run with normal Node privileges.
import { pathToFileURL } from 'node:url'
import race from './race.js'

const [current, previous, ...extra] = process.argv.slice(2)
const usage = 'Usage: node release.mjs current.mjs [previous.mjs]'
async function inspect(path) {
  const { default: adapter } = await import(pathToFileURL(path))
  if (typeof adapter !== 'function') throw Error()
  return race.audit(adapter)
}

async function main() {
  if (!current || extra.length || [current, previous].some(p => p?.startsWith('-'))) {
    console.error(usage)
    return 2
  }
  const before = previous ? await inspect(previous) : null
  const after = await inspect(current)
  console.log('Consent Race · simulated dispatch · one worker')
  for (const [i, row] of after.entries()) {
    const old = before?.[i]
    const status = row.pass ? (old && !old.pass ? 'FIXED' : 'PASS')
      : !old ? 'FAIL' : old.pass ? 'REGRESSION' : 'STILL FAILING'
    const name = row.change ?? 'permission stays on'
    console.log(status, name, '· sends', row.sent, '· reads', row.reads)
    if (!row.pass) {
      console.log('  ' + row.failures.join(', '))
      console.log('  ' + row.trace.join(' → '))
    }
  }
  return after.every(r => r.pass) ? 0 : 1
}
try {
  process.exitCode = await main()
} catch {
  console.error('Could not run the adapter. Check the path, default export and awaited checkpoints.')
  process.exitCode = 2
}
