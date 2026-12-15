// Regexes are synchronous. Use a disposable worker for each run so a
// slow first match can be interrupted, whether testing one input or a suite.
export function requestRegexWorker<T extends object>(
  start: () => Worker,
  payload: object,
  signal?: AbortSignal
): Promise<T> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const worker = start();
    function stop(): void {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker.terminate();
    }
    function abort(): void {
      stop();
      reject(new DOMException("Stopped", "AbortError"));
    }
    function fail(reason: "load" | "timeout"): void {
      stop();
      reject(new Error(reason));
    }
    let timer = setTimeout(() => fail("load"), 15000);
    signal?.addEventListener("abort", abort, { once: true });
    worker.onerror = () => fail("load");
    worker.onmessageerror = () => fail("load");
    worker.onmessage = ({ data }: MessageEvent<"ready" | T>) => {
      if (data === "ready") {
        // Network loading time does not count against execution time.
        clearTimeout(timer);
        timer = setTimeout(() => fail("timeout"), 2000);
        worker.postMessage(payload);
      } else {
        stop();
        resolve(data);
      }
    };
  });
}

type RegexReply = { result: Record<string, unknown> } | { error: string };

export async function runRegex(
  input: string,
  options?: Record<string, unknown>,
  signal?: AbortSignal
): Promise<Record<string, unknown>> {
  let reply: RegexReply;
  try {
    reply = await requestRegexWorker<RegexReply>(
      () => new Worker(new URL("./regex.worker.ts", import.meta.url)),
      { input, options },
      signal
    );
  } catch (error) {
    signal?.throwIfAborted();
    throw new Error(
      error instanceof Error && error.message === "timeout"
        ? "Matching exceeded 2 seconds. Simplify the pattern or shorten the input."
        : "The regex worker could not start. Reload the page to retry."
    );
  }
  if ("error" in reply) throw new Error(reply.error);
  return reply.result;
}
