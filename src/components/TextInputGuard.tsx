"use client";

import { useEffect } from "react";

const TEXT_TYPES = new Set(["", "text", "search", "tel", "url", "password"]);

function isTextField(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (target instanceof HTMLTextAreaElement) return !target.readOnly && !target.disabled;
  if (!(target instanceof HTMLInputElement) || target.readOnly || target.disabled) return false;
  if (!TEXT_TYPES.has(target.type)) return false;
  if (target.maxLength > 0 && target.maxLength <= 2) return false;
  if (target.inputMode === "numeric" || target.inputMode === "decimal") return false;
  return true;
}

function writeValue(el: HTMLInputElement | HTMLTextAreaElement, next: string, caret: number) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, next);
  el.setSelectionRange(caret, caret);
  el.dispatchEvent(new InputEvent("input", { bubbles: true, data: " ", inputType: "insertText" }));
}

export function TextInputGuard() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== " " || event.ctrlKey || event.altKey || event.metaKey) return;
      const el = event.target;
      if (!isTextField(el)) return;
      const before = el.value;
      const start = el.selectionStart ?? before.length;
      const end = el.selectionEnd ?? start;
      const expected = `${before.slice(0, start)} ${before.slice(end)}`;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (document.activeElement !== el) return;
          if (el.value === expected) return;
          const caret = el.selectionStart ?? el.value.length;
          if (el.value[caret - 1] === " ") return;
          writeValue(el, `${el.value.slice(0, caret)} ${el.value.slice(caret)}`, caret + 1);
        });
      });
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return null;
}
