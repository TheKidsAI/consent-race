import race from "./race.js";
import worker from "./worker.mjs";
const args = process.argv.slice(2);
if (args.some(arg => !["--check", "--json"].includes(arg))) {
  console.error("Usage: node cli.mjs [--check] [--json]");
  process.exit(2);
}
const check = args.includes("--check");
const groups = {};
try {
  if (check) groups.adapter = await race.audit(worker);
  else for (const key of Object.keys(race.strategies)) {
    groups[key] = await race.audit(port => race.example(port, key));
  }
  if (args.includes("--json")) console.log(JSON.stringify(groups));
  else for (const [name, rows] of Object.entries(groups)) {
    console.log("\n" + (race.strategies[name] || "Your worker"));
    for (const row of rows) console.log(
      row.pass ? "PASS" : "FAIL",
      (row.change || "no opt-out").padEnd(12),
      "voice sends", row.sent, "| reading", row.reads, "|", row.failures.join(", ")
    );
  }
  if (check && !groups.adapter.every(row => row.pass)) process.exitCode = 1;
  if (!check && !args.includes("--json")) console.log("\nDemo includes deliberate failures. Run node cli.mjs --check to gate your adapter.");
} catch {
  console.error("Worker failed. Check that all three pauses are awaited in order.");
  process.exitCode = 2;
}
