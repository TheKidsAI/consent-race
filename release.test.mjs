import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const run = (...args) => spawnSync(process.execPath, ['release.mjs', ...args], { encoding:'utf8', cwd:new URL('.',import.meta.url), timeout:5000 })
test('compare releases without overwriting either adapter', t => {
  const dir = mkdtempSync(join(tmpdir(),'consent race '))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const bad = join(dir,'old worker.mjs')
  writeFileSync(bad, `export default async ({pause,read,sendVoice,keepReading})=>{
    await pause('queue'); await pause('retry'); const on=read()
    await pause('handoff'); if(on) sendVoice(); keepReading()
  }`)
  const regression = run(bad,'worker.mjs')
  assert.equal(regression.status,1)
  assert.match(regression.stdout,/REGRESSION handoff/)
  assert.match(run(bad,bad).stdout,/STILL FAILING handoff/)
  const fixed = run('worker.mjs',bad)
  assert.equal(fixed.status,0)
  assert.match(fixed.stdout,/FIXED handoff/)
  assert.equal(run(bad).status,1)
  assert.equal(run('worker.mjs').status,0)
  writeFileSync(bad, 'throw Error("private fixture")')
  const error = run(bad)
  assert.equal(error.status,2)
  assert.doesNotMatch(error.stderr,/private fixture/)
  assert.equal(run().status,2)
  assert.equal(run('worker.mjs','missing.mjs').status,2)
})
