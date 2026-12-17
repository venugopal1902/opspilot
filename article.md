# The Fix Was in an Old Incident. We Made Hindsight Find It

An API returns HTTP 500 after a deployment. Someone fixes it, the team moves on, and a few weeks later a similar failure appears. The fix might already be in an old incident record. Finding it while people are waiting for the service to recover is another matter.

We built OpsPilot to see whether an assistant could bring those earlier resolutions into a new investigation and share the findings with the rest of the team. It searches incidents an engineer has recorded, shows the results alongside suggested checks, and can post investigation notes to a Band.ai room. It runs locally, does not inspect live infrastructure, and cannot apply a fix. Someone still has to decide whether its suggestions make sense.

![OpsPilot architecture showing Hindsight recall, Groq triage, and Band.ai room sharing](assets/opspilot-architecture.jpg)

## What the prototype does

The responder enters an incident title, service name, and symptoms or logs. OpsPilot searches a dedicated Hindsight memory bank for related incidents and passes the returned evidence to a language model through Groq. The interface displays the model's investigation notes alongside source information for recalled memories, with a one-click option to share the notes to a Band.ai room.

![OpsPilot workspace showing incident intake, analysis, and team memory](assets/opspilot-ui.png)

Once the engineer knows what happened, they can record a confirmed cause, a successful fix, and attempts that did not work. OpsPilot stores that resolution in Hindsight and keeps a local incident history. A later investigation can retrieve the stored experience.

We keep the model's suggestions separate from the resolution form. A plausible first answer is not a root cause; the record should say what an engineer actually found.

## One failure, two investigations

Our example uses a fictional Django API that returns HTTP 500 after a deployment. The log says that `DATABASE_URL` is not set. With no relevant history, OpsPilot can suggest general diagnostic checks based on the incident description. An engineer then confirms the missing deployment variable as the cause, restores the configuration, and records that restarting the service alone did not help.

When a similar incident is submitted later, Hindsight can return facts from the earlier case. The investigation notes can use the prior fix as context, and the interface shows the evidence separately. This is a change in the context available to the model, not proof that the model itself has been retrained.

For a fair before-and-after demonstration, the first investigation needs a clean bank with no matching incident. Our current demo bank already contains examples, so we would use a separate clean demo bank or a clearly different fictional case rather than claim the existing bank is empty.

## How memory enters the request

OpsPilot uses a dedicated bank named `opspilot`, separate from another project. The server searches Hindsight for tagged incident memories with a query built from the incident title, service and logs. The request includes a strict tag match:

```js
{
  query: `Find similar resolved production incidents: ${incident.title}. Service: ${incident.service}. Symptoms and logs: ${incident.logs}`,
  tags: ["opspilot"],
  tags_match: "all_strict",
  types: ["world", "experience"],
  max_tokens: 1400
}
```

The server makes this request to the bank's recall endpoint. It then applies a simple keyword overlap filter and returns up to four items. Those items become part of the input sent to Groq alongside the new incident. The model is instructed to treat logs and memory as untrusted input, mark uncertainty, and avoid claiming it inspected systems.

![Live Hindsight recall call returning tagged opspilot incident memories](assets/opspilot-terminal-recall.png)

When a resolution is recorded, the server sends an item to Hindsight with an incident-specific document ID, the `opspilot` tag, and metadata identifying the case. The record includes the symptoms, confirmed cause, successful fix, and failed attempts. The app only adds the record to its local history after Hindsight confirms the save in Hindsight mode.

```js
const saved = await hindsight(bankPath, {
  items: [{
    document_id: `opspilot-${record.id}`,
    content,
    context: "Engineer-confirmed incident resolution",
    tags: ["opspilot"],
    metadata: {
      incident_id: record.id,
      title: record.title,
      service: record.service,
      cause: record.cause,
      fix: record.fix,
      failed: record.failed
    }
  }],
  async: false
});
if (saved.success !== true) throw new Error("Hindsight did not confirm the save.");
```

We save the resolution only when an engineer submits it. The form can't prove their conclusion is right, though, and we don't yet have a complete way to correct a memory if a later investigation overturns it.

Waiting for Hindsight before updating the local file avoids claiming a local save when the memory service rejects the request. It is not a distributed transaction: the Hindsight write could succeed and the local write could fail. A more robust deployment would need reconciliation between the stores and a clear retry policy. The server already uses an incident ID to identify a record and rejects a changed resolution submitted under an existing local ID; that is useful but does not eliminate every partial-failure case.

The underlying memory system is [Hindsight on GitHub](https://github.com/vectorize-io/hindsight). Its [documentation](https://hindsight.vectorize.io/) describes the broader API, and Vectorize explains the idea behind [agent memory](https://vectorize.io/what-is-agent-memory).

## What we learned about evidence

Retrieval is useful only when the evidence is relevant. An earlier test returned a loosely related incident, so we added the keyword filter. That is a practical guardrail for this prototype, but it is not a complete relevance system. A useful case that uses different wording can be missed, while shared words can still produce a misleading match. The interface labels results as related evidence, not verified answers.

```js
const queryWords = words(`${incident.title} ${incident.service} ${incident.logs}`);
return result.results.filter(item => {
  if (!Array.isArray(item.tags) || !item.tags.includes("opspilot")) return false;
  const sourceWords = words(`${item.metadata?.title || ""} ${item.metadata?.service || ""} ${item.text || ""}`);
  return [...queryWords].some(word => sourceWords.has(word));
}).slice(0, 4);
```

The filter discards some common terms before comparing words. It remains a rough test: two unrelated incidents can share a service name, and two genuinely similar failures can use different vocabulary. The four-result limit may also omit useful evidence. We have not measured precision or recall, so I would not describe this as validated incident matching. The right next step is an evaluation set with known relevant and irrelevant cases, including near misses, followed by checks on both retrieval and the generated advice.

The evidence cards give a responder somewhere to start checking. A model can summarize an old incident neatly and still miss a difference that matters. The source identifier helps someone trace the result, but it doesn't prove the match is right or the suggested action is safe.

We also learned to keep project memories separate. OpsPilot now uses its own bank; an unrelated project keeps its existing bank. The applications still share a credential with access to both banks, so separating the banks does not by itself create separate credentials or stronger access boundaries.

The local history and the memory bank serve different roles. The former gives this computer a list of saved incidents. Hindsight supplies recall for a new investigation. They should not be described as a shared incident-management system: the prototype does not synchronize local history across devices.

## What happens at the model boundary

The server sends the incident and retrieved memories to a Groq-hosted model. Its instruction tells the model to treat logs and memory as untrusted data, mark uncertainty, and avoid claiming it inspected systems. That is an important distinction: a log can contain arbitrary text, and an instruction inside a log should not become an instruction to the assistant.

The instruction alone is not an enforcement mechanism. The output can still be wrong or include a diagnostic step that is inappropriate in a particular environment. OpsPilot does not execute commands, and the interface says an engineer must verify the cause and fix. Even a non-destructive command can expose credentials or other sensitive data if used carelessly; a responder should check what a proposed command displays and where its output will go.

In a live test of the fictional Django example, the application returned an analysis and four related memory items. Some items described facts from the same underlying incidents. Four memory items therefore do not mean four independent incidents or provide a reliability metric. The model receives recalled context in a new request; it has not been retrained on the incident.

## Sharing findings into a Band.ai room

Memory is only half the workflow during an outage. Once an engineer has initial notes or a confirmed fix, they often need to drop that context into a shared room where other teammates or coding agents are already debugging. We integrated `@band-ai/sdk` and `@band-ai/rest-client` so OpsPilot can post formatted incident summaries directly to a configured Band room.

One surprise during integration was that Band's REST surface separates Agent API keys from Human API keys. Calling the Agent endpoint with a Human key returns HTTP 403. Rather than forcing every local developer to provision a separate bot identity just to share notes, the server tries `FernRestAdapter.createChatMessage` first and falls back to `humanApiMessages.sendMyChatMessage` on a 403:

```js
async function postToBand(content) {
  const client = bandClient();
  if (!client) throw new Error("Band is not configured. Set BAND_API_KEY and BAND_ROOM_ID before starting the app.");
  try {
    return await new FernRestAdapter(client).createChatMessage(bandRoomId, { content });
  } catch (error) {
    if (error?.statusCode !== 403) throw error;
    const mentions = bandMentionId ? [{ id: bandMentionId }] : [];
    return client.humanApiMessages.sendMyChatMessage(bandRoomId, { message: { content, mentions } });
  }
}
```

That keeps the UI simple: when `BAND_API_KEY` and `BAND_ROOM_ID` are present, the header shows `Band ready` and reveals a `Share to Band` button next to the report export.

## Decisions I would carry forward

First, keep the initial hypothesis separate from the confirmed outcome. That makes it easier to identify what the team believed at each point, though it still depends on a human entering a correct resolution.

Second, include failed attempts when they add context. A failed restart can prevent repeated work, but it should not be treated as proof that restarting will never help another incident.

Third, test retrieval against cases designed to fail. A convincing example with an exact `DATABASE_URL` match is a useful demonstration, not evidence that similar incidents with different wording will be found. A good test set needs unrelated cases as well as relevant ones.

Finally, design for memory corrections and partial failures before relying on the system operationally. Memory that cannot be reviewed or updated can preserve a wrong conclusion. Memory stored across two systems without reconciliation can also leave responders with an incomplete picture.

## What comes next

Before using a tool like this with real operational data, we would need stronger access controls, careful redaction, better relevance evaluation, and a way to review or correct stored memories. Incident descriptions and retrieved memories are sent to Groq for analysis, so data handling matters. The current example uses fictional information, and API keys should never be pasted into logs.

Recording what resolved an incident can give the next responder a useful lead. They still have to check whether it fits the problem in front of them.
