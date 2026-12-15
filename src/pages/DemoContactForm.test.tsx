import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DemoContactForm from "./DemoContactForm";

describe("formulaire de démonstration", () => {
  it("demande les informations essentielles et conserve la saisie", () => {
    render(<DemoContactForm />);
    const name = screen.getByLabelText("Votre nom") as HTMLInputElement;
    expect(name.required).toBe(true);
    fireEvent.change(name, { target: { value: "Aline" } });
    fireEvent.change(screen.getByLabelText("Ville"), { target: { value: "Pointe-Noire" } });
    expect(name.value).toBe("Aline");
    expect((screen.getByLabelText("Ville") as HTMLInputElement).value).toBe("Pointe-Noire");
    expect(screen.getByRole("button", { name: "Continuer sur WhatsApp" })).toBeTruthy();
  });
});
