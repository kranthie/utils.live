const tomlNotes = {
  "toml/formatter": {
    heading: "Review expanded dependency tables",
    text: 'An inline dependency such as serde = { version = "1" } can expand into a separate table under dependencies. The formatter rebuilds the configuration from parsed values, so keep the original if it contains explanatory comments.',
  },
  "toml/to-json": {
    heading: "Check the types of large identifiers",
    text: "A 64-bit ID such as 9223372036854775807 becomes a decimal string so every digit survives. Ordinary integers stay numeric. The TOML values inf, -inf and nan also become strings because JSON has no corresponding numbers.",
  },
  "toml/to-yaml": {
    heading: "Preserve local dates and times",
    text: "A date without a time stays a date string, and a local time stays a time string. A timestamp with an explicit offset is expressed in UTC. Check the date after conversion if the offset crosses midnight.",
  },
  "toml/validator": {
    heading: "Find a repeated configuration key",
    text: "When validation points to a redefined key, search earlier in the same table for the original assignment. Also check dotted names, since server.port can define the same setting as port under [server].",
  },
};

export default tomlNotes;
