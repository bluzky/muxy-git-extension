import { h, setText, toggle } from "@/shared/dom";
import { icon } from "@/shared/icons";

function barButton(name, title, onClick) {
  return h("button", { type: "button", class: "icon-btn icon-btn-sm", title, "aria-label": title, onclick: onClick }, name ? icon(name, 12) : null);
}

export class FindBar {
  constructor({ onSearch, onStep, onClose }) {
    this.onSearch = onSearch;
    this.caseSensitive = false;
    this.input = h("input", { class: "find-input", type: "text", placeholder: "Find in diff", spellcheck: "false", "aria-label": "Find in diff" });
    this.caseButton = barButton(null, "Match Case", () => this.toggleCase());
    this.caseButton.classList.add("find-case");
    setText(this.caseButton, "Aa");
    this.count = h("span", { class: "find-count" });
    this.prev = barButton("arrowUp", "Previous Match (⇧↩)", () => onStep(-1));
    this.next = barButton("arrowDown", "Next Match (↩)", () => onStep(1));
    this.el = h("div", { class: "find-bar", hidden: true, role: "search" }, icon("search", 12), this.input, this.caseButton, this.count, this.prev, this.next, barButton("x", "Close (Esc)", onClose));
    this.input.addEventListener("input", () => this.search());
    this.input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") onStep(event.shiftKey ? -1 : 1);
      else if (event.key === "Escape") onClose();
      else return;
      event.preventDefault();
      event.stopPropagation();
    });
  }

  get open() {
    return !this.el.hidden;
  }

  show() {
    toggle(this.el, false);
    this.input.focus();
    this.input.select();
  }

  hide() {
    toggle(this.el, true);
  }

  search() {
    this.onSearch(this.input.value, this.caseSensitive);
  }

  toggleCase() {
    this.caseSensitive = !this.caseSensitive;
    this.caseButton.classList.toggle("icon-btn-on", this.caseSensitive);
    this.caseButton.setAttribute("aria-pressed", String(this.caseSensitive));
    this.search();
    this.input.focus();
  }

  setCount(index, total, capped) {
    const empty = !this.input.value;
    setText(this.count, empty ? "" : total ? `${index + 1}/${total}${capped ? "+" : ""}` : "No results");
    this.count.classList.toggle("find-none", !empty && !total);
    this.prev.disabled = this.next.disabled = !total;
  }
}
