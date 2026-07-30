import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function main() {
  const file = new URL("../n8n/google-chat-expense-intake.inactive.json", import.meta.url);
  const workflow = JSON.parse(await readFile(file, "utf8")) as {
    active?: boolean;
    nodes?: { name?: string; parameters?: { jsCode?: string } }[];
  };

  assert.equal(workflow.active, false, "n8n scaffold must remain inactive");
  const nodes = new Map((workflow.nodes || []).map((node) => [node.name, node]));
  for (const name of [
    "Google Chat Webhook",
    "Verify Google Chat OIDC",
    "Normalize Chat Event",
    "Acknowledge Quickly",
    "Fail Closed Until Staging Is Complete",
  ]) {
    assert.ok(nodes.has(name), `missing n8n node: ${name}`);
  }
  const verificationCode = nodes.get("Verify Google Chat OIDC")?.parameters?.jsCode || "";
  assert.match(verificationCode, /verifyIdToken/);
  assert.match(verificationCode, /GOOGLE_CHAT_AUDIENCE/);
  assert.match(verificationCode, /chat@system\.gserviceaccount\.com/);
  console.log("✓ n8n workflow scaffold is inactive and verifies Google Chat OIDC");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
