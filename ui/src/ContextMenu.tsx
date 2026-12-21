// A small context menu: fixed at the pointer (kept inside the window), driven by
// mouse or keys (↑/↓, Enter, Esc). While open it takes every key, so the app's
// single-key shortcuts don't fire underneath it.
import { createSignal, For, Match, onCleanup, onMount, Switch } from "solid-js";

export type MenuEntry =
  | { kind: "head"; title: string; sub?: string }
  | { kind: "label"; label: string }
  | { kind: "sep" }
  | {
      kind: "item";
      label: string;
      /** Right-aligned detail: a count or a key. */
      hint?: string;
      /** Radio-style mark; items of a group without one get an empty slot. */
      checked?: boolean;
      disabled?: boolean;
      title?: string;
      run: () => void;
    };

export default function ContextMenu(props: { x: number; y: number; entries: MenuEntry[]; onClose: () => void }) {
  let el!: HTMLDivElement;
  const [pos, setPos] = createSignal({ left: props.x, top: props.y });
  const [active, setActive] = createSignal(-1);
  const items = () => props.entries.map((e, i) => (e.kind === "item" && !e.disabled ? i : -1)).filter((i) => i >= 0);

  const run = (i: number) => {
    const e = props.entries[i];
    if (e?.kind !== "item" || e.disabled) return;
    props.onClose();
    e.run();
  };
  const step = (d: number) => {
    const xs = items();
    if (!xs.length) return;
    const at = xs.indexOf(active());
    setActive(xs[at < 0 ? (d > 0 ? 0 : xs.length - 1) : (at + d + xs.length) % xs.length]);
  };

  const onKey = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape" || e.key === "Tab") props.onClose();
    else if (e.key === "ArrowDown") step(1);
    else if (e.key === "ArrowUp") step(-1);
    else if (e.key === "Home") setActive(items()[0] ?? -1);
    else if (e.key === "End") setActive(items().at(-1) ?? -1);
    else if (e.key === "Enter" || e.key === " ") run(active());
  };
  const onDown = (e: PointerEvent) => !el.contains(e.target as Node) && props.onClose();
  const close = () => props.onClose();

  onMount(() => {
    // Keep the whole menu on screen: flip up / left when it would overflow.
    const r = el.getBoundingClientRect();
    const left = props.x + r.width > innerWidth - 6 ? Math.max(6, props.x - r.width) : props.x;
    const top = props.y + r.height > innerHeight - 6 ? Math.max(6, props.y - r.height) : props.y;
    setPos({ left, top });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    document.addEventListener("scroll", close, true);
    onCleanup(() => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
      document.removeEventListener("scroll", close, true);
    });
  });

  return (
    <div
      ref={el}
      class="menu"
      role="menu"
      style={{ left: `${pos().left}px`, top: `${pos().top}px` }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerLeave={() => setActive(-1)}
    >
      <For each={props.entries}>
        {(e, i) => (
          <Switch>
            <Match when={e.kind === "head" && e}>
              {(h) => (
                <div class="menu-head">
                  <span class="menu-title mono">{h().title}</span>
                  {h().sub && <span class="dim">{h().sub}</span>}
                </div>
              )}
            </Match>
            <Match when={e.kind === "label" && e}>{(l) => <div class="menu-label">{l().label}</div>}</Match>
            <Match when={e.kind === "sep"}>
              <div class="menu-sep" role="separator" />
            </Match>
            <Match when={e.kind === "item" && e}>
              {(it) => (
                <div
                  class="menu-item"
                  role={it().checked != null ? "menuitemradio" : "menuitem"}
                  aria-checked={it().checked}
                  aria-disabled={it().disabled}
                  classList={{ active: active() === i(), disabled: it().disabled }}
                  title={it().title}
                  onPointerMove={() => !it().disabled && setActive(i())}
                  onClick={() => run(i())}
                >
                  <span class="menu-check">{it().checked ? "✓" : ""}</span>
                  <span class="menu-text">{it().label}</span>
                  <span class="menu-hint mono">{it().hint ?? ""}</span>
                </div>
              )}
            </Match>
          </Switch>
        )}
      </For>
    </div>
  );
}
