# Can you break your AI app?

A parent switches off voice in a fictional reading app. The first provider has failed. The backup worker just checked permission, then waited for a database write. Does it still send?

**[Play both levels](https://thekidsai.github.io/consent-race/)** or open index.html offline. Find the missing positive control, then unlock the timing trap. The original standalone [timing simulator](https://thekidsai.github.io/consent-race/timing.html) also remains available. Pick the moment, make a prediction, then expand the trace. Everything runs locally. No audio, account, model or API key needed.

[Try the KidRail app](https://kidrail.thekidsai.com/release-check/timing?utm_source=github&utm_campaign=voice_retry#fallback-send) · [Compare two releases locally](#did-this-release-bring-the-bug-back)

## Run the same experiment in Node.js

Use Node 20 or newer. No install step.

    node cli.mjs
    npm test
    node cli.mjs --check

The demo deliberately shows failures. The check runs the adapter in worker.mjs. Add --json for a machine-readable trace. In check mode, 0 means all cases passed, 1 means an assertion failed and 2 means a worker exception or invalid option.

## Did this release bring the bug back?

Run the same four cases against your own code. Start with a local rehearsal from this directory.

    mkdir -p .local
    cp worker.mjs .local/previous.mjs
    cp worker.mjs .local/current.mjs
    npm run watch -- .local/current.mjs .local/previous.mjs

In current.mjs, save read() just before the handoff pause and use that saved value after it. Save the file. Look for **REGRESSION handoff** and the sequence that caused it. Move the read back and save again. Stop with Ctrl+C.

For a real release, use the adapter contract below and import the decision logic from each corresponding build. Two copies importing the same live module won't preserve the old behavior. Use trusted, offline fixtures only. Node executes these modules with your permissions. Keep private adapters out of public repositories.

    node release.mjs ../app/current.mjs ../previous/adapter.mjs

Run this in your private CI after building both versions. Set a job timeout. With only the first path, you still get the four checks. Any current failure blocks the release, even if it failed last time. Exit 0 means pass, 1 means a failing case, 2 means setup or execution failed. The runner writes no history. Keep the last passing build in your own CI.

## Can a broken worker pass all three opt-out checks?

Run this from the repo root with Node 20 or newer. Predict the result before pressing Enter.

```sh
node --input-type=module <<'NODE'
import race from './race.js'
const results = await race.audit(async ({pause,keepReading}) => {
  await pause('queue')
  await pause('retry')
  await pause('handoff')
  keepReading()
})
console.table(results.map(({change,sent,reads,pass}) => ({
  change: change ?? 'no opt-out', sent, reads, pass
})))
NODE
```

The worker never sends anything. It passes the first three checks because every one expects silence. Leave permission on and you’ll catch it. Now try the opposite mistake in worker.mjs. Send twice when permission is on. Which check catches that?

## Spoiler

| Last permission check | Opt out in queue | During provider failure | During final write | No opt-out |
| --- | --- | --- | --- | --- |
| Enqueue | Sent | Sent | Sent | Sent |
| Before retry | Stopped | Stopped | Sent | Sent |
| Dispatch | Stopped | Stopped | Stopped | Sent |

Reading must continue exactly once in every case. The final column catches a worker that simply disables voice for everyone.

## Try your own decision logic

In worker.mjs move the read above the final pause, save the result in a variable and use it to decide whether to send. Run the check again. Which case goes red?

To adapt your code, extract its decision logic and inject the fake operations. Await pause("queue"), pause("retry"), then pause("handoff") once each in order. Use read() for current permission, sendVoice() for the simulated dispatch after handoff and keepReading() for the fallback. Finish all work before returning. Never connect live providers or supply user data.

This models one worker with an authoritative read and a synchronous fake send. It cannot prove production safety or compliance. Cached reads, concurrent workers and remote calls can reopen the gap. In production, consider where the receiving service can enforce a permission version before accepting work.

[Explore the KidRail scenarios](https://kidrail.thekidsai.com/release-check/timing?utm_source=github&utm_campaign=voice_retry#fallback-send) · [Read the walkthrough](https://dev.to/thekidsai/the-consent-check-passed-one-await-later-it-was-wrong-4e4k)

Built by TheKidsAI, makers of KidRail. MIT licensed.
