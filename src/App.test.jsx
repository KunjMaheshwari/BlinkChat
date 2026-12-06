import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter, matchRoutes } from "react-router-dom";
import App from "./App";

describe("application routes", () => {
  it("resolves login and wildcard routes without hanging", () => {
    const routes = [
      { path: "/" },
      { path: "/chat" },
      { path: "/profile" },
      { path: "*" },
    ];

    expect(matchRoutes(routes, "/")).not.toBeNull();
    expect(matchRoutes(routes, "/chat/")).not.toBeNull();
    expect(matchRoutes(routes, "/missing")).not.toBeNull();
  });

  it("renders the login route", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByAltText("BlinkChat logo")).toBeInTheDocument();
  });

  it("handles trailing slashes and long unmatched route strings", () => {
    const routes = [
      { path: "/" },
      { path: "/chat" },
      { path: "/profile" },
      { path: "*" },
    ];

    expect(matchRoutes(routes, "/chat/")).not.toBeNull();
    expect(matchRoutes(routes, `/missing/${"a".repeat(10000)}`)).not.toBeNull();
  });
});
import "@testing-library/jest-dom/vitest";
