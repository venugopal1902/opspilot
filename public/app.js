const el = id => document.getElementById(id);
let incidentId = crypto.randomUUID();
let lastAnalysisKey = "";
let savedIncidents = [];
async function api(path, data) {
  const options = data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {};
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result;
}
function notice(text, error = false) { el("notice").textContent = text; el("notice").classList.toggle("error", error); }
function current() { return { id: incidentId, title: el("title").value.trim(), service: el("service").value.trim(), logs: el("logs").value.trim() }; }
function item(tag, text, className) { const node = document.createElement(tag); node.textContent = text; if (className) node.className = className; return node; }
async function refreshHistory() {
  const data = await api("/api/history");
  const memoryLabel = data.mode === "hindsight" ? "Hindsight memory" : "Sample memory";
  el("mode").textContent = data.band?.configured ? `${memoryLabel} · Band ready` : memoryLabel;
  el("share-band").hidden = !data.band?.configured;
  savedIncidents = data.incidents;
  renderHistory();
}
function renderHistory() {
  const query = el("history-search").value.trim().toLowerCase();
  const matches = savedIncidents.filter(incident => [incident.title, incident.service, incident.cause, incident.fix, incident.failed].some(value => (value || "").toLowerCase().includes(query)));
  el("history-count").textContent = query ? `${matches.length} found` : `${savedIncidents.length} saved`;
  el("history").replaceChildren();
  if (!matches.length) el("history").append(item("p", query ? "No saved incidents match your search." : "No resolved incidents yet.", "history-empty"));
  for (const incident of matches) {
    const card = item("article", "", "history-item");
    card.append(item("strong", incident.title), item("p", `${incident.service} · ${new Date(incident.savedAt).toLocaleDateString()}`, "muted"), item("p", `Cause: ${incident.cause}`), item("p", `Fix: ${incident.fix}`));
    if (incident.failed) card.append(item("p", `Tried without success: ${incident.failed}`));
    el("history").append(card);
  }
}
function clearResult() { el("result").hidden = true; el("loading").hidden = true; el("empty").hidden = false; el("result-status").textContent = "Awaiting incident"; }
for (const id of ["title", "service", "logs"]) el(id).addEventListener("input", () => { if (lastAnalysisKey && JSON.stringify(current()) !== lastAnalysisKey) { clearResult(); lastAnalysisKey = ""; } });
function updateLogCount() { el("log-count").textContent = `${el("logs").value.length.toLocaleString()} / 8,000 characters`; }
el("history-search").addEventListener("input", renderHistory);
function hasDraft() { return ["title", "service", "logs", "cause", "fix", "failed"].some(id => el(id).value.trim()); }
el("clear-incident").addEventListener("click", () => { if (hasDraft() && !confirm("Start over and discard the current unsaved fields?")) return; incidentId = crypto.randomUUID(); el("incident-form").reset(); el("resolution-form").reset(); lastAnalysisKey = ""; updateLogCount(); clearResult(); notice("Ready for a new incident."); });
el("logs").addEventListener("input", updateLogCount);
el("copy-analysis").addEventListener("click", async () => { try { await navigator.clipboard.writeText(el("analysis").textContent); notice("Investigation notes copied."); } catch { notice("Could not copy the notes. Select the text and copy it instead.", true); } });
el("download-analysis").addEventListener("click", () => { const incident = current(); const evidence = [...el("memories").querySelectorAll(".memory-card")].map(card => card.innerText).join("\n\n"); const report = `OPSPILOT INVESTIGATION\n\nIncident: ${incident.title}\nService: ${incident.service}\n\nSymptoms and logs:\n${incident.logs}\n\nAI suggestions are hypotheses. An engineer should verify the cause and fix.\n\nInvestigation notes:\n${el("analysis").textContent}\n\nRelated incident evidence:\n${evidence || "No related memory returned."}\n`; const url = URL.createObjectURL(new Blob([report], { type: "text/plain;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = "opspilot-investigation.txt"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notice("Investigation report downloaded. It contains the incident details you entered."); });
el("share-band").addEventListener("click", async () => { const incident = current(); el("share-band").disabled = true; notice("Sharing investigation notes to Band room…"); try { await api("/api/band/share", { title: incident.title, service: incident.service, analysis: el("analysis").textContent, cause: el("cause").value, fix: el("fix").value }); notice("Shared investigation notes to the Band room."); } catch (error) { notice(error.message, true); } finally { el("share-band").disabled = false; } });
el("demo").addEventListener("click", () => { if ((el("title").value || el("service").value || el("logs").value || el("cause").value || el("fix").value || el("failed").value) && !confirm("Loading the example will replace the current unsaved fields. Continue?")) return; incidentId = crypto.randomUUID(); el("incident-form").reset(); el("resolution-form").reset(); el("title").value = "Django API returns 500 after deployment"; el("service").value = "orders-api"; el("logs").value = "Deploy completed. GET /api/orders returns HTTP 500. Django startup log: ImproperlyConfigured: DATABASE_URL environment variable is not set."; updateLogCount(); clearResult(); lastAnalysisKey = ""; notice("Example loaded. Review the details and investigate."); });
el("incident-form").addEventListener("submit", async event => {
  event.preventDefault(); const incident = current(); el("analyze").disabled = true; el("empty").hidden = true; el("result").hidden = true; el("loading").hidden = false; el("result-status").textContent = "Investigating…"; notice("Searching incident memory and preparing an analysis…");
  try {
    const result = await api("/api/analyze", incident);
    if (JSON.stringify(current()) !== JSON.stringify(incident)) { clearResult(); notice("Incident changed. Run the investigation again.", true); return; }
    lastAnalysisKey = JSON.stringify(incident); el("analysis").textContent = result.analysis;
    el("memories").replaceChildren(); el("memory-count").textContent = `${result.memories.length} found`;
    if (!result.memories.length) el("memories").append(item("p", "No related incidents found. Start with the checks above and verify what applies.", "muted"));
    for (const memory of result.memories) { const card = item("article", "", "memory-card"); card.append(item("strong", memory.metadata.title || "Past incident"), item("p", `Source: ${memory.metadata.incident_id || memory.id}`, "source-id"), item("p", memory.text || "")); el("memories").append(card); }
    el("empty").hidden = true; el("loading").hidden = true; el("result").hidden = false; el("result-status").textContent = "Ready for review"; notice("Analysis ready. Verify the evidence before taking action.");
  } catch (error) { clearResult(); el("result-status").textContent = "Investigation failed"; notice(error.message, true); } finally { el("analyze").disabled = false; }
});
el("resolution-form").addEventListener("submit", async event => {
  event.preventDefault(); const incident = current();
  if (!el("incident-form").reportValidity()) { notice("Complete the incident details first.", true); return; }
  const button = event.submitter; button.disabled = true; notice("Saving the confirmed resolution…");
  try { await api("/api/resolve", { ...incident, cause: el("cause").value, fix: el("fix").value, failed: el("failed").value }); await refreshHistory(); incidentId = crypto.randomUUID(); lastAnalysisKey = ""; el("incident-form").reset(); el("resolution-form").reset(); updateLogCount(); clearResult(); notice("Resolution saved. Add the next incident to search this experience."); } catch (error) { notice(error.message, true); } finally { button.disabled = false; }
});
refreshHistory().catch(error => notice(error.message, true));
