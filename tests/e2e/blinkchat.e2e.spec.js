import { test, expect } from "@playwright/test";

async function register(page, username, email) {
  await page.goto("/");
  await page.getByPlaceholder("username").fill(username);
  await page.getByPlaceholder("Email address").fill(email);
  await page.getByPlaceholder("password").fill("SecurePass1");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Profile details" })).toBeVisible();
}

async function completeProfile(page, name) {
  await page.locator("#avatar").setInputFiles("src/assets/pic1.png");
  await page.getByPlaceholder("Your name").fill(name);
  await page.getByPlaceholder("Write profile bio").fill(`${name} test profile`);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Chat anytime, anywhere")).toBeVisible();
}

async function searchAndCreateChat(page, username) {
  await page.getByPlaceholder("Search here..").fill(username);
  await expect
    .poll(
      async () =>
        (await page.locator(".friends.add-user").count()) +
        (await page.locator(".ls-list .friends").count()),
      { timeout: 15000 }
    )
    .toBeGreaterThan(0);

  const addUser = page.locator(".friends.add-user");
  if (await addUser.count()) {
    await addUser.click();
  } else {
    await page.locator(".ls-list .friends").first().click();
  }
  await expect(page.locator(".chat-box")).toBeVisible();
}

test("two users register, profile, chat, share image, refresh, and logout", async ({
  browser,
}) => {
  const aliceContext = await browser.newContext();
  const bobContext = await browser.newContext();
  const alice = await aliceContext.newPage();
  const bob = await bobContext.newPage();

  await register(alice, "alice_e2e", "alice.e2e@example.com");
  await completeProfile(alice, "Alice E2E");

  await register(bob, "bob_e2e", "bob.e2e@example.com");
  await completeProfile(bob, "Bob E2E");

  await searchAndCreateChat(alice, "bob_e2e");
  await searchAndCreateChat(bob, "alice_e2e");

  await alice.reload();
  await expect(alice.getByText("Bob E2E")).toBeVisible({ timeout: 15000 });
  await alice.getByText("Bob E2E").click();
  await expect(alice.locator(".chat-box")).toBeVisible();

  await alice.getByPlaceholder("Send a message").fill("Hello from Alice");
  await alice.getByRole("img", { name: "Send", exact: true }).click();
  await expect(bob.getByText("Hello from Alice")).toBeVisible();

  const maliciousText = '<img src=x onerror="window.__blinkchatXss=true">';
  await bob.getByPlaceholder("Send a message").fill(maliciousText);
  await bob.getByPlaceholder("Send a message").press("Enter");
  await expect(alice.getByText(maliciousText)).toBeVisible();
  expect(
    await alice.evaluate(() => window.__blinkchatXss === true)
  ).toBe(false);

  await alice.locator("#image").setInputFiles("src/assets/pic1.png");
  await expect(alice.locator(".msg-img")).toBeVisible();
  await expect(bob.locator(".msg-img")).toBeVisible();

  await alice.reload();
  await expect(alice).toHaveURL(/\/chat/);

  await alice.getByRole("button", { name: "Logout" }).click();
  await expect(alice).toHaveURL(/\/$/);
  await alice.goto("/chat");
  await expect(alice).toHaveURL(/\/$/);

  await aliceContext.close();
  await bobContext.close();
});

test("login, protected navigation, refresh, and trailing-slash route", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await register(page, "login_e2e", "login.e2e@example.com");
  await completeProfile(page, "Login E2E");

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByText("Login here").click();
  await page.getByPlaceholder("Email address").fill("login.e2e@example.com");
  await page.getByPlaceholder("password").fill("SecurePass1");
  await page.getByRole("button", { name: "Login now" }).click();
  await expect(page).toHaveURL(/\/chat|\/profile/);

  await page.goto("/chat/");
  await expect(page).toHaveURL(/\/chat\/?/);
  await page.goto("/not-a-route");
  await expect(page).toHaveURL(/\/chat\/?$/);

  await context.close();
});
