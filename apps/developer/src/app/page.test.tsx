import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "./page";

test("개발자 포털이라고 알려준다", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { name: "Uranus School 개발자" })).toBeDefined();
});
