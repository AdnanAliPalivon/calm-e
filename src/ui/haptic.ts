/**
 * A light tap you can feel. Android browsers take navigator.vibrate. Safari on
 * iPhone ignores that, but since iOS 18 it plays the system haptic when a
 * switch-style checkbox is toggled, so a hidden one is toggled instead.
 */
let label: HTMLLabelElement | null = null;
export function haptic(pattern: number | number[] = 8) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function" && navigator.vibrate(pattern)) return;
  if (typeof document === "undefined") return;
  if (!label) {
    label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-10px;top:0";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
  }
  label.click();
}
