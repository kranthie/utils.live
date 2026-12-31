const gitNotes = {
  "git/changelog-parser": {
    heading: "Separate release notes from draft changes",
    text: "Use a second-level heading for each version and third-level headings for groups such as Added or Fixed. Put the newest release first. The first numbered heading supplies latestVersion, and headings inside fenced examples are skipped.",
  },
  "git/conventional-commits": {
    heading: "Credit contributors and link the right issues",
    text: "Separate issue numbers with spaces or commas and put each co-author on a new line. Bare numbers gain a hash prefix, while project references such as OPS-42 keep their original form.",
  },
  "git/git-branch-namer": {
    heading: "Keep the ticket visible on a short branch",
    text: "Try Gitflow with a ticket such as APP-123 to compare the descriptive and ticket-only suggestions. The description is shortened to fifty characters. Put the distinguishing words early so they survive the cutoff.",
  },
  "git/git-command-builder": {
    heading: "Handle a filename containing spaces",
    text: "Wrap each path containing spaces in quotes in the Files field. For Diff, additional options appear before the path separator. Review the generated POSIX shell text and the selected branch before using it in a terminal.",
  },
  "git/git-commit-message": {
    heading: "Turn a multiline draft into a commit",
    text: "Put the summary on the first line and the motivation on the following lines. The formatter separates the body from the subject and keeps leading acronyms such as API capitalized.",
  },
  "git/git-diff-viewer": {
    heading: "Choose enough context for a patch",
    text: "Use a repository-relative filename so the patch headers identify the right file. Keep three lines of context for review or set Context to zero to isolate edits. A missing final newline gets its own marker.",
  },
  "git/git-ignore-checker": {
    heading: "Find the parent that blocks an exception",
    text: "A rule excluding logs/ also excludes its descendants. To keep one report, try logs/* followed by !logs/report.txt so the parent directory remains visible. End the test path with a slash to check a directory.",
  },
  "git/gitignore-builder": {
    heading: "Check a generated rule against a real path",
    text: "Select only the sections used by your project and add one custom pattern per line. Custom rules appear last, which matters for exceptions. Test a representative file path before replacing an existing ignore file.",
  },
};
export default gitNotes;
