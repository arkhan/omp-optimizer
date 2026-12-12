import { describe, expect, it } from "bun:test";
import {
	buildHelp,
	buildPrompt,
	LEVEL_NUMBERS,
	LEVELS,
	type Level,
	resolveLevel,
	STATUS_LABELS,
	STOP_ALIASES,
	toggleLevel,
} from "./ponytail.ts";

// ── LEVELS ────────────────────────────────────────────────────────────────────

describe("LEVELS", () => {
	it("contains off as first entry", () => {
		expect(LEVELS[0]).toBe("off");
	});

	it("contains all expected levels", () => {
		const expected: Level[] = ["off", "lite", "full", "ultra"];
		for (const l of expected) expect(LEVELS).toContain(l);
	});

	it("has no micro level (caveman-only)", () => {
		expect(LEVELS).not.toContain("micro" as Level);
	});
});

// ── STOP_ALIASES ──────────────────────────────────────────────────────────────

describe("STOP_ALIASES", () => {
	it("includes off, stop, quit", () => {
		expect(STOP_ALIASES.has("off")).toBe(true);
		expect(STOP_ALIASES.has("stop")).toBe(true);
		expect(STOP_ALIASES.has("quit")).toBe(true);
	});

	it("does not include active levels", () => {
		expect(STOP_ALIASES.has("full")).toBe(false);
		expect(STOP_ALIASES.has("ultra")).toBe(false);
	});
});

// ── STATUS_LABELS ─────────────────────────────────────────────────────────────

describe("STATUS_LABELS", () => {
	it("has a label for every non-off level", () => {
		const nonOff = LEVELS.filter((l) => l !== "off") as Exclude<Level, "off">[];
		for (const l of nonOff) {
			expect(STATUS_LABELS[l]).toBeTruthy();
		}
	});

	it("levels are uppercase", () => {
		expect(STATUS_LABELS.lite).toBe("LITE");
		expect(STATUS_LABELS.full).toBe("FULL");
		expect(STATUS_LABELS.ultra).toBe("ULTRA");
	});
});

// ── resolveLevel ──────────────────────────────────────────────────────────────

describe("resolveLevel", () => {
	it("resolves valid levels", () => {
		expect(resolveLevel("lite")).toBe("lite");
		expect(resolveLevel("full")).toBe("full");
		expect(resolveLevel("ultra")).toBe("ultra");
		expect(resolveLevel("off")).toBe("off");
	});

	it("maps stop aliases to off", () => {
		expect(resolveLevel("stop")).toBe("off");
		expect(resolveLevel("quit")).toBe("off");
	});

	it("is case-insensitive", () => {
		expect(resolveLevel("FULL")).toBe("full");
		expect(resolveLevel("Ultra")).toBe("ultra");
		expect(resolveLevel("STOP")).toBe("off");
	});

	it("trims whitespace", () => {
		expect(resolveLevel("  full  ")).toBe("full");
	});

	it("returns null for unknown input", () => {
		expect(resolveLevel("unknown")).toBeNull();
		expect(resolveLevel("")).toBeNull();
		expect(resolveLevel("config")).toBeNull(); // config handled separately
		expect(resolveLevel("micro")).toBeNull(); // no micro level
	});
});

// ── numeric levels ────────────────────────────────────────────────────────────

describe("numeric levels", () => {
	it("maps 1/2/3 to lite/full/ultra", () => {
		expect(resolveLevel("1")).toBe("lite");
		expect(resolveLevel("2")).toBe("full");
		expect(resolveLevel("3")).toBe("ultra");
	});

	it("maps 0 to off", () => {
		expect(resolveLevel("0")).toBe("off");
	});

	it("LEVEL_NUMBERS only covers 1-3", () => {
		expect(Object.keys(LEVEL_NUMBERS).sort()).toEqual(["1", "2", "3"]);
	});

	it("rejects out-of-range numbers", () => {
		expect(resolveLevel("4")).toBeNull();
		expect(resolveLevel("9")).toBeNull();
	});

	it("trims whitespace around numbers", () => {
		expect(resolveLevel("  2  ")).toBe("full");
	});
});

// ── buildHelp ─────────────────────────────────────────────────────────────────

describe("buildHelp", () => {
	it("lists numeric shortcuts", () => {
		const help = buildHelp("off");
		expect(help).toContain("1");
		expect(help).toContain("lite");
		expect(help).toContain("2");
		expect(help).toContain("full");
		expect(help).toContain("3");
		expect(help).toContain("ultra");
	});

	it("shows current level when active", () => {
		expect(buildHelp("ultra")).toContain("ULTRA");
	});

	it("shows off when disabled", () => {
		expect(buildHelp("off")).toContain("off");
	});

	it("mentions config", () => {
		expect(buildHelp("off")).toContain("config");
	});
});

// ── toggleLevel ───────────────────────────────────────────────────────────────

describe("toggleLevel", () => {
	it("off → full", () => {
		expect(toggleLevel("off")).toBe("full");
	});

	it("full → off", () => {
		expect(toggleLevel("full")).toBe("off");
	});

	it("any non-off level → off", () => {
		const nonOff = LEVELS.filter((l) => l !== "off") as Level[];
		for (const l of nonOff) {
			expect(toggleLevel(l)).toBe("off");
		}
	});
});

// ── buildPrompt ───────────────────────────────────────────────────────────────

describe("buildPrompt", () => {
	it("returns empty string for off", () => {
		expect(buildPrompt("off")).toBe("");
	});

	it("includes BASE ladder for all active levels", () => {
		for (const l of ["lite", "full", "ultra"] as Level[]) {
			expect(buildPrompt(l)).toContain("PONYTAIL MODE ACTIVE");
			expect(buildPrompt(l)).toContain("first option that fully works");
		}
	});

	it("includes SAFETY clause for all active levels", () => {
		for (const l of ["lite", "full", "ultra"] as Level[]) {
			expect(buildPrompt(l)).toContain("Never cut:");
		}
	});

	it("each level has distinct intensity instructions", () => {
		const lite = buildPrompt("lite");
		const ultra = buildPrompt("ultra");
		expect(lite).toContain("name the smaller option");
		expect(ultra).toContain("YAGNI extremist");
		expect(lite).not.toContain("YAGNI extremist");
	});

	it("maps change scope and reuse before writing", () => {
		const full = buildPrompt("full");
		expect(full).toContain("List every place the change must reach");
		expect(full).toContain("Already in this codebase");
		expect(full).toContain("grep every caller");
	});

	it("marks shortcuts with the neutral marker and still recognizes the old one", () => {
		const full = buildPrompt("full");
		expect(full).toContain("`shortcut: <the limit>, <when to upgrade>`");
		expect(full).toContain("Older `ponytail:` markers");
	});

	it("keeps changes surgical, states assumptions and defines a check first", () => {
		const full = buildPrompt("full");
		expect(full).toContain("every changed line traces to the request");
		expect(full).toContain("Remove only the imports, variables and functions YOUR change orphaned");
		expect(full).toContain("State a non-obvious assumption");
		expect(full).toContain("Turn the task into a check before coding");
	});

	it("ends the reply with skipped/unchecked lines", () => {
		expect(buildPrompt("full")).toContain("what you skipped or did not check");
	});
});
