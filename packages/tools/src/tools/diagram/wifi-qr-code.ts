import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { qrCodeGenerator } from "./qr-code-generator";

const inputSchema = z.object({
  ssid: z.string().min(1).describe("WiFi network name (SSID)"),
  password: z.string().default("").describe("WiFi password"),
  encryption: z
    .enum(["WPA", "WEP", "nopass"])
    .default("WPA")
    .describe("Encryption type"),
  hidden: z.boolean().default(false).describe("Whether the network is hidden"),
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
  output: z.string().describe("WiFi QR code as SVG string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function escapeWifiString(str: string): string {
  return str.replace(/[\\;,:""]/g, (match) => "\\" + match);
}

function execute(input: Input): Output {
  const ssid = escapeWifiString(input.ssid);
  const password = escapeWifiString(input.password);
  const encryption = input.encryption;
  const hidden = input.hidden ? "H:true" : "";

  const parts = [`WIFI:`, `T:${encryption};`, `S:${ssid};`];

  if (encryption !== "nopass" && password) {
    parts.push(`P:${password};`);
  }

  if (hidden) {
    parts.push(`${hidden};`);
  }

  parts.push(";");

  const wifiString = parts.join("");

  // Generate the QR code SVG using the core QR code generator
  const result = qrCodeGenerator.execute({
    text: wifiString,
    size: input.size,
    errorCorrection: input.errorCorrection,
    darkColor: "#000000",
    lightColor: "#ffffff",
  }) as { output: string };

  return { output: result.output };
}

export const wifiQrCode = defineTool({
  meta: {
    id: "diagram/wifi-qr-code",
    name: "WiFi QR Code",
    description:
      "Free online WiFi QR code generator — create WiFi network QR codes from SSID, password, and encryption type as SVG instantly in your browser. No data is stored. Supports WPA, WEP, and open network types.",
    category: "diagram",
    subgroup: "QR Codes",
    tier: ToolTier.CLIENT,
    keywords: ["wifi", "qr", "code", "network", "connect"],
    examples: [
      {
        title: "Guest WiFi QR",
        description: "Generate a WiFi QR code for guest network access",
        input: {
          ssid: "GuestNetwork",
          password: "welcome2024",
          encryption: "WPA",
          hidden: false,
          size: 200,
          errorCorrection: "M",
        },
        output:
          '<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><rect width="200" height="200" fill="#ffffff"/><path fill="#000000" d="M27 27h35v5h-35zM72 27h10v5h-10zM87 27h5v5h-5zM117 27h10v5h-10zM137 27h35v5h-35zM27 32h5v5h-5zM57 32h5v5h-5zM72 32h5v5h-5zM82 32h5v5h-5zM92 32h5v5h-5zM102 32h15v5h-15zM127 32h5v5h-5zM137 32h5v5h-5zM167 32h5v5h-5zM27 37h5v5h-5zM37 37h15v5h-15zM57 37h5v5h-5zM67 37h15v5h-15zM87 37h5v5h-5zM97 37h5v5h-5zM112 37h20v5h-20zM137 37h5v5h-5zM147 37h15v5h-15zM167 37h5v5h-5zM27 42h5v5h-5zM37 42h15v5h-15zM57 42h5v5h-5zM67 42h20v5h-20zM97 42h10v5h-10zM112 42h10v5h-10zM127 42h5v5h-5zM137 42h5v5h-5zM147 42h15v5h-15zM167 42h5v5h-5zM27 47h5v5h-5zM37 47h15v5h-15zM57 47h5v5h-5zM67 47h5v5h-5zM87 47h5v5h-5zM102 47h5v5h-5zM122 47h10v5h-10zM137 47h5v5h-5zM147 47h15v5h-15zM167 47h5v5h-5zM27 52h5v5h-5zM57 52h5v5h-5zM67 52h10v5h-10zM82 52h5v5h-5zM92 52h5v5h-5zM102 52h25v5h-25zM137 52h5v5h-5zM167 52h5v5h-5zM27 57h35v5h-35zM67 57h5v5h-5zM77 57h5v5h-5zM87 57h5v5h-5zM97 57h5v5h-5zM107 57h5v5h-5zM117 57h5v5h-5zM127 57h5v5h-5zM137 57h35v5h-35zM67 62h5v5h-5zM77 62h5v5h-5zM87 62h15v5h-15zM112 62h5v5h-5zM122 62h10v5h-10zM27 67h5v5h-5zM37 67h25v5h-25zM72 67h5v5h-5zM82 67h15v5h-15zM102 67h5v5h-5zM112 67h10v5h-10zM127 67h5v5h-5zM137 67h25v5h-25zM37 72h5v5h-5zM47 72h10v5h-10zM62 72h15v5h-15zM82 72h5v5h-5zM97 72h5v5h-5zM122 72h10v5h-10zM137 72h20v5h-20zM167 72h5v5h-5zM37 77h5v5h-5zM47 77h15v5h-15zM67 77h10v5h-10zM92 77h5v5h-5zM102 77h10v5h-10zM127 77h5v5h-5zM147 77h5v5h-5zM157 77h5v5h-5zM167 77h5v5h-5zM32 82h5v5h-5zM72 82h15v5h-15zM92 82h10v5h-10zM122 82h10v5h-10zM137 82h20v5h-20zM167 82h5v5h-5zM37 87h5v5h-5zM52 87h15v5h-15zM82 87h5v5h-5zM92 87h5v5h-5zM102 87h10v5h-10zM117 87h5v5h-5zM152 87h20v5h-20zM27 92h10v5h-10zM47 92h10v5h-10zM72 92h5v5h-5zM97 92h15v5h-15zM117 92h5v5h-5zM127 92h5v5h-5zM152 92h20v5h-20zM42 97h5v5h-5zM52 97h10v5h-10zM72 97h20v5h-20zM102 97h5v5h-5zM112 97h10v5h-10zM127 97h5v5h-5zM142 97h5v5h-5zM157 97h5v5h-5zM47 102h5v5h-5zM67 102h5v5h-5zM77 102h15v5h-15zM107 102h10v5h-10zM122 102h20v5h-20zM147 102h15v5h-15zM27 107h20v5h-20zM52 107h40v5h-40zM102 107h20v5h-20zM127 107h5v5h-5zM142 107h5v5h-5zM157 107h5v5h-5zM27 112h5v5h-5zM42 112h5v5h-5zM67 112h10v5h-10zM92 112h5v5h-5zM102 112h10v5h-10zM117 112h5v5h-5zM127 112h5v5h-5zM147 112h10v5h-10zM162 112h10v5h-10zM27 117h5v5h-5zM52 117h10v5h-10zM82 117h5v5h-5zM92 117h10v5h-10zM112 117h5v5h-5zM142 117h10v5h-10zM162 117h5v5h-5zM27 122h5v5h-5zM42 122h10v5h-10zM62 122h5v5h-5zM77 122h5v5h-5zM92 122h5v5h-5zM107 122h5v5h-5zM122 122h10v5h-10zM137 122h20v5h-20zM167 122h5v5h-5zM27 127h5v5h-5zM37 127h10v5h-10zM52 127h15v5h-15zM72 127h5v5h-5zM82 127h10v5h-10zM97 127h20v5h-20zM127 127h25v5h-25zM157 127h15v5h-15zM67 132h15v5h-15zM107 132h5v5h-5zM127 132h5v5h-5zM147 132h15v5h-15zM27 137h35v5h-35zM72 137h5v5h-5zM82 137h10v5h-10zM112 137h5v5h-5zM122 137h10v5h-10zM137 137h5v5h-5zM147 137h15v5h-15zM27 142h5v5h-5zM57 142h5v5h-5zM67 142h25v5h-25zM97 142h5v5h-5zM107 142h5v5h-5zM117 142h15v5h-15zM147 142h10v5h-10zM27 147h5v5h-5zM37 147h15v5h-15zM57 147h5v5h-5zM67 147h5v5h-5zM82 147h5v5h-5zM102 147h10v5h-10zM122 147h30v5h-30zM27 152h5v5h-5zM37 152h15v5h-15zM57 152h5v5h-5zM67 152h5v5h-5zM82 152h20v5h-20zM132 152h5v5h-5zM142 152h5v5h-5zM162 152h5v5h-5zM27 157h5v5h-5zM37 157h15v5h-15zM57 157h5v5h-5zM67 157h20v5h-20zM92 157h5v5h-5zM102 157h5v5h-5zM112 157h5v5h-5zM122 157h5v5h-5zM137 157h5v5h-5zM152 157h5v5h-5zM162 157h5v5h-5zM27 162h5v5h-5zM57 162h5v5h-5zM77 162h20v5h-20zM107 162h15v5h-15zM142 162h5v5h-5zM152 162h20v5h-20zM27 167h35v5h-35zM67 167h5v5h-5zM82 167h10v5h-10zM97 167h10v5h-10zM122 167h5v5h-5zM137 167h5v5h-5zM147 167h20v5h-20z"/></svg>',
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
