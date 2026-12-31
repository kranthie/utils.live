const imageNotes = {
  "image/aspect-ratio-calculator": {
    heading: "Plan the missing side of a resize",
    text: "For a 1920 × 1080 image, enter 640 as the target width to get a height of 360. If you enter both targets, each produces its own proportional size. Use the pair that fits your layout.",
  },
  "image/base64-to-image": {
    heading: "Recover a picture from a copied payload",
    text: "Paste the Base64 characters without surrounding JSON quotes. Auto detects the format from the image bytes, even across line breaks. Choosing a MIME type manually only changes the label on a bare payload.",
  },
  "image/blur-filter": {
    heading: "Check the outer edge of the blur",
    text: "Try a radius of 5 on a small image and inspect a corner at full size. The blur blends with transparent pixels outside the frame, so the edge can appear softer against a contrasting background.",
  },
  "image/brightness-adjuster": {
    heading: "Brighten shadows without losing highlights",
    text: "Start at +10 and inspect the brightest parts of the photo. A setting of +50 multiplies channel values by 1.5, so values above 170 hit the upper limit and lose detail.",
  },
  "image/circle-crop": {
    heading: "Frame an off-center portrait",
    text: "The circle uses the shorter side as its diameter and stays centered. A 1200 × 800 photo therefore produces an 800 × 800 PNG. Crop around the subject first if it sits near either edge.",
  },
  "image/color-picker-from-image": {
    heading: "Sample the interior of a small icon",
    text: "Use a single pixel for an exact reading or a small square to average noise. Transparent pixels carry less weight in the RGB average. Check the reported sample size near an edge, where the square is clipped.",
  },
  "image/contrast-adjuster": {
    heading: "Separate midtones in a flat photo",
    text: "Raise contrast a little and check both dark and bright details. The adjustment moves channel values away from or toward middle gray. At −100 all visible colors collapse to gray while transparency remains.",
  },
  "image/dominant-colors": {
    heading: "Read coverage on a transparent logo",
    text: "Coverage counts pixels with alpha of at least 128 out of 255. Nearby channel values share a bucket, so the listed hex may differ from an exact source pixel. Request more colors if the displayed percentages total less than 100%.",
  },
  "image/duotone": {
    heading: "Map shadows and highlights to brand colors",
    text: "Try #003 for shadows and #F60 for highlights. The filter maps darker and brighter parts of the image between those endpoints. Swap them for a reversed effect while keeping the original transparency.",
  },
  "image/exif-reader": {
    heading: "Check a JPEG before sharing it",
    text: "Look for the orientation, camera and date fields, then check the GPS indicator. The report flags GPS metadata without printing coordinates. A missing field only tells you what this JPEG reader could find.",
  },
  "image/exif-remover": {
    heading: "Compare orientation after removing metadata",
    text: "Keep the original until you have opened the cleaned file. The tool removes metadata without re-encoding the compressed image. A JPEG that relied on its orientation tag may appear sideways, and colors can shift without the embedded profile.",
  },
  "image/grayscale": {
    heading: "Check a chart without its hues",
    text: "Run a chart through grayscale and look for lines that merge. Green contributes more to the resulting gray than red or blue. If series become hard to distinguish, add different markers or line styles.",
  },
  "image/image-border-adder": {
    heading: "Budget for the extra border pixels",
    text: "The border sits outside the image on all four sides. A 10-pixel border takes a 600 × 400 picture to 620 × 420. Allow twice the border width in each dimension when planning a fixed-size card.",
  },
  "image/image-compressor": {
    heading: "Work toward a file-size limit",
    text: "Set the maximum width to the largest size you need, then try JPEG or WebP at quality 0.7. Compare the resulting bytes before lowering quality further. Small, flat-color originals can grow when re-encoded.",
  },
  "image/image-cropper": {
    heading: "Check the final column of a crop",
    text: "Coordinates start at zero in the upper-left corner. On a 96-pixel-wide image, starting at X = 80 leaves 16 columns. A wider selection stops at the image edge without adding extra pixels.",
  },
  "image/image-diff": {
    heading: "Find a one-channel change",
    text: "Set the threshold to zero to catch any change in red, green, blue or alpha. A threshold of 25 highlights differences greater than 25. Images align at the top left, so check dimensions before comparing screenshots.",
  },
  "image/image-flipper": {
    heading: "Choose the correct reflection",
    text: "Horizontal swaps left and right, including any lettering. Vertical swaps top and bottom. Flipping both ways is equivalent to a half turn and keeps the original width and height.",
  },
  "image/image-histogram": {
    heading: "Investigate a spike at either end",
    text: "Each chart bin spans 16 channel values, so a spike in the last bin covers 240 through 255. Check the maximum in the report to see whether any pixel actually reaches 255.",
  },
  "image/image-info": {
    heading: "Compare file size with embedding cost",
    text: "The file size counts decoded bytes. Base64 length counts text characters, and the data URL adds a format prefix. Use the byte count for an upload limit and the full URL length for a text field.",
  },
  "image/image-resizer": {
    heading: "Fit a landscape photo into a square",
    text: "Keep the aspect ratio on and set both sides to 48. With the 96 × 64 sample, contain keeps the full image at 48 × 32. Cover crops the center to fill all 48 × 48 pixels.",
  },
  "image/image-rotator": {
    heading: "Keep a quarter turn pixel-aligned",
    text: "Choose 90 degrees for a clockwise turn or −90 for a counterclockwise turn. Both swap width and height. Other angles can enlarge the PNG and leave transparent corners around the tilted picture.",
  },
  "image/image-splitter": {
    heading: "Reassemble an uneven tile grid",
    text: "Tiles run left to right, one row at a time. Splitting a 101-pixel width into three columns gives widths of 33, 34 and 34. Keep those individual widths when joining the tiles so every column survives.",
  },
  "image/image-to-base64": {
    heading: "Prepare a value for an API field",
    text: "Use this output when an API expects just the Base64 payload. The image type and data URL prefix are removed. Keep the MIME type separately if the receiving API also asks for it.",
  },
  "image/image-to-data-url": {
    heading: "Embed a small image in a document",
    text: "Copy the complete result, including the image type and comma, into the image source field. Leave the MIME setting on auto for a bare payload. Changing the label alone cannot turn a PNG into a JPEG.",
  },
  "image/image-to-webp": {
    heading: "Compare two WebP quality settings",
    text: "Try 0.8 and 0.6 on the same picture. Compare file sizes, then zoom into small text and high-contrast edges. Even the highest quality setting does not guarantee an exact copy of the original pixels.",
  },
  "image/image-watermark": {
    heading: "Place a readable mark on a small photo",
    text: "Corner positions leave a 10-pixel inset. Start with a short label and check it at the final image size. If part of the text falls outside the picture, reduce the font size or shorten the label.",
  },
  "image/invert-colors": {
    heading: "Preview a negative with transparency",
    text: "The filter reverses the red, green and blue channels while leaving opacity alone. A black logo becomes white and the clear area around it stays clear. Preview the result against a dark surface.",
  },
  "image/jpg-to-png": {
    heading: "Prepare a JPEG for pixel editing",
    text: "Convert to PNG before adding crisp labels or making repeated edits. The PNG stores the decoded picture without another JPEG compression pass. Existing block artifacts remain visible and the background stays opaque.",
  },
  "image/pixelate": {
    heading: "Match a block effect to the source resolution",
    text: "A block size of 10 reduces a 200-pixel-wide image to 20 samples across before enlarging it again. Double the block size on a source twice as wide to keep a similar visual scale.",
  },
  "image/placeholder-image": {
    heading: "Reserve space before the artwork arrives",
    text: "Set the intended dimensions and leave the label blank to print the size inside the placeholder. Choose SVG for a self-contained asset. The URL option produces addresses that depend on external placeholder services.",
  },
  "image/png-to-jpg": {
    heading: "Prevent a white fringe around a logo",
    text: "Set the background color to match the surface where the JPEG will appear. The converter blends translucent edge pixels into that color before encoding. Keep a PNG copy for placements on other backgrounds.",
  },
  "image/posterize": {
    heading: "Estimate the size of a limited palette",
    text: "Levels apply independently to each RGB channel. Four levels allow up to 64 RGB combinations, while two allow up to eight. Try two for a graphic silhouette and increase the value to bring back tonal detail.",
  },
  "image/round-corners": {
    heading: "Choose a radius for a pill shape",
    text: "On a 240 × 80 image, a radius of 40 rounds each end into a semicircle. Larger values stop at half the shorter side. The PNG retains the original frame with transparent corners.",
  },
  "image/sepia": {
    heading: "Keep a hint of the source colors",
    text: "Use 0 for an unchanged reference and 1 for the full warm tone. Try 0.3 on a portrait, then compare the highlights and skin tones before increasing the intensity.",
  },
  "image/sharpen-filter": {
    heading: "Check fine lettering for halos",
    text: "Start at zero and raise the amount gradually while viewing a high-contrast edge at full size. Sharpening increases local differences. Back off if a bright or dark outline appears around the letters.",
  },
  "image/thumbnail-generator": {
    heading: "Set maximum bounds for a gallery",
    text: "A 400 × 200 image fits a 150 × 150 box at 150 × 75. Smaller originals keep their size. Choose PNG for transparent icons, since the JPEG option fills clear pixels with white.",
  },
  "image/webp-to-png": {
    heading: "Export a still image for an older editor",
    text: "Use PNG when an editor cannot open a WebP asset. Check the transparency around fine edges after conversion. The canvas exports a single still, so an animated source loses its motion.",
  },
};

export default imageNotes;
