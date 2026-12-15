import { executeTool, regexTester } from "@utils-live/tools/regex-worker";

// One request per worker. A slow synchronous RegExp can only be interrupted
// by the caller terminating this worker, even during the first match.
self.onmessage = async ({
  data,
}: MessageEvent<{ input: string; options?: Record<string, unknown> }>) => {
  try {
    const result = await executeTool<Record<string, unknown>>(
      regexTester,
      { input: data.input },
      data.options
    );
    self.postMessage(
      result.success ? { result: result.data } : { error: result.error.message }
    );
  } catch {
    self.postMessage({ error: "Unable to run this pattern." });
  }
};

self.postMessage("ready");
