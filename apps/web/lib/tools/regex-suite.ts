import { z } from "zod";

export const suiteSizeLimit = 1024 * 1024;
export const maxCases = 50;
export const maxCaseLength = 16000;
export const maxPatternLength = 1000;
export const storageKey = "utils-live:regex-suite:v1";

const capturesSchema = z
  .array(z.string().max(maxCaseLength).nullable())
  .max(100);
const caseSchema = z
  .object({
    input: z.string().max(maxCaseLength),
    match: z.boolean(),
    captures: capturesSchema.optional(),
  })
  .strict()
  .refine((item) => item.match || item.captures === undefined);
const suiteSchema = z
  .object({
    version: z.literal(1),
    engine: z.literal("javascript"),
    pattern: z.string().max(maxPatternLength),
    flags: z.string().max(8),
    cases: z.array(caseSchema).min(1).max(maxCases),
  })
  .strict();

export type RegexSuite = z.infer<typeof suiteSchema>;
export type DraftCase = { input: string; match: boolean; captures: string };
export type DraftSuite = { pattern: string; flags: string; cases: DraftCase[] };
export type CaseResult = {
  passed: boolean;
  actual: null | {
    text: string;
    index: number;
    captures: (string | null)[];
    captureCount: number;
  };
};

export function parseSuite(contents: string): RegexSuite {
  if (new Blob([contents]).size > suiteSizeLimit) throw new Error("size");
  const parsed = suiteSchema.safeParse(JSON.parse(contents) as unknown);
  if (!parsed.success) throw new Error("schema");
  return parsed.data;
}

export function editSuite(suite: RegexSuite): DraftSuite {
  return {
    pattern: suite.pattern,
    flags: suite.flags,
    cases: suite.cases.map((item) => ({
      input: item.input,
      match: item.match,
      captures: item.captures ? JSON.stringify(item.captures) : "",
    })),
  };
}

export function readDraft(
  draft: DraftSuite
): { suite: RegexSuite } | { invalidCase: number } | { tooLarge: true } {
  const cases: RegexSuite["cases"] = [];
  for (const [index, item] of draft.cases.entries()) {
    if (!item.match || !item.captures.trim()) {
      cases.push({ input: item.input, match: item.match });
      continue;
    }
    try {
      const captures = capturesSchema.parse(
        JSON.parse(item.captures) as unknown
      );
      cases.push({ input: item.input, match: true, captures });
    } catch {
      return { invalidCase: index + 1 };
    }
  }
  const suite: RegexSuite = {
    version: 1,
    engine: "javascript",
    pattern: draft.pattern,
    flags: draft.flags,
    cases,
  };
  if (new Blob([JSON.stringify(suite, null, 2)]).size > suiteSizeLimit)
    return { tooLarge: true };
  return { suite };
}

export type SuiteReply = { results: CaseResult[] } | { invalidPattern: string };

export async function evaluateSuite(
  suite: RegexSuite,
  signal: AbortSignal
): Promise<SuiteReply> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker("/workers/regex-suite-v1.js");
    function stop(): void {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
    }
    function abort(): void {
      stop();
      reject(new DOMException("Stopped", "AbortError"));
    }
    function fail(reason: string): void {
      stop();
      reject(new Error(reason));
    }
    let timer = setTimeout(() => fail("load"), 15000);
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = () => fail("load");
    worker.onmessageerror = () => fail("load");
    worker.onmessage = (event: MessageEvent<"ready" | SuiteReply>) => {
      if (event.data === "ready") {
        clearTimeout(timer);
        timer = setTimeout(() => fail("timeout"), 2000);
        worker.postMessage(suite);
      } else {
        stop();
        resolve(event.data);
      }
    };
  });
}
