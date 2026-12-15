/** The title already names the tool. Keep the task and any format-specific
 * details from the standard English description. Leave custom copy intact. */
export function toolIntro(description: string): string {
  return description.replace(
    /^Free online [^—]+ — ([a-z])(.+?) instantly in your browser\. No data is stored\./,
    (_, first: string, task: string) => first.toUpperCase() + task + "."
  );
}
