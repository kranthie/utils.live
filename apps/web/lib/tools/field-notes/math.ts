const mathNotes = {
  "math/angle-converter": {
    heading: "Turn a rotation into radians",
    text: "Enter 0.25 turns to check a quarter rotation. The table gives 90 degrees and approximately 1.5708 radians. Keep extra significant digits when copying the radian value into an animation calculation.",
  },
  "math/area-converter": {
    heading: "Check a floor plan’s square units",
    text: "A rectangle measuring 10 feet by 12 feet covers 120 square feet. Multiply the side lengths first, then convert that area to square meters. Squaring a length conversion changes the scale factor.",
  },
  "math/bitwise-calculator": {
    heading: "Inspect a signed 32-bit result",
    text: "Try NOT with 0xFF. The signed decimal result is −256 and the hex view shows 0xFFFFFF00. Shifts accept whole counts from 0 through 31, and right shift preserves the sign bit.",
  },
  "math/bmi-calculator": {
    heading: "Convert centimeters before entering height",
    text: "The height field expects meters, so enter 1.75 for 175 centimeters. With a weight of 70 kilograms, dividing by the square of 1.75 gives 22.9 when rounded to one decimal place.",
  },
  "math/compound-interest": {
    heading: "Check the number of compounding periods",
    text: "A two-year example with monthly compounding uses 24 periods and divides the annual percentage rate by 12 for each period. The formula starts from one principal amount and includes no later deposits.",
  },
  "math/currency-converter": {
    heading: "Use a fixed conversion in a sample report",
    text: "The table uses built-in approximate rates and displays two decimal places. Use a fictional amount to check the layout of a currency report. Changing the date cannot update the rates.",
  },
  "math/data-size-converter": {
    heading: "Compare a storage limit with a byte count",
    text: "A 10 MB upload limit allows 10,000,000 bytes, while 10 MiB allows 10,485,760. Select the unit used by the server and compare the byte values before setting a client-side limit.",
  },
  "math/discount-calculator": {
    heading: "Reconcile a rounded discount",
    text: "For an amount of 79.99 and a discount of 25 percent, the saving rounds to 20.00. The calculator subtracts that rounded saving from the original amount, leaving 59.99.",
  },
  "math/energy-converter": {
    heading: "Convert a meter reading to joules",
    text: "A reading of 2.5 kWh converts to 9,000,000 joules. If you start with a power in kilowatts, first multiply by the hours it ran at that power to obtain the energy input.",
  },
  "math/expression-evaluator": {
    heading: "Make the order of powers explicit",
    text: "Compare −2 raised to a power by entering -2^2 and (-2)^2. The first gives −4 and the second gives 4. Chained powers group from the right, so 2^3^2 means 2^(3^2).",
  },
  "math/factorial-calculator": {
    heading: "Count arrangements of distinct items",
    text: "Five different labels can be arranged in 5! or 120 orders. The calculator accepts whole inputs from 0 to 170 and returns the complete integer, including trailing zeros.",
  },
  "math/fibonacci-generator": {
    heading: "Match sequence positions to test cases",
    text: "The sequence starts with 0, 1, 1. A count of 10 returns ten terms ending at 34. If your code uses zero-based indexing, the final term is at index 9.",
  },
  "math/force-converter": {
    heading: "Distinguish kilograms-force from kilograms",
    text: "Select kilogram-force for a value labeled kgf. One kgf converts to 9.80665 newtons here. A measurement in kilograms alone describes mass and needs additional context to determine a force.",
  },
  "math/fraction-calculator": {
    heading: "Divide two fractions unambiguously",
    text: "Enter 1/2 ÷ 3/4 or use a slash surrounded by spaces between the fractions. The simplified result is 2/3. Copy the fraction when a later calculation needs the exact value.",
  },
  "math/frequency-converter": {
    heading: "Relate a rotation speed to a pulse count",
    text: "At 1,800 rpm, a shaft completes 30 revolutions per second. That corresponds to 30 Hz for one pulse per revolution. A sensor producing four pulses per revolution would report 120 Hz.",
  },
  "math/fuel-economy-converter": {
    heading: "Check which gallon a figure uses",
    text: "Choose US or Imperial mpg to match the source. For a metric example, 20 kilometers per liter equals 5 liters per 100 kilometers. Doubling the distance per liter halves the consumption figure.",
  },
  "math/gcd-lcm-calculator": {
    heading: "Find when repeating tasks coincide",
    text: "Two jobs starting together every 12 and 18 minutes coincide again after 36 minutes, their least common multiple. The greatest common divisor of 6 minutes gives a shared scheduling interval.",
  },
  "math/length-converter": {
    heading: "Separate nautical miles from nanometers",
    text: "Use nmi for a nautical mile and nm for a nanometer. One nautical mile converts to 1,852 meters. Check the source abbreviation before moving distances between mapping and measurement tools.",
  },
  "math/loan-calculator": {
    heading: "Check a monthly payment example",
    text: "At a zero annual rate, 1,200 divided over one year gives 12 payments of 100. The calculator uses whole months and computes the total before rounding the monthly amount for display.",
  },
  "math/markup-calculator": {
    heading: "Compare markup with margin",
    text: "A cost of 25 marked up by 40 percent produces a selling price of 35. The 10 difference is 40 percent of cost and about 28.57 percent of the selling price.",
  },
  "math/matrix-calculator": {
    heading: "Paste rows directly from a spreadsheet",
    text: "Use line breaks between rows and tabs or commas between entries. Separate two matrices with a vertical bar. For multiplication, the first matrix’s column count must match the second matrix’s row count.",
  },
  "math/number-formatter": {
    heading: "Keep a long number intact across locales",
    text: "Enter 1234567.89 without grouping marks, then switch between US English and German to compare separators. Standard notation preserves the entered decimal digits until rounding to the selected number of places.",
  },
  "math/percentage-calculator": {
    heading: "Choose the correct percentage base",
    text: "Use Of with 15 and 250 to find 37.5. For Increase, enter the starting value first and the percentage second, so 250 and 15 produce 287.5.",
  },
  "math/percentage-change": {
    heading: "Read a change from a negative starting value",
    text: "Moving from −40 to −30 is an increase of 10. The calculator divides that difference by the magnitude of the original value, giving a 25 percent increase. A zero starting value has no percentage change.",
  },
  "math/permutation-combination": {
    heading: "Decide whether order matters",
    text: "Choosing three people from five yields 10 groups. Assigning those three to distinct roles yields 60 arrangements. Read C for unordered groups and P for ordered selections without replacement.",
  },
  "math/power-converter": {
    heading: "Check which horsepower scale is listed",
    text: "Mechanical horsepower and metric horsepower use different watt values. Select hp for about 745.7 watts per unit or PS for about 735.5. Match the label on the original specification.",
  },
  "math/pressure-converter": {
    heading: "Preserve the pressure reference",
    text: "One atmosphere converts to 101,325 pascals or 760 torr. The converter scales units only. Keep any gauge or absolute label with your copied value because changing units leaves the reference unchanged.",
  },
  "math/prime-checker": {
    heading: "Check whether a grid can have equal rows",
    text: "Try 91 tiles. The result shows 7 × 13, giving a rectangle with more than one row and column. Compare 97 to see a count that only fits a single row or column.",
  },
  "math/prime-factorization": {
    heading: "Read repeated factors in the tree",
    text: "For 72, the branches end with three 2s and two 3s. The exponents in 2^3 × 3^2 count those repeats. Multiply the powers together to check the original total.",
  },
  "math/quadratic-solver": {
    heading: "Enter missing terms as zero",
    text: "To solve x² − 9 = 0, enter 1, 0, -9. The middle zero holds the place of the linear coefficient. A positive discriminant gives two real roots, here 3 and −3.",
  },
  "math/random-number-generator": {
    heading: "Generate a batch of test values",
    text: "Set the bounds to 1 and 6 and choose integer output for simulated die rolls. Both endpoints are possible and repeats are allowed. One batch can contain up to 1,000 values.",
  },
  "math/ratio-calculator": {
    heading: "Reduce dimensions to an aspect ratio",
    text: "Enter 1920 and 1080 in width-first order to get 16 to 9. Decimal terms also work, so 1.5 and 1 reduce to 3 to 2 without first converting units.",
  },
  "math/roman-numeral-converter": {
    heading: "Check a subtractive numeral",
    text: "Enter XLIX to recover 49. The reverse conversion checks the standard spelling, so repeated forms such as IIII are rejected. The supported range runs from 1 through 3,999.",
  },
  "math/scientific-calculator": {
    heading: "Set the angle unit before applying a function",
    text: "Choose degrees and enter 30 + 60 with sine to get 1. The expression is evaluated first. Inverse sine and cosine accept values from −1 through 1 and return angles in the selected unit.",
  },
  "math/scientific-notation": {
    heading: "Move the decimal point without losing digits",
    text: "Enter 3.14e4 in Auto mode to obtain 31400. When converting the other way, precision counts all significant digits, including the first digit before the decimal point.",
  },
  "math/speed-converter": {
    heading: "Check the reference behind a Mach value",
    text: "The Mach conversion uses a fixed 343 meters per second, so Mach 0.5 gives 171.5 meters per second. Use this reference consistently when comparing the table with a simulation.",
  },
  "math/standard-deviation": {
    heading: "Choose a sample or a population",
    text: "For readings 2 and 4, the population variance is 1 and the sample variance is 2. Sample mode divides by one fewer than the observation count and requires at least two values.",
  },
  "math/statistics-calculator": {
    heading: "Compare a typical value with an outlier",
    text: "Try 10, 10, 12, 100. The mean rises to 33 while the median stays at 11. The mode shows 10, the value that occurs most often.",
  },
  "math/temperature-converter": {
    heading: "Distinguish a reading from a temperature change",
    text: "The converter handles absolute readings, so 10 degrees Celsius converts to 50 degrees Fahrenheit. For a temperature rise, convert both readings and subtract them to cancel the offset.",
  },
  "math/time-unit-converter": {
    heading: "Choose fixed or calendar durations",
    text: "A month here is 30 days and a year is 365 days. Use these fixed lengths for interval estimates. For a deadline one calendar month from January 31, use date addition.",
  },
  "math/tip-calculator": {
    heading: "Check how leftover cents are shared",
    text: "A total of 10.00 split three ways gives one share of 3.34 and two of 3.33. The tip shares are shown separately and are already included in the total shares.",
  },
  "math/vat-calculator": {
    heading: "Reverse an inclusive example",
    text: "With a sample rate of 20 percent, removing the included amount from 120 yields a base of 100 and a difference of 20. Choose Add with 100 to check the reverse calculation.",
  },
  "math/volume-converter": {
    heading: "Match liquid units before scaling a batch",
    text: "A US gallon contains 3.785411784 liters and an Imperial gallon contains 4.54609. The cup, pint and quart options use US measures, so check the source convention before multiplying a batch.",
  },
  "math/weight-converter": {
    heading: "Compare a short ton with a metric ton",
    text: "One US short ton equals 2,000 pounds or 907.18474 kilograms. One metric ton equals 1,000 kilograms. Select the named unit when a source uses the word “ton” without a symbol.",
  },
};

export default mathNotes;
