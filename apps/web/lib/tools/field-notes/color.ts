const colorNotes = {
  "color/all-color-formats": {
    heading: "Keep a reference color for handoff",
    text: "Use the six-digit hex or integer RGB value as the reference for a design token. The HSL, HSV and CMYK rows round to whole percentages, so converting one back can shift a channel slightly.",
  },
  "color/analogous-colors": {
    heading: "Build a three-stop color ramp",
    text: "The middle swatch is your starting color. The outer swatches turn its hue 30 degrees in either direction while keeping HSL saturation and lightness fixed. Start with a saturated color if all three swatches look gray.",
  },
  "color/cmyk-to-rgb": {
    heading: "Make low ink coverage explicit",
    text: "Enter 1%, 0%, 0%, 0% for a trace of cyan. With all four values between zero and one, bare numbers represent fractions, so 1, 0, 0, 0 gives full cyan.",
  },
  "color/color-blindness-simulator": {
    heading: "Check a pair of status colors",
    text: "Run the success and error colors separately and compare the same simulation row for each. These are approximations. If the colors converge, add distinct labels or shapes so people can still tell the states apart.",
  },
  "color/color-brightness": {
    heading: "Interpret the dark and light labels",
    text: "The weighted RGB score runs from 0 for black to 255 for white. A score of 128 starts the light category. For a text label, check the contrast against its actual background as well.",
  },
  "color/color-distance": {
    heading: "Spot near-duplicate design tokens",
    text: "Compare a proposed swatch with the nearest colors in your library. Smaller CIE76 Delta E values mean closer colors in Lab space. Only identical RGB values get the identical label, even when the difference is hard to see.",
  },
  "color/color-inverter": {
    heading: "Reverse a negative color",
    text: "Each RGB channel is subtracted from 255, so #123456 becomes #EDCBA9. Run the result through the inverter again to recover the starting value. Middle grays change very little.",
  },
  "color/color-luminance": {
    heading: "Read the scale behind contrast",
    text: "Try #808080. Its RGB channels are near halfway, yet its relative luminance is about 0.216 on the black-to-white scale. The calculation converts channels to linear light before weighting them.",
  },
  "color/color-mixer": {
    heading: "Choose how a midpoint looks",
    text: "The ratio gives the second color’s share. With black and white at 0.5, srgb gives #808080. Choose srgb-linear to mix light intensities instead, producing the lighter #BCBCBC.",
  },
  "color/color-name-to-hex": {
    heading: "Check a CSS keyword before replacing it",
    text: "Try green and lime. They map to #008000 and #00FF00 respectively, a substantial difference in a chart or badge. Names ignore capitalization and accept both gray and grey spellings.",
  },
  "color/color-picker": {
    heading: "Nudge one channel at a time",
    text: "Paste a design token such as #0D9488, focus the red slider and press the right arrow once. Only red increases, giving #0E9488. Copy the RGB row to compare the individual channel values.",
  },
  "color/color-shades": {
    heading: "Find a darker pressed state",
    text: "The first swatch keeps the original color. With five shades, the next swatch has 80% of the original HSL lightness. Try that step on a pressed button and recheck the text contrast.",
  },
  "color/color-tints": {
    heading: "Pick a pale surface tint",
    text: "The strip starts with your color and ends at white. Try the penultimate swatch for a lightly colored panel. Increase the count to make the final steps toward white smaller.",
  },
  "color/complementary-color": {
    heading: "Find the opposite hue",
    text: "The second swatch rotates the starting hue by 180 degrees and preserves HSL lightness and saturation. A gray stays gray because it has no saturation. Try a vivid blue to see the yellow opposite.",
  },
  "color/contrast-checker": {
    heading: "Resolve a borderline text color",
    text: "Try #777 on white, then #767676. The first falls just below the normal-text AA threshold of 4.5 and the second passes. The verdict uses the full ratio before rounding it for display.",
  },
  "color/gradient-generator": {
    heading: "Reuse the midpoint of a gradient",
    text: "Choose an odd number of stops to get a swatch exactly halfway between the endpoints. With five stops, the third color sits at 50%. Use it for a matching solid background.",
  },
  "color/hex-to-color-name": {
    heading: "Decide whether a keyword is an exact match",
    text: "The nearest name minimizes distance across the three RGB channels. If a distance appears, replacing the hex code changes the color. Keep the original code when matching a brand asset precisely.",
  },
  "color/hex-to-hsl": {
    heading: "Adjust a hue while keeping its tone",
    text: "Start with #336699 to get a hue of 210 degrees, 50% saturation and 40% lightness. Change just the hue to 180 degrees in an HSL editor to try a teal variation.",
  },
  "color/hex-to-hsv": {
    heading: "Match a picker with a value slider",
    text: "In HSV, value tracks the brightest RGB channel. Pure red gives 100% value even though its HSL lightness is 50%. Use the HSV figures when the picker labels its third slider V.",
  },
  "color/hex-to-rgb": {
    heading: "Expand shorthand before checking channels",
    text: "Each digit in #0AF expands to a pair, giving #00AAFF and RGB channels of 0, 170 and 255. Use the separate numbers when a graphics editor provides three input boxes.",
  },
  "color/hsl-to-hex": {
    heading: "Convert a hue expressed in turns",
    text: "Paste hsl(.5turn 100% 50%) to get #00FFFF. Hue wraps around the color wheel, so adding one full turn gives the same hex code. Negative angles work for rotations in the opposite direction.",
  },
  "color/hsl-to-rgb": {
    heading: "Diagnose an unexpected gray",
    text: "Try hsl(210 0% 50%). Red, green and blue all become 128 because saturation is zero. Raise saturation while keeping the hue fixed to bring the blue back.",
  },
  "color/palette-generator": {
    heading: "Center a tonal scale on a brand color",
    text: "Select monochromatic harmony and an odd count such as five. The middle swatch uses the chosen lightness, with two darker and two lighter steps. Choose triadic with three colors to vary hue instead.",
  },
  "color/random-color": {
    heading: "Save a repeatable set of test swatches",
    text: "Generate the number of colors you need and copy the CSS variables before changing the settings. A fresh run draws new RGB values, so changing format also changes the palette.",
  },
  "color/rgb-to-cmyk": {
    heading: "Estimate ink values for a mockup",
    text: "Pure black converts to 100% K with zero cyan, magenta and yellow. The calculation uses a simple channel conversion. For a print proof, use the printer’s profile for the intended paper and ink.",
  },
  "color/rgb-to-hex": {
    heading: "Convert percentage-based CSS channels",
    text: "Paste rgb(0 50% 100%) to get #0080FF. The middle channel rounds from 127.5 to 128. If the source is translucent, first determine its displayed color against the intended background.",
  },
  "color/rgb-to-hsl": {
    heading: "Separate hue from lightness",
    text: "Compare rgb(255, 0, 0) with rgb(128, 0, 0). Both have the same red hue and full saturation. The lower red channel cuts HSL lightness from 50% to about 25%.",
  },
  "color/split-complementary": {
    heading: "Pair a base with two accents",
    text: "Keep the first swatch as the base. The other two sit 30 degrees on either side of its opposite hue. Try one for a primary action and reserve the other for occasional emphasis.",
  },
  "color/triadic-colors": {
    heading: "Choose three distinct chart hues",
    text: "Starting with #FF0000 produces red, lime and blue at 120-degree intervals. Equal hue spacing can still produce very different perceived brightness. Add labels or distinct markers when plotting the three series.",
  },
};

export default colorNotes;
