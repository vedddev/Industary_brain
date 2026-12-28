import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { AuthProvider, useAuth } from "../AuthContext";
import { fetchCurrentUser } from "../api/authApi";

vi.mock("../api/authApi", () => ({ fetchCurrentUser: vi.fn(), logoutAccount: vi.fn(), setCsrfToken: vi.fn() }));
afterEach(cleanup);

function Probe() {
  const { user, loading, unreachable, retry } = useAuth();
  return <button type="button" onClick={retry}>{loading ? "loading" : unreachable ? "unreachable" : user?.email ?? "guest"}</button>;
}

test("a server that cannot be reached is not mistaken for being signed out", async () => {
  fetchCurrentUser.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce({ id: "1", email: "asha@example.com" });
  render(<AuthProvider><Probe /></AuthProvider>);
  fireEvent.click(await screen.findByText("unreachable"));
  expect(await screen.findByText("asha@example.com")).toBeTruthy();
});

test("no session means guest", async () => {
  fetchCurrentUser.mockRejectedValueOnce({ response: { status: 401 } });
  render(<AuthProvider><Probe /></AuthProvider>);
  expect(await screen.findByText("guest")).toBeTruthy();
});
