const svgNotes = {
  "svg/svg-avatar-generator": {
    heading: "Keep a team avatar recognizable",
    text: "The automatic background uses the exact input text, even though initials appear in uppercase. Reuse the same capitalization to reproduce a color, or set a background explicitly for a consistent team palette.",
  },
  "svg/svg-background-generator": {
    heading: "Compare two color schemes on the same pattern",
    text: "Choose circles or triangles, then keep the seed and dimensions fixed while adjusting the colors. The shapes stay in the same places, making it easier to judge how a heading reads against each version.",
  },
  "svg/svg-blob-generator": {
    heading: "Recreate an organic shape later",
    text: "Save the seed, size and complexity together. Complexity controls how many points define the outline, so changing it also changes the shape. Keep those three values fixed to compare different fills or strokes.",
  },
  "svg/svg-color-changer": {
    heading: "Recolor a gradient without renaming it",
    text: "Enter the exact paint value used by a gradient stop. Matching ignores letter case, but red and #FF0000 are different spellings. The changer targets paint values and leaves IDs, references and visible labels alone.",
  },
  "svg/svg-divider-generator": {
    heading: "Fit a divider across a flexible section",
    text: "The exported divider can stretch horizontally and vertically to fill its frame. Match the fill to the neighboring section and use the flip setting to put the solid edge at the top or bottom.",
  },
  "svg/svg-formatter": {
    heading: "Make an icon easier to review",
    text: "Choose two spaces for compact indentation or tabs to follow your project style. Spacing inside text spans and preserved text blocks stays intact, so formatting a label does not insert new gaps between letters.",
  },
  "svg/svg-optimizer": {
    heading: "Keep labels and paint references intact",
    text: "Turn off metadata removal if a title or description should travel with the artwork. The optimizer keeps elements with IDs when removing hidden shapes and descriptions. Check gradients and text in the result before replacing the source.",
  },
  "svg/svg-path-editor": {
    heading: "Count the lines hidden in a compact path",
    text: "Paste just the path data, such as M0 0 20 0 20 10 Z. The two extra pairs after the initial move become line commands. The final Z closes the shape back to its starting point.",
  },
  "svg/svg-pattern-generator": {
    heading: "Avoid cutting off a repeating tile",
    text: "For a dot pattern with a tile size of 20, choose dimensions divisible by 20, such as 400 × 240. That gives 20 columns and 12 rows with complete dots along each edge.",
  },
  "svg/svg-sprite-generator": {
    heading: "Resolve duplicate IDs across icons",
    text: "Each symbol and its nested definitions share a single ID space. If two icons both define a gradient named fade, rename one to badge-fade and update the matching paint reference in that icon before combining them.",
  },
  "svg/svg-to-base64": {
    heading: "Choose the right part of the encoded result",
    text: "The full output is an image data URL. Use the entire value for an image source. If an API asks for raw Base64, copy only the characters after the first comma.",
  },
  "svg/svg-to-css": {
    heading: "Make an icon follow the text color",
    text: "Choose mask-image for an icon with a transparent background. The generated rule paints the visible shape with currentColor, so changing the element’s text color recolors the icon. Use background-image to retain multiple original fills.",
  },
  "svg/svg-to-data-uri": {
    heading: "Keep a hex fill inside an embedded image",
    text: "A color such as #3498DB appears with %23 in place of the hash. Keep that escape in the URI so the browser reads the color as part of the image. Paste the original SVG to avoid encoding it twice.",
  },
  "svg/svg-to-jpg": {
    heading: "Choose the final surface before rasterizing",
    text: "Set the background to the color behind the artwork, since JPEG flattens transparent regions. A scale of 2 turns a 200 × 100 viewport into a 400 × 200 image. Check fine outlines before reducing quality.",
  },
  "svg/svg-to-png": {
    heading: "Export a crisp double-size icon",
    text: "For an icon with a 24 × 24 viewBox and no explicit dimensions, choose scale 2 to get 48 × 48 pixels. The converter uses the root viewport, so a smaller rectangle inside the drawing does not shrink the export.",
  },
  "svg/svg-viewer": {
    heading: "Explain empty space around an icon",
    text: "Compare the root width and height with the viewBox. A square drawing inside a wide viewport can leave gaps at the sides. The element counts help locate extra paths or groups when inspecting the original source.",
  },
  "svg/svg-wave-generator": {
    heading: "Tune the rhythm of a wave edge",
    text: "Frequency controls the number of cycles across the width, while layers add overlapping bands. Start with one layer and two cycles to judge the outline. Lower the amplitude if peaks run outside a shallow frame.",
  },
};

export default svgNotes;
