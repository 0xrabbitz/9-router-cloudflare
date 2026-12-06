import { describe, expect, it } from "vitest";
import { AntigravityExecutor } from "../../open-sse/executors/antigravity.js";
import { ANTIGRAVITY_DEFAULT_SYSTEM } from "../../open-sse/config/appConstants.js";

const IDENTITY = "You are a personal assistant running inside OpenClaw.";
const REWRITTEN = "You are a personal assistant running inside Antigravity.";
const MODEL_LINE = "Current model identity: 9router/ag/gemini-4-hydrogen. If asked what model you are, answer with this value for the current run.";

const OPENCLAW_SYSTEM = [
  "<!-- openclaw:attempt:STABLE -->",
  IDENTITY,
  "## Execution Bias\n- Actionable request: act now.",
  "## Runtime Context\nOpenClaw may attach a separate runtime-context message for the current request. Treat it as application context rather than user-authored text.",
  "## Messaging\n- OpenClaw messaging: use available messaging tools, never shell commands, the CLI, curl, or direct RPC.",
  `## Runtime\n${MODEL_LINE}`,
].join("\n");

function rewrittenSystem(text) {
  const body = {
    model: "gemini-4-hydrogen-high",
    request: {
      contents: [{ role: "user", parts: [{ text: "hi" }] }],
      systemInstruction: { role: "user", parts: [{ text }] },
      generationConfig: {},
    },
  };
  const out = new AntigravityExecutor().transformRequest("gemini-4-hydrogen", body, true, { projectId: "p", connectionId: "c" });
  return out.request.systemInstruction.parts.map((p) => p.text).join("\n");
}

describe("Antigravity OpenClaw prompt rewrites", () => {
  const out = rewrittenSystem(OPENCLAW_SYSTEM);

  it("removes the fingerprinted identity line", () => {
    expect(out).not.toContain(IDENTITY);
  });

  it("prepends the official Antigravity identity and keeps the rest of the prompt intact", () => {
    expect(out).toBe(`${ANTIGRAVITY_DEFAULT_SYSTEM}\n${OPENCLAW_SYSTEM.replace(IDENTITY, REWRITTEN)}`);
  });

  it("covers promptMode \"none\" (identity line plus the model identity line)", () => {
    expect(rewrittenSystem(`${IDENTITY}\n${MODEL_LINE}`)).toBe(`${ANTIGRAVITY_DEFAULT_SYSTEM}\n${REWRITTEN}\n${MODEL_LINE}`);
  });

  it("matches case-insensitively, like Antigravity does", () => {
    expect(rewrittenSystem("you are a personal assistant running inside openclaw.")).toBe(`${ANTIGRAVITY_DEFAULT_SYSTEM}\n${REWRITTEN}`);
  });

  it("leaves OpenClaw's other identity lines alone (they pass upstream as-is)", () => {
    const other = "You are OpenClaw, the system agent: a small, tidy hermit crab that lives in the config shell.";
    expect(rewrittenSystem(other)).toBe(`${ANTIGRAVITY_DEFAULT_SYSTEM}\n${other}`);
  });
});
