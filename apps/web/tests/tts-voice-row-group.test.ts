import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { join } from "node:path";

const row = readFileSync(join(__dirname, "../components/TtsVoiceRow.tsx"), "utf8");

describe("TtsVoiceRow group parity with VoicePicker", () => {
  it("marks the row as a role=group labeled by chooseVoice heading", () => {
    expect(row).toContain('role="group"');
    expect(row).toContain('aria-labelledby="amoji-tts-voice-title"');
    expect(row).toContain('id="amoji-tts-voice-title"');
    expect(row).toContain("t(lang, 'chooseVoice')");
  });

  it("marks the active pin per locale+gender without a show-all toggle", () => {
    // Owner 2026-12-08: the rail shows the chosen language only (the language
    // fan is the language picker), so there is no show-all toggle — and no
    // `aria-pressed={showAll}` left behind. The pin is per (locale, gender)
    // since v2, so the mark resolves for the chip's own slot.
    expect(row).not.toContain('showAll');
    expect(row).toContain('activeIdFor');
    expect(row).toContain('activeIdFor(button.locale, button.deliveryGender)');
    expect(row).toContain('aria-pressed={selected}');
  });

  it("highlights the active pin per locale in show-all (not only the current lang)", () => {
    expect(row).toContain("activeIdFor");
    expect(row).toContain("activeIdFor(button.locale, button.deliveryGender)");
    expect(row).not.toMatch(/button\.locale === lang && button\.id === activeId/);
  });
});