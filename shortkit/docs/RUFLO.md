# RUFLO — what we took from it and why (evaluated 2026-12-07)

Ruflo (renzovisser069/ruflo, a fork of ruvnet/ruflo v3.84, MIT) is an **agent meta-harness** for Claude Code / Codex:
314+ MCP tools, multi-agent swarms, HNSW vector memory, 3-tier model routing, hooks, 12 background workers, 49 plugins.
Our process is one agent producing one video end to end; we measured where its money goes, then picked accordingly.

| Ruflo piece | Verdict | Why |
|---|---|---|
| **cost-tracker** (ledger, session, advise) | **ADOPTED** -> `pipeline/cost/` | Reads the local Claude Code logs, no network, no install. It proved the #1 cost: one long session re-reading ~536 k tokens every turn and ~$5 cache rewrites after breaks. Now every short is measured. |
| Advice "/compact or /clear between tasks" | **ADOPTED** as EFFICIENCY #1 | one fresh session per short |
| swarms / sub-agent teams | not adopted | each agent re-reads its own context: more tokens, and our steps are sequential (voice -> cues -> shots -> render). Background shell jobs already give the parallelism (voice + world build, 4 render workers). |
| HNSW / AgentDB memory | not adopted | our knowledge is small and structured (KNOWLEDGE.md, LESSONS.md, git): readable by any session, no DB to rebuild in a fresh container. |
| 3-tier model routing (Agent Booster -> Haiku -> Opus) | not adopted for now | the expensive part is context size, not the model doing small edits; routing would add tool overhead. Revisit if a short ever needs many mechanical edits. |
| ruflo-music | not adopted | generates through music.cognitum.one (an account + paid service); our synthesized score is free and cue-locked. |
| loop-workers / autopilot / hooks | not adopted | Remotion chunk workers + `finish.sh` already resume and self-heal; hooks would run inside every turn (cost). |
| ruflo-browser, testgen, security-audit, ... | not relevant | no browser automation or app code in the video pipeline. |

Re-evaluate when: shorts get produced in batches (then a per-short sub-session could be orchestrated), or the
music / voice plugins become free and local.
