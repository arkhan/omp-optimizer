import { describe, expect, it } from "bun:test";
import { createMode } from "./mode.ts";
import type { OptimizerStatus } from "./status.ts";

type Handler = (event: unknown, ctx: unknown) => Promise<unknown> | unknown;

function setup() {
	const handlers: Record<string, Handler> = {};
	const pi = {
		on: (name: string, fn: Handler) => {
			handlers[name] = fn;
		},
		appendEntry: () => {},
	};
	const status = { set: () => {} } as unknown as OptimizerStatus;
	const handle = createMode(pi as never, status, {
		name: "caveman",
		help: "h",
		levels: ["off", "full"] as const,
		buildPrompt: (l) => (l === "off" ? "" : "FRAGMENT"),
		resolve: (v) => (v === "full" || v === "off" ? v : null),
		notify: (l) => l,
	});
	return { handlers, handle };
}

describe("createMode before_agent_start", () => {
	it("appends its fragment to the chained systemPrompt array (omp contract)", async () => {
		const { handlers } = setup();
		// Level defaults to off until session_start restores it; force via disk-free path.
		await handlers.session_start?.(
			{},
			{ sessionManager: { getEntries: () => [{ type: "custom", customType: "caveman-level", data: { level: "full" } }] }, ui: { setStatus: () => {} } },
		);
		const out = (await handlers.before_agent_start?.({ systemPrompt: ["base"] }, {})) as { systemPrompt?: string[]; systemPromptAppend?: string };
		expect(out.systemPrompt).toEqual(["base", "FRAGMENT"]);
		expect(out.systemPromptAppend).toBeUndefined();
	});

	it("does not re-add a fragment already present in the base", async () => {
		const { handlers } = setup();
		await handlers.session_start?.(
			{},
			{ sessionManager: { getEntries: () => [{ type: "custom", customType: "caveman-level", data: { level: "full" } }] }, ui: { setStatus: () => {} } },
		);
		expect(await handlers.before_agent_start?.({ systemPrompt: ["base", "FRAGMENT"] }, {})).toBeUndefined();
	});
});
