import { chapters } from "./field-notes";

export interface ToolNote {
  heading: string;
  text: string;
}

interface Notes {
  updated: string;
  sections: ToolNote[];
}

// Editorial copy for the English guides. Only the selected tool's notes
// cross the server/client boundary, alongside its examples and schema.
const english: Record<string, Notes> = {
  "math/prime-checker": {
    updated: "2026-12-30",
    sections: [
      {
        heading: "Why is 97 prime?",
        text: "If two whole numbers multiply to 97, the smaller one must be below 10, since 10 × 10 is already 100. Try the primes below 10. None of 2, 3, 5 or 7 divides 97 evenly, so its only positive divisors are 1 and 97.",
      },
      {
        heading: "Why are 91 and 49 composite?",
        text: "Select 91 and try groups of 7. All 91 dots fit into 13 groups with none left over. Select 49 and the two factors are equal, 7 × 7. This is why the check includes the square root when it is a whole number.",
      },
      {
        heading: "What about 1, zero and negative numbers?",
        text: "A prime has exactly two positive divisors. The number 1 has only one. Zero and negative integers also fall outside the prime and composite categories. Enter one integer from -9007199254740991 to 9007199254740991 in decimal digits, without commas or exponents.",
      },
    ],
  },
  "encoding/charset-detector": {
    updated: "2026-12-30",
    sections: [
      {
        heading: "Why does café appear as cafÃ©?",
        text: "In UTF-8, the letter é uses the bytes C3 A9. A reader using Windows-1252 displays those same bytes as Ã©. In Original file, try the UTF-8 sample and compare the two previews. Choose the version with the intended spelling before you download.",
      },
      {
        heading: "Can a file have several possible encodings?",
        text: "Yes. For example, plain ASCII looks identical in UTF-8 and Windows-1252. In the Windows-1252 sample, é takes just one byte, E9, which cannot end a valid UTF-8 sequence on its own. Other encodings may also fit. Check the source application if you are unsure.",
      },
      {
        heading: "When do the original bytes matter?",
        text: "Pasting gives the browser text that another program has already decoded. Open the original file to check its bytes and any byte-order mark (BOM). The UTF-16LE sample starts with FF FE. A UTF-8 download creates a separate copy, leaving the original file untouched.",
      },
    ],
  },
  "crypto/sha256-hash": {
    updated: "2026-12-30",
    sections: [
      {
        heading: "Why does my terminal show a different checksum?",
        text: "The text hello is five bytes in UTF-8. A trailing line feed adds a sixth byte, 0A. Compare the examples with and without the line break. When testing in a shell, printf %s hello writes the five bytes without adding a newline.",
      },
      {
        heading: "Should I paste the contents of a file?",
        text: "Use the text box to hash UTF-8 text. Opening a file in an editor can change the encoding or line endings. For a downloaded file, calculate the checksum directly from the original bytes and compare it with the publisher’s trusted digest. The guide below includes commands for Linux, macOS and Windows.",
      },
    ],
  },
};

export function toolNotes(locale: string, id: string): Notes | undefined {
  if (locale !== "en") return;
  const guide = Object.hasOwn(english, id) ? english[id] : undefined;
  const category = id.split("/")[0]!;
  const chapter = Object.hasOwn(chapters, category)
    ? chapters[category]
    : undefined;
  const entry = chapter?.entries[id];
  if (!chapter || !entry) return guide;
  return {
    updated:
      guide && guide.updated > chapter.updated
        ? guide.updated
        : chapter.updated,
    sections: [entry, ...(guide?.sections ?? [])],
  };
}
