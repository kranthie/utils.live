import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { qrCodeGenerator } from "./qr-code-generator";

const inputSchema = z.object({
  firstName: z.string().min(1).describe("First name"),
  lastName: z.string().default("").describe("Last name"),
  organization: z.string().default("").describe("Organization/Company"),
  title: z.string().default("").describe("Job title"),
  phone: z.string().default("").describe("Phone number"),
  email: z.string().default("").describe("Email address"),
  website: z.string().default("").describe("Website URL"),
  address: z
    .object({
      street: z.string().default("").describe("Street address"),
      city: z.string().default("").describe("City"),
      state: z.string().default("").describe("State/Province"),
      zip: z.string().default("").describe("Postal code"),
      country: z.string().default("").describe("Country"),
    })
    .prefault({})
    .describe("Physical address"),
  note: z.string().default("").describe("Additional notes"),
  size: z
    .number()
    .min(100)
    .max(1000)
    .default(200)
    .describe("QR code size in pixels"),
  errorCorrection: z
    .enum(["L", "M", "Q", "H"])
    .default("M")
    .describe("Error correction level"),
});

const outputSchema = z.object({
  output: z.string().describe("vCard QR code as SVG string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  // Build vCard string
  const lines: string[] = [];
  lines.push("BEGIN:VCARD");
  lines.push("VERSION:3.0");
  lines.push(`N:${input.lastName};${input.firstName};;;`);
  lines.push(
    `FN:${input.firstName}${input.lastName ? " " + input.lastName : ""}`
  );

  if (input.organization) {
    lines.push(`ORG:${input.organization}`);
  }
  if (input.title) {
    lines.push(`TITLE:${input.title}`);
  }
  if (input.phone) {
    lines.push(`TEL;TYPE=CELL:${input.phone}`);
  }
  if (input.email) {
    lines.push(`EMAIL:${input.email}`);
  }
  if (input.website) {
    lines.push(`URL:${input.website}`);
  }

  const addr = input.address;
  if (
    addr &&
    (addr.street || addr.city || addr.state || addr.zip || addr.country)
  ) {
    lines.push(
      `ADR;TYPE=WORK:;;${addr.street || ""};${addr.city || ""};${addr.state || ""};${addr.zip || ""};${addr.country || ""}`
    );
  }

  if (input.note) {
    lines.push(`NOTE:${input.note}`);
  }

  lines.push("END:VCARD");

  const vcard = lines.join("\n");

  // Generate the QR code SVG using the core QR code generator
  const result = qrCodeGenerator.execute({
    text: vcard,
    size: input.size,
    errorCorrection: input.errorCorrection,
    darkColor: "#000000",
    lightColor: "#ffffff",
  }) as { output: string };

  return { output: result.output };
}

export const vcardQrCode = defineTool({
  meta: {
    id: "diagram/vcard-qr-code",
    name: "vCard QR Code",
    description:
      "Free online vCard QR code generator — create contact QR codes from name, email, phone, and address as SVG instantly in your browser. No data is stored. Generates vCard 3.0 format for universal compatibility.",
    category: "diagram",
    subgroup: "QR Codes",
    tier: ToolTier.CLIENT,
    keywords: ["vcard", "qr", "contact", "business", "card"],
    examples: [
      {
        title: "Business Card QR",
        description: "Generate a vCard QR code for contact sharing",
        input: {
          firstName: "Jane",
          lastName: "Doe",
          organization: "Acme Corp",
          title: "Engineer",
          phone: "+1-555-0123",
          email: "jane@acme.com",
          website: "https://acme.com",
          size: 200,
          errorCorrection: "M",
        },
        output:
          '<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><rect width="200" height="200" fill="#ffffff"/><path fill="#000000" d="M26 26h21v3h-21zM50 26h3v3h-3zM56 26h3v3h-3zM62 26h3v3h-3zM68 26h9v3h-9zM80 26h9v3h-9zM92 26h3v3h-3zM98 26h3v3h-3zM104 26h3v3h-3zM110 26h6v3h-6zM122 26h3v3h-3zM128 26h6v3h-6zM146 26h3v3h-3zM152 26h21v3h-21zM26 29h3v3h-3zM44 29h3v3h-3zM50 29h9v3h-9zM71 29h9v3h-9zM101 29h6v3h-6zM128 29h6v3h-6zM137 29h12v3h-12zM152 29h3v3h-3zM170 29h3v3h-3zM26 32h3v3h-3zM32 32h9v3h-9zM44 32h3v3h-3zM50 32h3v3h-3zM56 32h3v3h-3zM65 32h6v3h-6zM83 32h3v3h-3zM89 32h3v3h-3zM95 32h6v3h-6zM104 32h6v3h-6zM116 32h3v3h-3zM125 32h6v3h-6zM143 32h6v3h-6zM152 32h3v3h-3zM158 32h9v3h-9zM170 32h3v3h-3zM26 35h3v3h-3zM32 35h9v3h-9zM44 35h3v3h-3zM56 35h3v3h-3zM62 35h9v3h-9zM77 35h3v3h-3zM86 35h6v3h-6zM95 35h3v3h-3zM122 35h6v3h-6zM131 35h3v3h-3zM143 35h3v3h-3zM152 35h3v3h-3zM158 35h9v3h-9zM170 35h3v3h-3zM26 38h3v3h-3zM32 38h9v3h-9zM44 38h3v3h-3zM50 38h3v3h-3zM56 38h6v3h-6zM68 38h3v3h-3zM74 38h3v3h-3zM83 38h3v3h-3zM92 38h15v3h-15zM113 38h3v3h-3zM122 38h3v3h-3zM128 38h3v3h-3zM152 38h3v3h-3zM158 38h9v3h-9zM170 38h3v3h-3zM26 41h3v3h-3zM44 41h3v3h-3zM53 41h9v3h-9zM71 41h9v3h-9zM86 41h3v3h-3zM92 41h3v3h-3zM104 41h3v3h-3zM116 41h3v3h-3zM125 41h6v3h-6zM134 41h9v3h-9zM152 41h3v3h-3zM170 41h3v3h-3zM26 44h21v3h-21zM50 44h3v3h-3zM56 44h3v3h-3zM62 44h3v3h-3zM68 44h3v3h-3zM74 44h3v3h-3zM80 44h3v3h-3zM86 44h3v3h-3zM92 44h3v3h-3zM98 44h3v3h-3zM104 44h3v3h-3zM110 44h3v3h-3zM116 44h3v3h-3zM122 44h3v3h-3zM128 44h3v3h-3zM134 44h3v3h-3zM140 44h3v3h-3zM146 44h3v3h-3zM152 44h21v3h-21zM53 47h6v3h-6zM65 47h3v3h-3zM71 47h6v3h-6zM80 47h3v3h-3zM92 47h3v3h-3zM104 47h6v3h-6zM113 47h3v3h-3zM122 47h3v3h-3zM128 47h15v3h-15zM26 50h3v3h-3zM35 50h21v3h-21zM59 50h6v3h-6zM68 50h3v3h-3zM74 50h3v3h-3zM83 50h6v3h-6zM92 50h21v3h-21zM116 50h3v3h-3zM122 50h30v3h-30zM158 50h3v3h-3zM164 50h9v3h-9zM26 53h9v3h-9zM41 53h3v3h-3zM50 53h3v3h-3zM56 53h3v3h-3zM80 53h3v3h-3zM86 53h6v3h-6zM95 53h9v3h-9zM107 53h6v3h-6zM119 53h3v3h-3zM125 53h3v3h-3zM134 53h3v3h-3zM155 53h6v3h-6zM164 53h9v3h-9zM35 56h6v3h-6zM44 56h9v3h-9zM59 56h6v3h-6zM68 56h3v3h-3zM74 56h3v3h-3zM86 56h3v3h-3zM95 56h3v3h-3zM101 56h6v3h-6zM116 56h3v3h-3zM131 56h12v3h-12zM149 56h3v3h-3zM155 56h3v3h-3zM161 56h9v3h-9zM32 59h6v3h-6zM41 59h3v3h-3zM50 59h3v3h-3zM56 59h6v3h-6zM65 59h3v3h-3zM71 59h9v3h-9zM83 59h18v3h-18zM110 59h9v3h-9zM125 59h6v3h-6zM134 59h9v3h-9zM149 59h3v3h-3zM155 59h3v3h-3zM167 59h3v3h-3zM26 62h6v3h-6zM35 62h3v3h-3zM41 62h9v3h-9zM53 62h3v3h-3zM65 62h6v3h-6zM80 62h15v3h-15zM98 62h3v3h-3zM110 62h21v3h-21zM134 62h3v3h-3zM143 62h6v3h-6zM152 62h3v3h-3zM164 62h3v3h-3zM29 65h9v3h-9zM41 65h3v3h-3zM50 65h6v3h-6zM62 65h30v3h-30zM95 65h3v3h-3zM101 65h9v3h-9zM119 65h6v3h-6zM140 65h6v3h-6zM149 65h3v3h-3zM155 65h3v3h-3zM161 65h12v3h-12zM26 68h3v3h-3zM41 68h9v3h-9zM62 68h12v3h-12zM80 68h6v3h-6zM89 68h3v3h-3zM95 68h6v3h-6zM107 68h3v3h-3zM113 68h3v3h-3zM122 68h9v3h-9zM134 68h6v3h-6zM146 68h9v3h-9zM158 68h12v3h-12zM29 71h6v3h-6zM38 71h3v3h-3zM56 71h3v3h-3zM86 71h3v3h-3zM95 71h6v3h-6zM113 71h3v3h-3zM125 71h6v3h-6zM134 71h9v3h-9zM146 71h3v3h-3zM158 71h3v3h-3zM167 71h3v3h-3zM26 74h3v3h-3zM35 74h3v3h-3zM44 74h6v3h-6zM53 74h3v3h-3zM59 74h12v3h-12zM77 74h6v3h-6zM86 74h3v3h-3zM92 74h3v3h-3zM98 74h3v3h-3zM104 74h21v3h-21zM128 74h12v3h-12zM143 74h3v3h-3zM149 74h18v3h-18zM26 77h3v3h-3zM32 77h12v3h-12zM50 77h6v3h-6zM62 77h3v3h-3zM77 77h3v3h-3zM89 77h3v3h-3zM98 77h3v3h-3zM107 77h9v3h-9zM125 77h9v3h-9zM137 77h3v3h-3zM143 77h15v3h-15zM161 77h9v3h-9zM26 80h6v3h-6zM44 80h3v3h-3zM50 80h6v3h-6zM59 80h3v3h-3zM68 80h3v3h-3zM74 80h18v3h-18zM95 80h9v3h-9zM113 80h3v3h-3zM125 80h6v3h-6zM137 80h6v3h-6zM146 80h3v3h-3zM152 80h6v3h-6zM164 80h6v3h-6zM26 83h3v3h-3zM32 83h3v3h-3zM38 83h3v3h-3zM56 83h3v3h-3zM62 83h6v3h-6zM71 83h6v3h-6zM83 83h3v3h-3zM89 83h12v3h-12zM104 83h3v3h-3zM110 83h3v3h-3zM116 83h9v3h-9zM131 83h3v3h-3zM140 83h3v3h-3zM146 83h9v3h-9zM161 83h12v3h-12zM29 86h3v3h-3zM35 86h18v3h-18zM56 86h3v3h-3zM65 86h3v3h-3zM74 86h3v3h-3zM80 86h3v3h-3zM89 86h6v3h-6zM101 86h3v3h-3zM107 86h3v3h-3zM113 86h3v3h-3zM119 86h3v3h-3zM134 86h3v3h-3zM143 86h12v3h-12zM158 86h12v3h-12zM32 89h3v3h-3zM50 89h3v3h-3zM59 89h3v3h-3zM71 89h6v3h-6zM83 89h6v3h-6zM95 89h3v3h-3zM104 89h3v3h-3zM110 89h3v3h-3zM119 89h6v3h-6zM143 89h6v3h-6zM152 89h6v3h-6zM164 89h3v3h-3zM170 89h3v3h-3zM26 92h3v3h-3zM38 92h15v3h-15zM62 92h6v3h-6zM71 92h3v3h-3zM77 92h51v3h-51zM137 92h6v3h-6zM146 92h24v3h-24zM32 95h9v3h-9zM50 95h3v3h-3zM56 95h12v3h-12zM71 95h3v3h-3zM86 95h9v3h-9zM104 95h9v3h-9zM119 95h3v3h-3zM134 95h3v3h-3zM143 95h6v3h-6zM158 95h3v3h-3zM167 95h6v3h-6zM26 98h3v3h-3zM32 98h9v3h-9zM44 98h3v3h-3zM50 98h3v3h-3zM59 98h6v3h-6zM68 98h3v3h-3zM74 98h6v3h-6zM86 98h3v3h-3zM92 98h3v3h-3zM98 98h3v3h-3zM104 98h3v3h-3zM110 98h9v3h-9zM131 98h3v3h-3zM143 98h6v3h-6zM152 98h3v3h-3zM158 98h3v3h-3zM164 98h3v3h-3zM29 101h3v3h-3zM38 101h3v3h-3zM50 101h9v3h-9zM62 101h3v3h-3zM74 101h3v3h-3zM80 101h6v3h-6zM89 101h6v3h-6zM104 101h3v3h-3zM110 101h3v3h-3zM116 101h12v3h-12zM146 101h3v3h-3zM158 101h6v3h-6zM170 101h3v3h-3zM29 104h6v3h-6zM38 104h18v3h-18zM62 104h6v3h-6zM74 104h6v3h-6zM83 104h30v3h-30zM116 104h6v3h-6zM128 104h6v3h-6zM143 104h18v3h-18zM164 104h3v3h-3zM26 107h3v3h-3zM38 107h3v3h-3zM53 107h3v3h-3zM62 107h3v3h-3zM71 107h6v3h-6zM80 107h3v3h-3zM86 107h6v3h-6zM104 107h9v3h-9zM122 107h3v3h-3zM131 107h6v3h-6zM149 107h6v3h-6zM164 107h6v3h-6zM32 110h24v3h-24zM59 110h9v3h-9zM71 110h6v3h-6zM86 110h12v3h-12zM104 110h3v3h-3zM110 110h6v3h-6zM125 110h6v3h-6zM140 110h6v3h-6zM149 110h6v3h-6zM167 110h6v3h-6zM29 113h3v3h-3zM35 113h6v3h-6zM47 113h6v3h-6zM56 113h6v3h-6zM65 113h3v3h-3zM71 113h15v3h-15zM92 113h6v3h-6zM104 113h6v3h-6zM113 113h3v3h-3zM119 113h9v3h-9zM131 113h6v3h-6zM143 113h6v3h-6zM152 113h15v3h-15zM170 113h3v3h-3zM29 116h6v3h-6zM38 116h3v3h-3zM44 116h3v3h-3zM50 116h3v3h-3zM62 116h6v3h-6zM77 116h3v3h-3zM92 116h3v3h-3zM98 116h6v3h-6zM107 116h3v3h-3zM113 116h9v3h-9zM125 116h6v3h-6zM134 116h6v3h-6zM152 116h3v3h-3zM158 116h3v3h-3zM164 116h6v3h-6zM26 119h3v3h-3zM32 119h3v3h-3zM41 119h3v3h-3zM47 119h6v3h-6zM59 119h3v3h-3zM65 119h6v3h-6zM74 119h3v3h-3zM83 119h9v3h-9zM98 119h3v3h-3zM104 119h3v3h-3zM110 119h12v3h-12zM125 119h3v3h-3zM134 119h3v3h-3zM152 119h3v3h-3zM161 119h12v3h-12zM32 122h3v3h-3zM41 122h6v3h-6zM59 122h6v3h-6zM71 122h9v3h-9zM83 122h6v3h-6zM98 122h6v3h-6zM113 122h9v3h-9zM128 122h3v3h-3zM143 122h9v3h-9zM155 122h3v3h-3zM161 122h12v3h-12zM26 125h3v3h-3zM35 125h6v3h-6zM47 125h6v3h-6zM62 125h9v3h-9zM89 125h3v3h-3zM101 125h15v3h-15zM122 125h6v3h-6zM140 125h3v3h-3zM149 125h6v3h-6zM158 125h9v3h-9zM26 128h6v3h-6zM35 128h6v3h-6zM44 128h3v3h-3zM50 128h3v3h-3zM59 128h6v3h-6zM71 128h3v3h-3zM80 128h3v3h-3zM86 128h6v3h-6zM98 128h9v3h-9zM110 128h12v3h-12zM125 128h6v3h-6zM140 128h18v3h-18zM170 128h3v3h-3zM32 131h3v3h-3zM47 131h3v3h-3zM53 131h6v3h-6zM62 131h6v3h-6zM71 131h3v3h-3zM80 131h12v3h-12zM95 131h3v3h-3zM110 131h3v3h-3zM125 131h3v3h-3zM134 131h3v3h-3zM164 131h9v3h-9zM29 134h3v3h-3zM44 134h9v3h-9zM56 134h12v3h-12zM71 134h9v3h-9zM86 134h3v3h-3zM98 134h6v3h-6zM110 134h6v3h-6zM119 134h3v3h-3zM125 134h3v3h-3zM131 134h3v3h-3zM140 134h3v3h-3zM149 134h6v3h-6zM158 134h9v3h-9zM26 137h12v3h-12zM41 137h3v3h-3zM47 137h6v3h-6zM56 137h6v3h-6zM68 137h6v3h-6zM77 137h9v3h-9zM89 137h3v3h-3zM104 137h6v3h-6zM119 137h6v3h-6zM128 137h3v3h-3zM140 137h6v3h-6zM149 137h9v3h-9zM164 137h9v3h-9zM29 140h3v3h-3zM41 140h9v3h-9zM53 140h3v3h-3zM62 140h9v3h-9zM74 140h3v3h-3zM80 140h3v3h-3zM86 140h6v3h-6zM101 140h3v3h-3zM107 140h24v3h-24zM152 140h3v3h-3zM158 140h15v3h-15zM29 143h9v3h-9zM50 143h3v3h-3zM59 143h6v3h-6zM68 143h3v3h-3zM74 143h9v3h-9zM89 143h9v3h-9zM107 143h6v3h-6zM116 143h9v3h-9zM134 143h9v3h-9zM146 143h9v3h-9zM161 143h12v3h-12zM26 146h9v3h-9zM44 146h6v3h-6zM53 146h3v3h-3zM59 146h3v3h-3zM65 146h6v3h-6zM74 146h3v3h-3zM86 146h24v3h-24zM113 146h3v3h-3zM122 146h3v3h-3zM140 146h21v3h-21zM167 146h3v3h-3zM50 149h3v3h-3zM59 149h3v3h-3zM71 149h9v3h-9zM83 149h12v3h-12zM104 149h12v3h-12zM125 149h6v3h-6zM134 149h3v3h-3zM140 149h9v3h-9zM158 149h3v3h-3zM164 149h3v3h-3zM170 149h3v3h-3zM26 152h21v3h-21zM50 152h3v3h-3zM56 152h3v3h-3zM62 152h9v3h-9zM77 152h3v3h-3zM83 152h3v3h-3zM89 152h6v3h-6zM98 152h3v3h-3zM104 152h3v3h-3zM110 152h3v3h-3zM116 152h6v3h-6zM125 152h12v3h-12zM140 152h9v3h-9zM152 152h3v3h-3zM158 152h3v3h-3zM164 152h6v3h-6zM26 155h3v3h-3zM44 155h3v3h-3zM50 155h6v3h-6zM59 155h3v3h-3zM65 155h6v3h-6zM80 155h3v3h-3zM92 155h3v3h-3zM104 155h6v3h-6zM113 155h12v3h-12zM131 155h18v3h-18zM158 155h6v3h-6zM167 155h6v3h-6zM26 158h3v3h-3zM32 158h9v3h-9zM44 158h3v3h-3zM50 158h3v3h-3zM62 158h6v3h-6zM92 158h27v3h-27zM122 158h3v3h-3zM137 158h3v3h-3zM143 158h18v3h-18zM164 158h3v3h-3zM170 158h3v3h-3zM26 161h3v3h-3zM32 161h9v3h-9zM44 161h3v3h-3zM50 161h9v3h-9zM62 161h3v3h-3zM80 161h6v3h-6zM89 161h12v3h-12zM107 161h12v3h-12zM122 161h3v3h-3zM134 161h3v3h-3zM149 161h6v3h-6zM161 161h3v3h-3zM170 161h3v3h-3zM26 164h3v3h-3zM32 164h9v3h-9zM44 164h3v3h-3zM53 164h6v3h-6zM65 164h3v3h-3zM71 164h6v3h-6zM83 164h6v3h-6zM92 164h3v3h-3zM98 164h12v3h-12zM113 164h9v3h-9zM134 164h3v3h-3zM140 164h12v3h-12zM155 164h3v3h-3zM161 164h3v3h-3zM167 164h6v3h-6zM26 167h3v3h-3zM44 167h3v3h-3zM56 167h3v3h-3zM71 167h3v3h-3zM77 167h3v3h-3zM83 167h21v3h-21zM122 167h21v3h-21zM152 167h6v3h-6zM161 167h9v3h-9zM26 170h21v3h-21zM50 170h3v3h-3zM56 170h3v3h-3zM68 170h3v3h-3zM80 170h9v3h-9zM95 170h3v3h-3zM104 170h3v3h-3zM110 170h9v3h-9zM128 170h6v3h-6zM137 170h3v3h-3zM143 170h3v3h-3zM152 170h3v3h-3zM161 170h3v3h-3zM167 170h6v3h-6z"/></svg>',
      },
    ],
    ui: {
      outputRenderer: "html",
      downloadFormat: "svg",
    },
  },
  inputSchema,
  outputSchema,
  execute,
});
