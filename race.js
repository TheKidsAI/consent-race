// A cooperative scheduler. The worker chooses when to read, pause and dispatch.
// No payloads, clocks, network access or randomness are needed.
(function (root) {
  "use strict";
  const points = Object.freeze(["queue", "retry", "handoff"]);
  const labels = Object.freeze({
    queue: "The job waits in the queue",
    retry: "The voice provider is unavailable",
    handoff: "The worker waits for a write",
  });
  const scenarios = Object.freeze([...points, null]);
  const strategies = Object.freeze({
    once: "Check at enqueue",
    retry: "Check before retry",
    final: "Check at dispatch",
  });

  async function example(port, strategy) {
    let allowed = port.read();
    await port.pause("queue");
    await port.pause("retry");
    if (strategy === "retry") allowed = port.read();
    await port.pause("handoff");
    if (strategy === "final") allowed = port.read();
    if (allowed) port.sendVoice();
    port.keepReading();
  }
  async function run(worker, change) {
    if (!scenarios.includes(change)) throw new TypeError("Unknown checkpoint");
    let allowed = true, cursor = 0, sent = 0, stale = 0, reads = 0;
    let closed = false, invalid = false, waiting = false;
    const trace = [];
    function ready() {
      if (closed || waiting) {
        invalid = true;
        throw new Error("Await every checkpoint and finish all work before returning");
      }
    }
    const port = Object.freeze({
      read() {
        ready();
        trace.push(allowed ? "Check · on" : "Check · off");
        return allowed;
      },
      async pause(point) {
        ready();
        if (cursor >= points.length || points[cursor] !== point) {
          invalid = true;
          throw new Error("Use queue, retry and handoff once each, in order");
        }
        waiting = true;
        trace.push(labels[point]);
        await Promise.resolve();
        if (point === change) {
          allowed = false;
          trace.push("Parent switches voice off");
        }
        cursor++;
        waiting = false;
      },
      sendVoice() {
        ready();
        if (cursor !== points.length) invalid = true;
        sent++;
        if (!allowed) stale++;
        trace.push(allowed ? "Voice sent" : "Voice sent after opt-out");
      },
      keepReading() {
        ready();
        reads++;
        trace.push("Reading continues");
      },
    });
    try {
      await worker(port);
    } finally {
      closed = true;
    }
    const failures = [];
    if (invalid || cursor !== points.length) failures.push("Invalid checkpoint sequence");
    if (stale) failures.push("Voice sent after opt-out");
    if (sent !== (change === null ? 1 : 0)) failures.push("Wrong number of voice sends");
    if (reads !== 1) failures.push("Reading must continue exactly once");
    return { change, sent, stale, reads, trace, failures, pass: !failures.length };
  }
  async function audit(worker) {
    const results = [];
    for (const change of scenarios) results.push(await run(worker, change));
    return results;
  }
  const api = Object.freeze({ audit, run, example, points, scenarios, labels, strategies });
  if (typeof module !== "undefined") module.exports = api;
  else root.ConsentRace = api;
})(globalThis);
