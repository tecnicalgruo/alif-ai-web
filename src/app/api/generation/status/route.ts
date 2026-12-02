import { headers } from "next/headers";

export async function GET() {
  // Read request-time data so deployment environment values are checked at runtime.
  await headers();

  return Response.json({
    textToImage: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN),
    nvidiaBuild: Boolean(process.env.NVIDIA_API_KEY),
    mistral: Boolean(process.env.MISTRAL_API_KEY),
  });
}
