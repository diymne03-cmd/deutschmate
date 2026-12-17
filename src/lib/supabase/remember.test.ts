import { describe, expect, it } from "vitest";
import { authCookieOptions, remembers } from "./remember";

describe("authCookieOptions", () => {
  const opts = { path: "/", sameSite: "lax", maxAge: 400 * 24 * 60 * 60 };
  it("keeps the long lifetime when remembering", () => {
    expect(authCookieOptions(opts, true)).toEqual(opts);
  });
  it("drops maxAge/expires otherwise, so the cookie ends with the browser", () => {
    expect(authCookieOptions({ ...opts, expires: new Date() }, false)).toEqual({ path: "/", sameSite: "lax" });
  });
  it("still lets sign-out clear a cookie", () => {
    expect(authCookieOptions({ path: "/", maxAge: 0 }, false)).toEqual({ path: "/", maxAge: 0 });
  });
  it("remembers unless the marker says 0", () => {
    expect(remembers(undefined)).toBe(true);
    expect(remembers("0")).toBe(false);
  });
});
