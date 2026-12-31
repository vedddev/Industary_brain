import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import ThemePicker, { ThemeButton } from "../components/ThemePicker";
import { applyTheme, savedTheme, saveTheme, THEMES } from "../utils/theme";

afterEach(() => { cleanup(); localStorage.clear(); });

test("a theme is remembered, and an unknown one falls back to the first", () => {
  expect(savedTheme()).toBe("green");
  saveTheme("control");
  expect(savedTheme()).toBe("control");
  saveTheme("gone");
  expect(savedTheme()).toBe("green");
});

test("applying a theme colours the page and the phone's status bar", () => {
  document.head.innerHTML = '<meta name="theme-color" content="">';
  applyTheme("safety");
  expect(document.documentElement.dataset.theme).toBe("safety");
  expect(document.querySelector("meta").content).toBe("#FCF9F6");
});

test("every theme can be chosen, and the button goes round all of them", () => {
  const onChange = vi.fn();
  render(<ThemePicker theme="green" onChange={onChange} />);
  expect(screen.getByRole("radio", { name: "Green" }).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
  expect(onChange).toHaveBeenCalledWith("control");
  cleanup();
  render(<ThemeButton theme={THEMES.at(-1).id} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Change theme to Green" }));
  expect(onChange).toHaveBeenLastCalledWith("green");
});

test("each theme's status bar colour is its page colour", () => {
  const css = readFileSync("src/assets/styles/theme.css", "utf8");
  for (const { id, page } of THEMES) {
    const block = css.split(id === "green" ? ":root {" : `[data-theme="${id}"] {`)[1].split("}")[0];
    expect(block).toContain(`--color-background: ${page};`);
  }
});
