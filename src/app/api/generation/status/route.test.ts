import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

describe("generation status route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reports configured capabilities without returning credentials", async () => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "account-id");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "cloudflare-secret");
    vi.stubEnv("OPENROUTER_API_KEY", "openrouter-secret");

    const response = await GET();
    const body = await response.json();

    expect(body).toEqual({ textToImage: true, nvidiaBuild: true });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("marks unset services as not configured", async () => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "");
    vi.stubEnv("OPENROUTER_API_KEY", "");

    const response = await GET();

    expect(await response.json()).toEqual({ textToImage: false, nvidiaBuild: false });
  });
});
