---
name: verify
description: Verify Sensor Bar Card Plus changes through proportional exploratory browser interaction in an isolated native Home Assistant instance. Use for implementation verification; ordinary documentation-only edits need no application run.
---

# Verify Sensor Bar Card Plus

Follow repository `AGENTS.md`, `CONTRIBUTING.md` (validation, recovery, defect evidence and authorization), and `ARCHITECTURE.md`. This skill complements existing unit and Playwright coverage. It is not a new release gate or full native S5c acceptance.

1. Identify the assignment and changed behavior. Record the exact Git revision and dirty state. For build-input changes, build and verify the distribution using the existing policy; otherwise identify the matching committed trio. Install both companions before Core, register only Core, refresh the browser and verify the actual served bytes/revision.
2. Read the local environment instructions in `private/validation/v1.12/ASSIGNMENT-261-IMPLEMENTATION.md` and its linked runbook. Reuse the dedicated localhost `sbcp-verify` container and persistent test account. Inspect container identity, loopback binding and mounts before use. If the private record or environment is missing, report that prerequisite rather than choosing an operational installation. Never use `/Volumes/config`, production credentials/data or real actuators.
3. Load the relevant native storage dashboard and deterministic simulated data. The existing v1.12 showcase package, dashboard and installation guide under `examples/` supply sliders, Attributes, Stacks, Ranges and Recorder consumers. Preserve unrelated test scenarios; restore only the scenario you changed.
4. Exercise the specific change through the actual Home Assistant frontend with available authorized browser tools. Use real sliders, pickers and editor controls; save and reopen when persistence matters. Native HA configuration events, selectors and Recorder must participate. Fixture output or direct DOM/config mutation does not prove a native interaction.
5. Deliberately try a small, relevant set of failure conditions: zero/extreme or unavailable inputs, invalid Range order, rapid changes, cancellation, navigation/refresh, narrow layout or keyboard focus as appropriate. Do not expand every assignment into the complete matrix. Apply the existing defect policy; record findings without fixing outside the assignment's authority.
6. Inspect screenshots and actual visual behavior, including the settled state and motion where relevant. Check labels, geometry, focus and clipping rather than relying only on successful commands or DOM assertions. Retain representative screenshots and concise steps with before/after values.
7. Append exact environment/image, candidate digests, journeys, observed results, evidence paths, limitations, material findings and elapsed time to the existing numbered assignment report. Distinguish passed, failed, blocked and untested. Do not claim owner acceptance, full S5c, restart reuse or Recorder history without evidence. If infrastructure is blocked, record the exact blocker and smallest resolution; keep the assignment time limit.

Invoke from a fresh session rooted in this repository: `Use $verify for Assignment N: <title>; verify <changed behavior> and record evidence in <existing report>.` Codex discovers this folder through `.agents/skills/verify/SKILL.md`. If absent from the picker, restart the session or explicitly attach this file.
