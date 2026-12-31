/** Keep generated version labels and name-like YAML scalars as strings. */
export function yamlText(value: string): string {
  return /^[a-z][a-z0-9_./:@-]*$/i.test(value) &&
    !value.endsWith(":") &&
    !/^(?:true|false|yes|no|on|off|null)$/i.test(value)
    ? value
    : JSON.stringify(value);
}
