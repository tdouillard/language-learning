import type { ReactElement } from "react";
import type { ItemShape } from "../../../games/types";

/* One tiny illustration per item shape. Placeholder glyphs only (A, B, C, numbers, marks): the art shows how a game
   is played, never what it teaches, so it works in every language. All decorative; the how-to sentence is the text. */

type Kind = "ok" | "bad";

function Badge({ kind }: { kind: Kind }) {
  return <span className={`howto-mark howto-mark--${kind}`}>{kind === "ok" ? "✓" : "✗"}</span>;
}

function Tile({ label, mark, mover, wide }: { label: string; mark?: Kind; mover?: boolean; wide?: boolean }) {
  const cls = ["howto-tile", mover && "howto-mover", wide && "howto-tile--wide"].filter(Boolean).join(" ");
  return (
    <span className={cls}>
      {label}
      {mark && <Badge kind={mark} />}
    </span>
  );
}

function Panel({ bad }: { bad?: boolean }) {
  return (
    <span className={bad ? "howto-panel howto-panel--bad" : "howto-panel"}>
      <span className="howto-face" />
      <span className="howto-plate" />
      {bad && <Badge kind="bad" />}
    </span>
  );
}

/* pair: two cards joined by a line. */
function Pair() {
  return (
    <div className="howto-row">
      <Tile label="A" />
      <span className="howto-link" />
      <Tile label="B" mover />
    </div>
  );
}

/* choice: a prompt tile above three options; one is ticked. */
function Choice() {
  return (
    <div className="howto-col">
      <Tile label="A" wide />
      <div className="howto-row">
        <Tile label="B" />
        <Tile label="C" mark="ok" />
        <Tile label="D" />
      </div>
    </div>
  );
}

/* cloze: a sentence with a gap; the missing piece slides in. */
function Cloze() {
  return (
    <div className="howto-row">
      <Tile label="A" />
      <span className="howto-gap">
        <Tile label="B" mover />
      </span>
      <Tile label="C" />
    </div>
  );
}

/* sequence: three numbered slots filled in order. */
function Sequence() {
  return (
    <div className="howto-row howto-stagger">
      {["A", "B", "C"].map((label, i) => (
        <span key={label} className="howto-slot">
          <span className="howto-slot__no">{i + 1}</span>
          <Tile label={label} mover />
        </span>
      ))}
    </div>
  );
}

/* categorize: an item drops into one of two bins. */
function Categorize() {
  return (
    <div className="howto-col">
      <Tile label="A" mover />
      <div className="howto-row">
        <span className="howto-bin">B</span>
        <span className="howto-bin">C</span>
      </div>
    </div>
  );
}

/* listen-choose: a sound plays (the note) and the matching card is picked. */
function ListenChoose() {
  return (
    <div className="howto-col">
      <span className="howto-speaker" aria-hidden="true">♪</span>
      <div className="howto-row">
        <Tile label="A" />
        <Tile label="B" mark="ok" />
        <Tile label="C" />
      </div>
    </div>
  );
}

/* spell: letter tiles drop in one after another. */
function Spell() {
  return (
    <div className="howto-row howto-stagger">
      <Tile label="A" mover />
      <Tile label="B" mover />
      <Tile label="C" mover />
    </div>
  );
}

/* error-spot: three suspects, one marked wrong. */
function ErrorSpot() {
  return (
    <div className="howto-row">
      <Panel />
      <Panel bad />
      <Panel />
    </div>
  );
}

/* form-build: a piece snaps onto its partner. */
function FormBuild() {
  return (
    <div className="howto-row">
      <Tile label="A" />
      <Tile label="B" mover />
      <Badge kind="ok" />
    </div>
  );
}

/** Shape -> illustration. Typed on ItemShape, so a new shape cannot ship without its art. */
export const SHAPE_ART: Record<ItemShape, () => ReactElement> = {
  pair: Pair,
  choice: Choice,
  cloze: Cloze,
  sequence: Sequence,
  categorize: Categorize,
  "form-build": FormBuild,
  "listen-choose": ListenChoose,
  spell: Spell,
  "error-spot": ErrorSpot,
};
