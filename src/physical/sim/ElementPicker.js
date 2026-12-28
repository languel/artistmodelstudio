import {
  isBreadboard,
  breadboardSVG,
  boardSpec,
} from "./breadboard.js";
import { searchElements } from "./elements.js";
const DEFAULT_FAVORITES = [
  "wokwi-arduino-uno",
  "wokwi-breadboard-half",
  "wokwi-resistor",
  "wokwi-led",
  "wokwi-slide-switch",
  "wokwi-potentiometer",
  "wokwi-servo",
];
const FAVORITES_KEY = "ams.circuitFavorites";
function savedFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY));
    if (Array.isArray(saved))
      return saved.filter((type) => typeof type === "string");
  } catch {}
  return [...DEFAULT_FAVORITES];
}
export class ElementPicker {
  constructor(add) {
    this.add = add;
    this.favorites = savedFavorites();
    this.dialog = document.createElement("dialog");
    this.dialog.className = "pc-picker";
    this.dialog.setAttribute("aria-label", "Add circuit element");
    this.dialog.innerHTML =
      '<header><input type="search" aria-label="Search elements" placeholder="Search elements…" autocomplete="off"><button aria-label="Close element picker" title="Close">×</button></header><div class="element-results"></div>';
    document.body.append(this.dialog);
    this.search = this.dialog.querySelector("input");
    this.results = this.dialog.querySelector(".element-results");
    this.search.oninput = () => this.render();
    this.dialog.querySelector("button").onclick = () => this.dialog.close();
    this.search.onkeydown = (e) => {
      if (["Enter", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const first = this.results.querySelector("button");
        if (e.key === "Enter") first?.click();
        else first?.focus();
      }
    };
    this.dialog.addEventListener("click", (e) => {
      if (e.target === this.dialog) {
        const r = this.dialog.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          this.dialog.close();
      }
    });
  }
  open(position = null, presets = []) {
    this.presets = presets;
    this.position = position;
    this.search.value = "";
    this.render();
    this.dialog.showModal();
    this.results.scrollTop = 0;
    this.search.focus();
  }
  render() {
    this.results.replaceChildren();
    const found = [
        ...this.presets.filter(p => p.name.toLowerCase().includes(this.search.value.trim().toLowerCase())),
        ...searchElements(this.search.value).map((info) =>
          isBreadboard(info.type) ? { ...info, group: "Breadboards" } : info,
        ),
      ],
      groups = [
        "Favorites",
        "Breadboards",
        "Custom",
        "Basic",
        "Inputs",
        "Sensors",
        "Displays",
        "Actuators",
        "Instruments",
        "Boards",
      ];
    for (const item of found) if (!groups.includes(item.group)) groups.push(item.group);
    if (!found.length) {
      const empty = document.createElement("p");
      empty.textContent = "No matching elements";
      this.results.append(empty);
      return;
    }
    for (const group of groups) {
      const items =
        group === "Favorites"
          ? this.favorites
              .map((type) => found.find((info) => info.type === type))
              .filter(Boolean)
          : found.filter((e) => e.group === group);
      if (group === "Breadboards")
        items.sort((a, b) => boardSpec(a).columns - boardSpec(b).columns);
      if (!items.length) continue;
      const heading = document.createElement("h3");
      heading.textContent = group;
      this.results.append(heading);
      for (const info of items) {
        const button = document.createElement("button");
        button.className = "element-option";
        button.setAttribute("aria-label", "Add " + info.name);
        button.title = info.modeled
          ? info.modelDescription || "Emulated"
          : "Place and wire; behavior not emulated";
        const thumb = document.createElement("span");
        thumb.className = "element-thumb";
        thumb.setAttribute("aria-hidden", "true");
        const body = document.createElement("span");
        body.className = "thumb-body";
        thumb.append(body);
        if (isBreadboard(info.type)) {
          thumb.innerHTML = breadboardSVG(info);
          const svg = thumb.querySelector("svg");
          svg.setAttribute("width", "44");
          svg.setAttribute("height", "40");
        } else {
          const part = document.createElement(info.type);
          for (const [key, val] of Object.entries(info.attrs || {}))
            if (key in part && !/^(on|outerHTML|innerHTML|style|src|href)/i.test(key) && typeof part[key] !== "function") part[key] = val;
          body.append(part);
          Promise.resolve(part.updateComplete).then(() => {
            if (!part.isConnected) return;
            const w = body.offsetWidth || 100,
              h = body.offsetHeight || 100;
            const scale = Math.min(44 / w, 40 / h, 1);
            body.style.transform = `scale(${scale})`;
            body.style.left = (50 - w * scale) / 2 + "px";
            body.style.top = (44 - h * scale) / 2 + "px";
          });
        }
        const name = document.createElement("span");
        name.textContent = info.name;
        const state = document.createElement("span");
        state.className = "element-model";
        state.textContent = info.modeled ? "" : "Visual only";
        state.title = button.title;
        button.append(thumb, name, state);
        button.onpointerdown = e => {
          if (e.button !== 0 || !e.isPrimary || this.position) return;
          e.preventDefault();
          this.dialog.close();
          this.add(info.type, info.attrs || {}, null, e);
        };
        // Keyboard activation and the canvas context menu already have a destination.
        button.onclick = () => {
          if (!this.dialog.open) return;
          this.dialog.close();
          this.add(info.type, info.attrs || {}, this.position);
        };
        const row = document.createElement("div");
        row.className = "element-result-row";
        const star = document.createElement("button");
        star.className = "element-favorite";
        const starred = this.favorites.includes(info.type);
        const caption =
          (starred ? "Remove " : "Add ") +
          info.name +
          (starred ? " from favorites" : " to favorites");
        star.textContent = starred ? "★" : "☆";
        star.title = caption;
        star.setAttribute("aria-label", caption);
        star.setAttribute("aria-pressed", String(starred));
        star.onclick = () => {
          const scroll = this.results.scrollTop;
          this.favorites = starred
            ? this.favorites.filter((type) => type !== info.type)
            : [...this.favorites, info.type];
          try {
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(this.favorites));
          } catch {}
          this.render();
          this.results.scrollTop = scroll;
          const replacement = [
            ...this.results.querySelectorAll(".element-favorite"),
          ].find((el) => el.dataset.type === info.type);
          replacement?.focus({ preventScroll: true });
        };
        star.dataset.type = info.type;
        row.append(button, star);
        this.results.append(row);
      }
    }
  }
}
