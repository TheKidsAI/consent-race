// Replace this example with your adapter. Use fake ports, never real requests.
export default async function worker({ read, pause, sendVoice, keepReading }) {
  await pause("queue");
  await pause("retry");
  await pause("handoff");
  if (read()) sendVoice();
  keepReading();
}
