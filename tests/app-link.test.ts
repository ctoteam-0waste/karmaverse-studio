import { describe, expect, it } from "vitest";
import { withAppLink, tagLinks } from "@/lib/publishing/utm";

const reel = { platform: "facebook" as const, format: "reel" as const, mediaUrls: ["data/videos/a.mp4"] };

describe("app smart link in video captions", () => {
  it("replaces the store line and keeps hashtags last", () => {
    const cap = "Dear diary 📸\n\n📲 Earn KarmaCoins: karmaverse.earth, the App Store and Google Play\n\n#KarmaVerse #Gurugram";
    const out = withAppLink(cap, reel);
    expect(out).toBe("Dear diary 📸\n\n📲 Get KarmaVerse: https://karmaverse.earth/app\n\n#KarmaVerse #Gurugram");
    expect(tagLinks(out, { ...reel, id: "p1", pillarId: "x" })).toContain("karmaverse.earth/app?utm_source=facebook");
  });
  it("uses the short form on Instagram and drops a bare link-in-bio line", () => {
    const out = withAppLink("Hook\nlink in bio 👇", { ...reel, platform: "instagram" });
    expect(out).toBe("Hook\n\n📲 Get KarmaVerse: karmaverse.earth/app (link in bio)");
  });
  it("leaves non-video posts and posts that already have it alone", () => {
    expect(withAppLink("Hi", { ...reel, format: "carousel", mediaUrls: ["a.png"] })).toBe("Hi");
    expect(withAppLink("Get it: karmaverse.earth/app", reel)).toBe("Get it: karmaverse.earth/app");
  });
});
