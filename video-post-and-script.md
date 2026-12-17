# OpsPilot Video Post & Narration Script

## Video Post Caption (LinkedIn / X)

When an outage repeats, the fix is often sitting in an old incident record.

In this 3-minute walkthrough, we show how **OpsPilot** brings past resolutions back into the investigation using **Hindsight**, **Groq**, and **Band.ai**:

- Submit symptoms and logs to recall engineer-confirmed fixes from Hindsight
- Review Groq triage notes alongside the recalled evidence
- Share investigation notes to a Band.ai room in one click
- Save the confirmed cause, fix, and failed attempts for next time

GitHub: https://github.com/venugopal1902/opspilot
Article: https://medium.com/@venugopal1902/the-fix-was-in-an-old-incident-we-made-hindsight-find-it-1cb49c15681d

#AIAgents #Hindsight #AgentMemory #BandAI #DevOps

---

## 3-Minute Demo Video Script

### 0:00 – 0:25 | Intro & Problem
**On screen:** OpsPilot workspace (`http://127.0.0.1:4190`)
**Narration:**
> "Hi, I'm Sreeja. When an API starts throwing 500s after a deployment, the fix is often something your team already solved weeks ago. Finding that old resolution while everyone is waiting is the hard part. We built OpsPilot to bring engineer-confirmed incident memory into the next investigation—using Hindsight, Groq, and Band.ai."

### 0:25 – 0:55 | First Investigation (No Matching Memory Yet)
**On screen:** Load or enter a fresh fictional incident (e.g. `orders-api` returning HTTP 500 with `DATABASE_URL is not set`). Click **Investigate incident**.
**Narration:**
> "Let's start with a clean case. I'll paste the service name and logs and run an investigation. Right now there's no matching history, so Groq gives us general diagnostic checks—clearly marked as hypotheses for an engineer to verify."

### 0:55 – 1:35 | Save the Confirmed Outcome (Hindsight Retain)
**On screen:** Scroll to **Record the resolution**, enter the confirmed root cause (`DATABASE_URL missing`), successful fix (`Added DATABASE_URL and redeployed`), and failed attempt (`Restarting the service did not help`). Click **Save confirmed resolution**.
**Narration:**
> "Once we find what actually fixed it, we don't save the AI's guess—we save what the engineer confirmed, including what didn't work. OpsPilot writes that resolution to a dedicated `opspilot` bank in Hindsight and updates our local history."

### 1:35 – 2:20 | Second Investigation (Hindsight Recall + Band.ai Share)
**On screen:** Submit a similar deployment failure. Show the **Related incident evidence** cards returned from Hindsight alongside the updated Groq notes, then click **Share to Band** (when `BAND_ROOM_ID` is configured).
**Narration:**
> "Now when a similar failure happens later, Hindsight recalls the earlier confirmed fix and failed restart, and passes that context to Groq. We see the source IDs right next to the notes, and with one click we can share the summary into a Band.ai room so teammates and coding agents stay in sync."

### 2:20 – 3:00 | Wrap-Up & Guardrails
**On screen:** Show **Download report**, **Incident history** search, and the GitHub repo (`github.com/venugopal1902/opspilot`).
**Narration:**
> "OpsPilot never runs commands on production or applies fixes on its own—an engineer always verifies the evidence. The full code and write-up are linked below. Thanks for watching."
