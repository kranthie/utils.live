/** Avro longs and Protobuf varints use up to ten little-endian groups of seven bits. */
export function decodeVarint(
  buffer: Uint8Array,
  offset: number
): { value: bigint; bytesRead: number } {
  let value = 0n;
  for (let i = 0; i < 10; i++) {
    const byte = buffer[offset + i];
    if (byte === undefined)
      throw new Error("Incomplete varint at byte " + offset);
    if (i === 9 && byte > 1) break;
    value |= BigInt(byte & 0x7f) << BigInt(i * 7);
    if ((byte & 0x80) === 0) return { value, bytesRead: i + 1 };
  }
  throw new Error("Varint exceeds 64 bits at byte " + offset);
}
