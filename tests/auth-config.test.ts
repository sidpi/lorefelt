import { describe, expect, it } from "vitest";
import authConfig from "../auth.config";

describe("Discord OAuth provider config", () => {
  it("pins issuer to https://discord.com for RFC 9207 iss validation", () => {
    const discord = authConfig.providers[0] as { id?: string; issuer?: string; options?: { issuer?: string } };
    expect(discord.id).toBe("discord");
    expect(discord.issuer ?? discord.options?.issuer).toBe("https://discord.com");
  });
});
