import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import race from "./race.js";
import worker from "./worker.mjs";
import { mkdtempSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

for (const [key, expected] of Object.entries({
  once: [1,1,1,1], retry: [0,0,1,1], final: [0,0,0,1],
})) test(key, async () => {
  const rows = await race.audit(p => race.example(p,key));
  assert.deepEqual(rows.map(r => r.sent),expected);
  assert.deepEqual(rows.map(r => r.stale),[...expected.slice(0,3),0]);
  assert.deepEqual(rows.map(r => r.pass),[...expected.slice(0,3).map(x => !x),true]);
});
test("adapter passes and reproduces identical traces", async () => {
  const rows = await race.audit(worker);
  assert.ok(rows.every(r => r.pass));
  assert.deepEqual(rows,await race.audit(worker));
});
test("control catches a sender that never works",async () => {
  const rows = await race.audit(p => worker({...p,sendVoice:()=>{}}));
  assert.deepEqual(rows.map(r=>r.pass),[true,true,true,false]);
});
test("duplicate and premature sends fail", async () => {
  assert.equal((await race.run(async p=>{p.sendVoice();await worker(p)},null)).pass,false);
  assert.equal((await race.run(p=>worker({...p,sendVoice:()=>{p.sendVoice();p.sendVoice()}}),null)).pass,false);
});
test("a worker cannot disable reading",async () => {
  assert.ok((await race.audit(p=>worker({...p,keepReading:()=>{}}))).every(r=>!r.pass));
});
test("missing and invalid checkpoints cannot pass", async () => {
  assert.equal((await race.run(p=>p.keepReading(),"queue")).pass,false);
  await assert.rejects(race.run(p=>p.pause("retry"),"queue"));
  await assert.rejects(race.run(worker,"unknown"));
});
test("CI exit codes and errors do not echo worker content", t => {
  const dir=mkdtempSync(join(tmpdir(),"consent-race-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const f of ["race.js","cli.mjs","worker.mjs"])copyFileSync(f,join(dir,f));
  const run=()=>spawnSync(process.execPath,["cli.mjs","--check","--json"],{cwd:dir,encoding:"utf8"});
  const ok=run();
  assert.equal(ok.status,0);
  assert.equal(JSON.parse(ok.stdout).adapter.length,4);
  writeFileSync(join(dir,"worker.mjs"),"export default p=>p.keepReading()");
  assert.equal(run().status,1);
  writeFileSync(join(dir,"worker.mjs"),"export default ()=>{throw Error('private-detail')}");
  const bad=run();
  assert.equal(bad.status,2);
  assert.ok(!bad.stderr.includes('private-detail'));
});
