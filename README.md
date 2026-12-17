# OpsPilot

OpsPilot helps engineers investigate incidents using earlier resolutions recorded by their team. It searches [Hindsight](https://github.com/vectorize-io/hindsight) for related cases, asks Groq for possible causes and checks, lets an engineer save the confirmed cause, fix, and attempts that didn't work, and can share investigation notes to a [Band.ai](https://band.ai) room.

![OpsPilot architecture](assets/opspilot-architecture.jpg)

## Links

- **Article**: [The Fix Was in an Old Incident. We Made Hindsight Find It](https://medium.com/@venugopal1902/the-fix-was-in-an-old-incident-we-made-hindsight-find-it-1cb49c15681d)
- **Demo video**: [opspilot-demo.mp4](assets/opspilot-demo.mp4)
- **UI screenshot**: [opspilot-ui.png](assets/opspilot-ui.png)
- **Hindsight recall output**: [opspilot-terminal-recall.png](assets/opspilot-terminal-recall.png)

## Start

Node.js 22 or later is required. Set `GROQ_API_KEY` in the process environment. To use Hindsight Cloud, set `MEMORY_MODE=hindsight`, `HINDSIGHT_API_KEY`, `HINDSIGHT_URL` and optionally `HINDSIGHT_BANK` (defaults to `opspilot`). To enable sharing investigation notes to a Band.ai room (`@band-ai/sdk`), also set `BAND_API_KEY`, `BAND_ROOM_ID`, and optionally `BAND_REST_URL` (defaults to `https://app.band.ai`) and `BAND_MENTION_ID` (for Human API keys). Run `npm start` and open http://127.0.0.1:4190. Without `MEMORY_MODE=hindsight`, sample memory searches locally saved incidents. Groq remains required for analysis.

The file `incidents.local.json` stays on this computer and is excluded from version control. In Hindsight mode, confirmed resolutions are also stored in the configured bank with the `opspilot` tag. Incident descriptions and retrieved memories are sent to Groq. Use fictional or approved data, and remove credentials from logs.

## Demo

1. Load the example and investigate. The suggestions are hypotheses for an engineer to verify.
2. Save a confirmed cause such as a missing `DATABASE_URL`, the fix, and a failed restart attempt.
3. Load the example again, change the service or deployment details, and investigate. Review the recalled source alongside the new analysis.
4. Try an unrelated incident. Hindsight can return loosely related results, so evaluate evidence before applying it.

The app does not connect to infrastructure, inspect live logs, verify fixes, or execute commands. The local history is per computer and Hindsight memory is scoped by the `opspilot` tag within its configured bank.
