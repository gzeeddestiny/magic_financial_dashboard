import assert from "node:assert/strict";
import test from "node:test";
import { extractSlipData } from "./ai/ocr";

test("OCR fails closed when OpenRouter is not configured", async () => {
  const previous = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  try {
    await assert.rejects(
      extractSlipData("AA==", "image/png"),
      /OPENROUTER_API_KEY/,
    );
  } finally {
    if (previous === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = previous;
  }
});
