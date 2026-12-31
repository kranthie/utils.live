const textNotes = {
  "text/anagram-generator": {
    heading: "How many shuffles can a word have?",
    text: "Try “aab” to see how repeated letters affect the total. Swapping the two a’s makes no visible change, so only “aba” and “baa” count as new arrangements. The shuffler accepts up to ten letters.",
  },
  "text/case-converter": {
    heading: "Split an acronym from the next word",
    text: "Paste HTTPServerError to compare http_server_error, httpServerError and HTTP_SERVER_ERROR. The converter separates the capital run before Server, then changes capitalization for each output. Check acronym spelling against your project’s naming conventions.",
  },
  "text/column-aligner": {
    heading: "Line up a pasted report",
    text: "Use a delimiter that never appears inside the values. A pipe works well for rows containing commas. Each cell is trimmed before padding, so view the result in a monospaced font.",
  },
  "text/date-extractor": {
    heading: "Resolve ambiguous dates in logs",
    text: "Choose Flag when your source mixes date conventions. For 03/04/2026, the two candidates are March 4 and April 3. Dotted dates always use day first, and impossible calendar dates remain unresolved.",
  },
  "text/diff": {
    heading: "Separate edits from spacing changes",
    text: "Compare a paragraph before and after rewrapping. Turn on Ignore whitespace to collapse runs of spaces and line breaks, then turn it off to check whether the original indentation changed.",
  },
  "text/email-extractor": {
    heading: "Count repeated addresses in a list",
    text: "Turn off unique results to count every occurrence in a pasted thread. Lowercasing happens before duplicate removal, so turn that off too if you need to compare the exact spelling of each address.",
  },
  "text/empty-line-remover": {
    heading: "Keep a single paragraph break",
    text: "Set the maximum consecutive empty lines to 1 to keep paragraphs apart. Leave the whitespace option on when apparently blank lines contain tabs or spaces copied from an editor.",
  },
  "text/fake-address": {
    heading: "Test a mailing label layout",
    text: "Use the full address to check wrapping and the separate state code for a compact form. Cities, states and ZIP codes are chosen independently, so these samples can fail postal validation.",
  },
  "text/fake-company": {
    heading: "Check how a directory card wraps",
    text: "Generate a batch and try the longest company name and catchphrase in a narrow card. The industry and catchphrase are sampled independently, so review the pairing before using it in a demo.",
  },
  "text/fake-name": {
    heading: "Populate a sample user list",
    text: "Each record has separate first and last names, a full display name and an example.com address. Random draws can repeat, so assign your own unique identifiers before importing a batch into a test database.",
  },
  "text/find-replace": {
    heading: "Keep dollar signs literal",
    text: "In literal mode, a replacement such as $& stays exactly as typed. Switch to regex mode to reuse captured text. For example, two captured name parts can be reversed with $2, $1.",
  },
  "text/hashtag-extractor": {
    heading: "Count campaign tags across languages",
    text: "Try #Café, #東京 and #Launch2026 together. A tag starts with a letter and can continue with letters, marks, digits or underscores. Enable lowercase to combine spelling variants such as #Launch and #launch.",
  },
  "text/ip-extractor": {
    heading: "Read mixed network logs",
    text: "For a bracketed IPv6 endpoint, the result keeps the compressed address and leaves out the brackets and port. An IPv4 address embedded in an IPv6 address counts once. Turn off unique results to see repeated addresses in source order.",
  },
  "text/keyword-extractor": {
    heading: "Find unusually prominent terms",
    text: "Longer words receive more weight at the same frequency. For a list of product abbreviations, lower the minimum length to 2 so that short terms such as UI can enter the ranking.",
  },
  "text/language-detector": {
    heading: "Read a low confidence result",
    text: "Paste a complete paragraph in one language. A single familiar fragment or a tie can produce Unknown. The confidence score reflects matches against ten small language profiles, so treat it as a clue.",
  },
  "text/letter-frequency": {
    heading: "Check a letter puzzle",
    text: "Enable zero counts to see which letters from A through Z never appear. The vowel total includes a, e, i, o and u. Accented letters fall outside this alphabet.",
  },
  "text/line-deduplicator": {
    heading: "Keep the first spelling of a label",
    text: "Disable case sensitivity and preserve the original order to keep the first occurrence of each label. Trimming is enabled by default, so disable it if indentation distinguishes two entries.",
  },
  "text/line-numberer": {
    heading: "Match a source excerpt to its file",
    text: "Set the starting number to the first line of your excerpt. Leave Skip empty off when you need file coordinates, since skipping a blank line also skips the counter increment.",
  },
  "text/line-shuffler": {
    heading: "Give each entry an equal chance",
    text: "Put one entry on each line and remove duplicates first if each participant should appear once. Enable Ignore empty to remove blank or whitespace-only lines before the shuffle.",
  },
  "text/line-sorter": {
    heading: "Sort numbered filenames",
    text: "Choose Natural for a list such as image10, image2 and image1. Numeric mode reads a number at the start of each line, so it suits rows that begin with quantities.",
  },
  "text/lorem-ipsum": {
    heading: "Fit a card or a full article",
    text: "Choose Words to fit a short caption to an exact word count. For article layouts, use Paragraphs instead. Each generated paragraph contains a varying number of sentences, which helps expose uneven column heights.",
  },
  "text/mention-extractor": {
    heading: "Prepare a list of handles",
    text: "Paste a thread containing both email addresses and mentions. A name such as @mía stays intact, and the domain in a typical email address is skipped. The usernames list omits the leading @.",
  },
  "text/metaphone-generator": {
    heading: "Group names by sound",
    text: "Enter “Knight Nite” to compare their codes. The initial K in Knight is silent under these rules, and both names produce NT. Compare the original spellings before merging similar records.",
  },
  "text/ngram-generator": {
    heading: "Spot repeated phrases",
    text: "With word size 2, “red blue red blue” produces three overlapping pairs, including “red blue” twice. Character mode counts combined emoji as one character and collapses whitespace runs to a single space.",
  },
  "text/number-extractor": {
    heading: "Mix percentages and raw values",
    text: "With percentage conversion and decimals enabled, 25% and 25 contribute 0.25 and 25 respectively. Totals and averages round to three decimal places. Keep long identifiers and leading zeros in a text field.",
  },
  "text/palindrome-checker": {
    heading: "Check the normalized spelling",
    text: "Try “É 👩🏽‍🚀 é” with the default settings. The letters compare equally after case normalization, and the astronaut stays together when reversed. Inspect the normalized text to see which punctuation or spaces disappeared.",
  },
  "text/phone-extractor": {
    heading: "Find repeat callers across formats",
    text: "A number written with parentheses can match the same digits separated by dots. Unique results keep the first spelling. Disable that option to count repeated appearances or enable normalization to copy digits alone.",
  },
  "text/plagiarism-highlighter": {
    heading: "Review shared passages in context",
    text: "Raise the minimum match length to leave out short phrases. The score averages the share of each text covered by matches. Check the marked spans for boilerplate or quoted material before drawing conclusions about authorship.",
  },
  "text/prefix-suffix-adder": {
    heading: "Turn a list into Markdown bullets",
    text: "Use a dash followed by a space as the prefix. Select Trim first and Skip empty together so that lines containing only indentation stay blank between groups.",
  },
  "text/readability-score": {
    heading: "Compare two drafts of English prose",
    text: "Compare the sentence and syllable counts alongside the grade estimates. Periods in abbreviations can inflate sentence counts, and the syllable estimate uses English vowel patterns. A longer passage gives a steadier comparison.",
  },
  "text/reading-time": {
    heading: "Budget time for a tutorial",
    text: "At the default speed, 400 words take two minutes. Enter the image count separately to add 12 seconds per image. Three illustrations bring that example to two minutes and 36 seconds.",
  },
  "text/reverser": {
    heading: "Keep emoji and accents together",
    text: "Try “A🇮🇳B” in the character result. The flag moves as a unit, giving “B🇮🇳A”. To reverse a list while keeping the letters inside each item in place, copy the lines result.",
  },
  "text/rot13-encoder": {
    heading: "Check a spoiler before sharing",
    text: "Run “Hello 42!” once to get “Uryyb 42!” and again to recover the original. Only English letters rotate. Anyone can reverse the result the same way, so keep private information out of it.",
  },
  "text/semantic-diff": {
    heading: "Look for changes in word order",
    text: "“Cats chase dogs” and “Dogs chase cats” share every significant word. Both receive the same vocabulary score as identical text. Check the original sentences for changes in who did what.",
  },
  "text/similarity-score": {
    heading: "Explain why the scores disagree",
    text: "Try comparing “blue red” with “red blue”. Jaccard and Dice compare sets of words, cosine accounts for repetition, and edit distance responds to order. A high combined score can still hide a rewrite.",
  },
  "text/slugify": {
    heading: "Check for collisions before publishing",
    text: "Try “Summer Sale” and “summer sale” with the default lowercase setting. Both become summer-sale. When two page titles produce the same path, add a distinguishing word before saving either route.",
  },
  "text/soundex-generator": {
    heading: "Find spelling variants in a directory",
    text: "Paste “Robert Rupert” on one line. Both return R163, so either spelling could be worth checking in a search. Use another field to tell distinct people apart.",
  },
  "text/statistics": {
    heading: "Interpret vocabulary richness",
    text: "In “blue blue green”, two distinct words among three occurrences give a richness of 0.667. Only green occurs once. Use similarly sized passages when comparing the proportion of one-time words.",
  },
  "text/trimmer": {
    heading: "Remove a repeated border",
    text: "To clean a list of labels such as “***Draft***”, enter an asterisk as the custom character and enable per-line trimming. Choose Start to remove only the opening border and keep the trailing stars.",
  },
  "text/truncator": {
    heading: "Fit a notification into a byte limit",
    text: "Use graphemes for a visible character limit or UTF-8 for a storage limit. The suffix shares that budget. A single ellipsis uses one grapheme and three UTF-8 bytes.",
  },
  "text/url-extractor": {
    heading: "Keep parentheses that belong to a path",
    text: "When a link ends in a title such as Test_(case), the matching parenthesis stays in the path. An extra closing parenthesis around the whole link is removed along with trailing sentence punctuation.",
  },
  "text/whitespace-cleaner": {
    heading: "Convert tabs without losing indentation",
    text: "Choose a tab width, then disable Normalize spaces and Trim lines to keep the inserted spaces. Turn off document trimming too if the very first line begins with indentation.",
  },
  "text/word-frequency": {
    heading: "Read percentages after filtering",
    text: "In “the cat and the dog”, cat contributes 20% of all five words. Hiding common words removes “the” and “and” from the displayed list while keeping the original denominator.",
  },
  "text/wrapper": {
    heading: "Wrap prose without breaking an identifier",
    text: "With paragraph preservation enabled, single line breaks turn into spaces and blank lines separate paragraphs. Leave Break words off to keep an identifier intact even when it exceeds the chosen width.",
  },
};

export default textNotes;
