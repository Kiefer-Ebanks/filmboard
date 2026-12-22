// File: templates.test.ts
// Checks every roadmap template is well formed, so a typo in a new one
// can't break the roadmap or "Change template".

import { describe, expect, it } from "vitest";
import { ROADMAP_TEMPLATES } from "./templates.ts";

describe("roadmap templates", () => {
  it("have unique ids", () => {
    const ids = ROADMAP_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const template of ROADMAP_TEMPLATES) {
    it(`${template.name} has named acts, titled beats with hints, and no repeated beat names`, () => {
      const beats = template.acts.flatMap((act) => act.beats);
      expect(template.acts.every((act) => act.name.trim() !== "" && act.beats.length > 0)).toBe(true);
      expect(beats.every((beat) => beat.title.trim() !== "" && beat.prompt.trim() !== "")).toBe(true);
      // "Change template" matches beats by name, so names must be unique within a template.
      const names = beats.map((beat) => beat.title.toLowerCase());
      expect(new Set(names).size).toBe(names.length);
    });
  }
});
