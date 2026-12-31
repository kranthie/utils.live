import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  operation: z
    .enum([
      "get",
      "set",
      "del",
      "hget",
      "hset",
      "hdel",
      "hgetall",
      "lpush",
      "rpush",
      "lpop",
      "rpop",
      "lrange",
      "sadd",
      "srem",
      "smembers",
      "zadd",
      "zrem",
      "zrange",
      "expire",
      "ttl",
      "keys",
      "exists",
      "incr",
      "decr",
      "mget",
      "mset",
      "publish",
      "subscribe",
    ])
    .default("get")
    .describe("Redis operation"),
  key: z.string().default("mykey").describe("Key name"),
  value: z.string().default("").describe("Value (for SET/HSET etc.)"),
  field: z.string().default("").describe("Hash field name (for HGET/HSET)"),
  start: z
    .number()
    .int()
    .default(0)
    .describe("Start index (for LRANGE/ZRANGE)"),
  stop: z.number().int().default(-1).describe("Stop index (for LRANGE/ZRANGE)"),
  score: z.number().default(0).describe("Score (for ZADD)"),
  ttl: z.number().int().optional().describe("TTL in seconds (for SET with EX)"),
  pattern: z.string().default("*").describe("Pattern (for KEYS)"),
  format: z
    .enum(["redis-cli", "node-redis", "ioredis", "python"])
    .default("redis-cli")
    .describe("Output format"),
});
const outputSchema = z.object({ output: z.string().describe("Redis command") });

// redis-cli interprets double-quoted arguments directly. Its byte escapes differ
// from JSON for control characters.
function redisArg(value: string, quote = false): string {
  if (!quote && value && !/[\s"'\\\p{Cc}]/u.test(value)) return value;
  return JSON.stringify(value).replace(
    /\\(\\|u00[0-9a-f]{2})/gi,
    (_, code: string) => (code === "\\" ? "\\\\" : "\\x" + code.slice(3))
  );
}

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const {
    operation: op,
    key,
    value,
    field,
    start,
    stop,
    score,
    ttl,
    pattern,
    format,
  } = input;
  if (op === "set" && ttl !== undefined && ttl <= 0)
    throw new Error(
      "SET requires a positive TTL in seconds, or leave it blank."
    );
  const cli = format === "redis-cli";
  const node = format === "node-redis";
  const python = format === "python";
  const encode = (s: string): string => (cli ? redisArg(s) : JSON.stringify(s));
  const k = encode(key);
  const f = encode(field);
  const v = cli ? redisArg(value, true) : JSON.stringify(value);
  const nodeNames: Record<string, string> = {
    hget: "hGet",
    hset: "hSet",
    hdel: "hDel",
    hgetall: "hGetAll",
    lpush: "lPush",
    rpush: "rPush",
    lpop: "lPop",
    rpop: "rPop",
    lrange: "lRange",
    sadd: "sAdd",
    srem: "sRem",
    smembers: "sMembers",
    zadd: "zAdd",
    zrem: "zRem",
    zrange: "zRangeWithScores",
    mget: "mGet",
    mset: "mSet",
  };
  const pyNames: Record<string, string> = {
    del: "delete",
    subscribe: "pubsub().subscribe",
  };
  const name = node ? (nodeNames[op] ?? op) : python ? (pyNames[op] ?? op) : op;
  let args: (string | number)[] = [k];
  switch (op) {
    case "keys":
      args = [encode(pattern)];
      break;
    case "set":
      args.push(v);
      if (ttl !== undefined) {
        if (cli) args.push("EX", ttl);
        else if (node) args.push("{ EX: " + ttl + " }");
        else if (python) args.push("ex=" + ttl);
        else args.push('"EX"', ttl);
      }
      break;
    case "hget":
    case "hdel":
      args.push(f);
      break;
    case "hset":
      args.push(f, v);
      break;
    case "sadd":
    case "srem":
    case "lpush":
    case "rpush":
    case "zrem":
    case "publish":
      args.push(v);
      break;
    case "lrange":
      args.push(start, stop);
      break;
    case "zrange":
      args.push(start, stop);
      if (!node)
        args.push(
          cli ? "WITHSCORES" : python ? "withscores=True" : '"WITHSCORES"'
        );
      break;
    case "zadd":
      if (node) args.push("{ score: " + score + ", value: " + v + " }");
      else if (python) args.push("{" + v + ": " + score + "}");
      else args.push(score, v);
      break;
    case "expire":
      args.push(ttl ?? 3600);
      break;
    case "mget":
      if (node || python) args = ["[" + k + "]"];
      break;
    case "mset":
      if (node) args = ["[[" + k + ", " + v + "]]"];
      else if (python) args = ["{" + k + ": " + v + "}"];
      else args.push(v);
      break;
    case "subscribe":
      if (node) args.push("(message) => console.log(message)");
      break;
  }
  if (cli) return { output: [op.toUpperCase(), ...args].join(" ") };
  const client = node ? "await client" : python ? "r" : "await redis";
  return {
    output:
      client + "." + name + "(" + args.join(", ") + ")" + (python ? "" : ";"),
  };
}

// FIXME(category-mismatch): Tool belongs in 'database' category, not 'sql'. Tracked in DC-006.
export const redisCommandBuilder = defineTool({
  meta: {
    id: "sql/redis-command-builder",
    name: "Redis Command Builder",
    description:
      "Free online Redis command builder — generate GET, SET, HSET, LPUSH, SADD, ZADD, and other Redis commands in CLI, Node.js, or Python format instantly in your browser. No data is stored.",
    category: "sql",
    subgroup: "Database Tools",
    tier: ToolTier.CLIENT,
    keywords: ["redis", "command", "builder", "cache", "database", "nosql"],
    examples: [
      {
        title: "Cache Session Data",
        description: "Build a Redis SET command with TTL for session caching",
        input: {
          operation: "set",
          key: "session:user123",
          value: '{"userId": 123, "role": "admin"}',
          ttl: 3600,
        },
        output:
          'SET session:user123 "{\\"userId\\": 123, \\"role\\": \\"admin\\"}" EX 3600',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
