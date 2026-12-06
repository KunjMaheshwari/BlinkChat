import { describe, expect, it } from "vitest";
import {
  isSafeHttpUrl,
  sanitizeText,
  validateEmail,
  validateImageFile,
  validateMessageText,
  validatePassword,
  validateUsername,
} from "./validation";

describe("validation", () => {
  it("normalizes valid usernames and rejects unsafe ones", () => {
    expect(validateUsername("  Alice_1  ").valid).toBe(true);
    expect(validateUsername("Alice_1").value).toBe("alice_1");
    expect(validateUsername("../admin").valid).toBe(false);
  });

  it("validates email and password input", () => {
    expect(validateEmail("User@Example.com").value).toBe("user@example.com");
    expect(validateEmail("not an email").valid).toBe(false);
    expect(validatePassword("password1").valid).toBe(true);
    expect(validatePassword("password").valid).toBe(false);
  });

  it("rejects empty and oversized messages", () => {
    expect(validateMessageText("   ").valid).toBe(false);
    expect(validateMessageText("hello\u0000world").value).toBe("helloworld");
    expect(validateMessageText("a".repeat(2001)).valid).toBe(false);
  });

  it("strips control characters but can preserve newlines", () => {
    expect(sanitizeText("hello\u0000world")).toBe("helloworld");
    expect(sanitizeText("hello\u0000\nworld", { preserveNewlines: true })).toBe(
      "hello\nworld"
    );
  });

  it("allows only safe HTTP(S) URLs", () => {
    expect(
      isSafeHttpUrl("https://demo-project.firebasestorage.app/v0/b/demo-project/o/images%2Fuid%2Fimage.png")
    ).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,test")).toBe(false);
  });

  it("validates image type and size", () => {
    expect(validateImageFile({ type: "image/png", size: 1024 }).valid).toBe(true);
    expect(validateImageFile({ type: "text/html", size: 1024 }).valid).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 6 * 1024 * 1024 }).valid).toBe(
      false
    );
  });
});
