import type { BlogPost } from "../types";

export const sha256HashGeneratorGuide: BlogPost = {
  slug: "sha256-hash-generator-guide",
  title: "SHA-256 Specification, Examples and File Checksums",
  description:
    "Find the SHA-256 specification, reproduce three UTF-8 examples and verify a file checksum on Windows, macOS or Linux.",
  publishedAt: "2026-03-30",
  updatedAt: "2026-12-30",
  readingTimeMinutes: 7,
  category: "Crypto",
  ctaTools: [{ name: "SHA-256 Generator", href: "/tools/crypto/sha256-hash" }],
  content: `## What Is SHA-256?

SHA-256 takes bytes as input and produces a 256-bit digest. That is 32 bytes, usually written as 64 hexadecimal digits. The [SHA-256 specification in NIST FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final) defines the algorithm in section 6.2. Text encoding is a separate choice. These examples all use UTF-8.

### Try the same bytes in two places

Enter \`hello\` in the [SHA-256 generator](/en/tools/crypto/sha256-hash#example-hash-text) and compare it with the first command below. The input contains five bytes, \`68 65 6c 6c 6f\` in hexadecimal, with no quotes or newline.

\`\`\`bash
printf %s hello | sha256sum
\`\`\`

\`\`\`
2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
\`\`\`

[Add one exclamation point](/en/tools/crypto/sha256-hash#example-add-punctuation) to get \`hello!\`. The final byte is now \`21\`.

\`\`\`bash
printf %s 'hello!' | sha256sum
\`\`\`

\`\`\`
ce06092fb948d9ffac7d1a376e404b26b7575bcc11ee05a4615fef4fec3a308b
\`\`\`

A less obvious change happens when a command adds a line break. [Load the final newline example](/en/tools/crypto/sha256-hash#example-final-newline) to hash \`hello\` followed by one line feed. Both six-byte inputs start with the same five letters, but this one ends in \`0a\`.

\`\`\`bash
printf 'hello\\n' | sha256sum
\`\`\`

\`\`\`
5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03
\`\`\`

These commands use Linux. On macOS, replace \`sha256sum\` with \`shasum -a 256\`. Compare only the 64 hex digits. The dash in the terminal output means the command read standard input.

## How to verify a downloaded file

1. Get the expected SHA-256 digest from a trusted source, such as the publisher’s signed release manifest. Match the exact file name, version and platform.
2. Run the command for your system in the download directory. Replace \`release.zip\` with your file name. Keep the file in its original form.
3. Compare all 64 digits, ignoring the case of letters A through F. If they differ, pause the installation and verify the source, version and download.

### Linux

\`\`\`bash
sha256sum "release.zip"
\`\`\`

### macOS

\`\`\`bash
shasum -a 256 "release.zip"
\`\`\`

### Windows PowerShell

\`\`\`powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ".\\release.zip"
\`\`\`

A match checks the file against the reference you chose. Anyone able to replace both the file and its checksum could make them agree. For publisher identity, verify a signature with a trusted key.

### Why do two copies of the same text give different results?

Check for a trailing newline, Windows line endings (\`0d 0a\`), a UTF-8 byte-order mark (\`ef bb bf\`) or a different encoding. An editor may hide these differences. [Inspect the original file bytes](/en/tools/encoding/charset-detector) before copying text into a browser. Use the original file commands above when verifying a download.

---

## The Four Properties of a Cryptographic Hash Function

For a hash function to be useful in security contexts, it must satisfy four key properties:

### 1. Deterministic
The same input always produces the same output. This is essential for verification — if you hash a file, you must be able to reproduce the exact same hash from the same file.

### 2. Pre-image Resistant (One-Way)
Given a hash value \`h\`, it must be computationally infeasible to find any input \`m\` such that \`hash(m) = h\`. This is often described as the "one-way" property — you can easily compute a hash from data, but you cannot work backwards from the hash to the data.

### 3. Second Pre-image Resistant
Given an input \`m1\`, it must be computationally infeasible to find a different input \`m2\` such that \`hash(m1) = hash(m2)\`. This prevents attackers from substituting an alternative message that hashes to the same value as a legitimate one.

### 4. Collision Resistant
It must be computationally infeasible to find any two different inputs \`m1\` and \`m2\` that produce the same hash. Note the distinction from second pre-image resistance: here, the attacker gets to choose both inputs freely.

SHA-256 satisfies all four of these properties with currently no known practical attacks on any of them.

---

## How SHA-256 Works (High Level)

SHA-256 is a member of the Merkle-Damgard construction family. Here is a simplified overview of the algorithm:

### Step 1: Padding

Append a single one bit and enough zero bits to reach 448 bits modulo 512. The final 64 bits store the original message length in bits. The total is now a multiple of 512.

### Step 2: Parsing into 512-bit Blocks

The padded message is divided into 512-bit (64-byte) blocks. SHA-256 processes one block at a time.

### Step 3: Initial Hash Values

SHA-256 begins with eight 32-bit words \`H0\` through \`H7\`, derived from the fractional parts of the square roots of the first eight prime numbers. These are the initial hash values.

### Step 4: The Compression Function

For each 512-bit block, SHA-256 runs 64 rounds of a compression function. Each round uses:
- A **message schedule** of 64 32-bit words (expanded from the 16 words of the input block using specific bit-rotation and XOR operations)
- **Round constants** derived from the fractional parts of the cube roots of the first 64 primes
- Eight working variables updated through bitwise operations (AND, OR, XOR, NOT) and modular addition

### Step 5: Final Output

Each block updates the running hash state. After the last block, the eight 32-bit values in that state form the 256-bit result.

---

## SHA-256 in Practice

### Git Commit Identifiers

A Git object ID covers a [Git object header and its contents](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects). A file checksum covers the raw file. Even in a repository configured for SHA-256, a blob ID and a file checksum cover different bytes.

### File Integrity Verification

An archive and its extracted files also have different checksums. Run the verification command on the specific artifact named in the publisher’s manifest.

### Digital Certificates (TLS/HTTPS)

Some certificate signature schemes use SHA-256. A browser also checks the certificate chain and the server name. A file checksum alone cannot replace those checks.

### Bitcoin and Blockchain

Bitcoin uses double SHA-256 (SHA-256 applied twice) for:
- Computing transaction IDs
- Mining (proof-of-work requires finding inputs that produce hashes with a certain number of leading zeros)
- Building Merkle trees that summarize all transactions in a block

### HMAC-SHA-256

SHA-256 is used as the underlying hash function in HMAC (Hash-based Message Authentication Code), a standard algorithm for verifying both the integrity and authenticity of messages. HMAC-SHA-256 is widely used in API authentication (AWS Signature Version 4, JWT HS256, webhook signatures, etc.).

### Password Hashing: What SHA-256 Is NOT Good For

Use a password storage library with a dedicated password hashing function. The [OWASP password storage guide](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) covers Argon2id and configuration choices.

---

## SHA-256 vs SHA-1 vs MD5

Match the algorithm specified by the publisher. The length of a hex string helps catch mistakes, but a length alone cannot identify an algorithm.

| Digest | Bytes | Hex digits |
|---|---:|---:|
| MD5 | 16 | 32 |
| SHA-1 | 20 | 40 |
| SHA-256 | 32 | 64 |
| SHA3-256 | 32 | 64 |

SHA-256 and SHA3-256 have the same output size and use different algorithms.

---

## Computing SHA-256 in Code

### JavaScript (Browser / Node.js)

\`\`\`javascript
// Use a secure browser console or a modern Node.js ES module
async function sha256(message) {
  const encoder = new TextEncoder()
  const data = encoder.encode(message)
  const hashBuffer = await crypto.subtle.digest("SHA-256", data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("")
}

const hash = await sha256("hello")
console.log(hash)
// => 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
\`\`\`

### Python

\`\`\`python
import hashlib

message = "hello"
hash_value = hashlib.sha256(message.encode()).hexdigest()
print(hash_value)
# => 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
\`\`\`

### Go

\`\`\`go
package main

import (
    "crypto/sha256"
    "fmt"
)

func main() {
    sum := sha256.Sum256([]byte("hello"))
    fmt.Printf("%x\\n", sum)
}
\`\`\`

### Command Line

For scripts, use \`printf %s\` to make the exact input explicit. The examples at the beginning of this guide use the same UTF-8 bytes as the code above.

---

## Understanding Hash Output Format

SHA-256 outputs a sequence of 32 bytes. These are most commonly displayed as:

- **Hexadecimal (hex):** 64 lowercase hex characters — the most common format in software
- **Base64:** 44 characters (43 + 1 padding) — more compact, used in some protocols
- **Raw bytes:** 32 bytes — used internally in cryptographic operations

Always be explicit about the format when communicating hash values. "SHA-256" alone does not specify whether the value is hex or Base64 encoded.

---

## Generate SHA-256 Hashes Instantly

[Open the SHA-256 text generator](/en/tools/crypto/sha256-hash) to compare the examples. Each one runs locally. For files, use the checksum commands above.
`,
};
