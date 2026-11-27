import type { FocusEvent, FormEvent } from "react";

type ValidatableElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function onFieldInvalid(e: FormEvent<ValidatableElement>): void {
  e.currentTarget.classList.add("user-invalid-fallback");
}

export function onFieldBlur(e: FocusEvent<ValidatableElement>): void {
  const el = e.currentTarget;
  if (el.value.length > 0 && !el.validity.valid) {
    el.classList.add("user-invalid-fallback");
  }
}

export function onFieldInput(e: FormEvent<ValidatableElement>): void {
  const el = e.currentTarget;
  if (el.validity.valid) {
    el.classList.remove("user-invalid-fallback");
  }
}

export function validateAdminForm(form: HTMLFormElement): boolean {
  if (form.checkValidity()) return true;
  form.querySelectorAll<ValidatableElement>("input, select, textarea").forEach((el) => {
    if (!el.validity.valid) {
      el.classList.add("user-invalid-fallback");
    }
  });
  form.reportValidity();
  return false;
}
