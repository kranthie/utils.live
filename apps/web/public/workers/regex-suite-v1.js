// Evaluate only in a dedicated worker. The page terminates it if a run takes too long.
function preview(text) {
  return text.length > 160 ? text.slice(0, 160) + "…" : text;
}

self.onmessage = ({ data: suite }) => {
  let regex;
  try {
    regex = new RegExp(suite.pattern, suite.flags);
  } catch (error) {
    self.postMessage({ invalidPattern: error.message });
    return;
  }
  const results = suite.cases.map((item) => {
    // A case is an independent input; g and y start from index zero each time.
    regex.lastIndex = 0;
    const match = regex.exec(item.input);
    if (!match) return { passed: !item.match, actual: null };
    const capturesMatch =
      !item.captures ||
      (item.captures.length === match.length - 1 &&
        item.captures.every(
          (expected, i) => expected === (match[i + 1] ?? null)
        ));
    return {
      passed: item.match && capturesMatch,
      actual: {
        text: preview(match[0]),
        index: match.index,
        captures: match
          .slice(1, 21)
          .map((value) => (value === undefined ? null : preview(value))),
        captureCount: match.length - 1,
      },
    };
  });
  self.postMessage({ results });
};
self.postMessage("ready");
