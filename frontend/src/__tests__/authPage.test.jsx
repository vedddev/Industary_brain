import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import AuthPage from "../components/AuthPage";

vi.mock("../AuthContext", () => ({ useAuth: () => ({ login: vi.fn() }) }));
afterEach(cleanup);

const met = (text) => screen.getByText(text).closest("li").dataset.met;

test("sign-up checklist updates as the password is typed", () => {
  render(<AuthPage mode="register" />);
  expect(met("12 to 128 characters")).toBe("false");
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "longenoughpassword1" } });
  expect(met("12 to 128 characters")).toBe("true");
  expect(met("A number")).toBe("true");
  expect(met("An upper-case letter")).toBe("false");
  expect(met("A symbol")).toBe("false");
});

test("submitting an empty form explains the problem and focuses the first field", () => {
  render(<AuthPage mode="login" />);
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  const email = screen.getByLabelText("Email");
  expect(email.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(email);
  expect(screen.getByText("Enter your password.")).toBeTruthy();
});

test("the switch marks the open page and leads to the other one", () => {
  const navigate = vi.fn();
  render(<AuthPage mode="login" theme="green" onNavigate={navigate} />);
  expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("aria-current")).toBe("page");
  fireEvent.click(screen.getByRole("link", { name: "Create account" }));
  expect(navigate).toHaveBeenCalledWith("/register");
});
