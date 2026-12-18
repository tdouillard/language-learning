import { useEffect, useMemo, useRef, useState } from "react";
import type { Translator } from "../content/types";
import type { UiLang } from "../i18n";
import { TRANSLATOR_CONFIG } from "../translator/config";
import { CancelledError, TranslatorClient, createBrowserWorker, type Progress, type WorkerLike } from "../translator/client";
import { noopAddWord, noopLookup, type AddWordFn, type LookupFn, type LookupResult } from "../translator/lookup";
import { languagesOf, planRoute, targetsFrom } from "../translator/pivot";
import { approxDownloadMb, hasConsent, loadRegistry, saveConsent } from "../translator/registry";
import { tr } from "../translator/strings";
import { tokenize } from "../translator/tokenize";
import { WordSheet } from "../translator/WordSheet";
import "../translator/translator.css";

export interface TranslatorViewProps {
  lang: UiLang;
  /** Active course: what the learner reads/writes (target) and speaks (source). */
  defaultSource?: string;
  defaultTarget?: string;
  /** Course lexicon lookup per language code; no-op until the data layer provides one. */
  lookup?: LookupFn;
  onAddWord?: AddWordFn;
  /** Injection points for tests. */
  registry?: Translator | null;
  createWorker?: () => WorkerLike;
}

type Phase = "idle" | "consent" | "working" | "done" | "error";

const langName = (code: string, ui: UiLang) => new Intl.DisplayNames([ui], { type: "language" }).of(code) ?? code;

export function TranslatorView({
  lang, defaultSource, defaultTarget, lookup = noopLookup, onAddWord = noopAddWord, registry: injected, createWorker = createBrowserWorker,
}: TranslatorViewProps) {
  const [registry, setRegistry] = useState<Translator | null | undefined>(injected);
  const [src, setSrc] = useState(defaultSource ?? "en");
  const [tgt, setTgt] = useState(defaultTarget ?? "de");
  const [text, setText] = useState("");
  const [output, setOutput] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [copied, setCopied] = useState(false);
  const [picked, setPicked] = useState<{ word: string; entry: LookupResult | null } | null>(null);
  const client = useRef<TranslatorClient | null>(null);
  client.current ??= new TranslatorClient(createWorker);

  useEffect(() => {
    if (injected !== undefined) return;
    void loadRegistry().then(setRegistry, () => setRegistry(null));
  }, [injected]);
  useEffect(() => () => client.current?.dispose(), []);

  const langs = useMemo(() => (registry ? languagesOf(registry) : []), [registry]);
  const targets = useMemo(() => (registry ? targetsFrom(registry, src) : []), [registry, src]);
  const route = registry ? planRoute(registry, src, tgt) : null;
  const tokens = useMemo(() => tokenize(output), [output]);

  async function run() {
    if (!route?.ok) return;
    setPhase("working");
    setProgress(null);
    setPicked(null);
    try {
      setOutput(await client.current!.translate(route.hops, text.trim(), setProgress));
      setPhase("done");
    } catch (err) {
      setPhase(err instanceof CancelledError ? "idle" : "error");
    }
  }
  function start() {
    if (!hasConsent()) setPhase("consent");
    else void run();
  }
  function accept() {
    saveConsent();
    void run();
  }
  function cancel() {
    client.current?.cancel();
    setPhase("idle");
  }
  function pick(word: string) {
    setPicked({ word, entry: lookup(word, tgt) });
  }
  async function copy() {
    await navigator.clipboard?.writeText(output);
    setCopied(true);
  }
  function swap() {
    setSrc(tgt);
    setTgt(src);
    setOutput("");
    setPhase("idle");
  }

  if (registry === undefined) return <p className="pb-muted">{tr("loading", lang)}</p>;
  if (registry === null) return <p className="pb-alert pb-alert--warn">{tr("unavailable", lang)}</p>;

  const pct = progress && progress.total > 0 ? Math.round((progress.loaded / progress.total) * 100) : 0;
  const busy = phase === "working" || phase === "consent";
  return (
    <section className="tr">
      <h1 className="pb-view__title">{tr("title", lang)}</h1>
      <div className="tr__langs">
        <label className="pb-field">
          <span className="pb-label">{tr("from", lang)}</span>
          <select
            className="pb-input"
            value={src}
            onChange={(e) => {
              setSrc(e.target.value);
              if (registry && !planRoute(registry, e.target.value, tgt).ok) setTgt(targetsFrom(registry, e.target.value)[0] ?? tgt);
            }}
          >
            {langs.map((c) => <option key={c} value={c}>{langName(c, lang)}</option>)}
          </select>
        </label>
        <button type="button" className="pb-btn pb-btn--ghost tr__swap" onClick={swap} aria-label={tr("swap", lang)} disabled={!registry || !planRoute(registry, tgt, src).ok}>⇄</button>
        <label className="pb-field">
          <span className="pb-label">{tr("to", lang)}</span>
          <select className="pb-input" value={tgt} onChange={(e) => setTgt(e.target.value)}>
            {targets.map((c) => <option key={c} value={c}>{langName(c, lang)}</option>)}
          </select>
        </label>
      </div>
      <label className="pb-field">
        <span className="pb-label">{tr("input", lang)}</span>
        <textarea className="pb-input" value={text} maxLength={TRANSLATOR_CONFIG.maxInputChars} onChange={(e) => setText(e.target.value)} />
      </label>
      {route?.ok && route.hops.length > 1 ? <p className="pb-muted">{tr("viaPivot", lang, { pivot: langName(route.hops[0].tgt, lang) })}</p> : null}

      {phase === "consent" && route?.ok ? (
        <div className="pb-alert pb-alert--info" role="alertdialog" aria-label={tr("consentTitle", lang)}>
          <p>{tr("consentBody", lang, { mb: approxDownloadMb(route.hops) })}</p>
          <div className="pb-btn-row">
            <button type="button" className="pb-btn pb-btn--primary" onClick={accept}>{tr("consentAccept", lang)}</button>
            <button type="button" className="pb-btn pb-btn--ghost" onClick={() => setPhase("idle")}>{tr("cancel", lang)}</button>
          </div>
        </div>
      ) : null}

      {phase === "working" ? (
        <div>
          <p>{progress ? tr("downloading", lang, { hop: progress.hop + 1, hops: progress.hops, pct }) : tr("translating", lang)}</p>
          <progress value={pct} max={100} aria-label={tr("translating", lang)} />
          <button type="button" className="pb-btn pb-btn--ghost" onClick={cancel}>{tr("cancel", lang)}</button>
        </div>
      ) : (
        <button type="button" className="pb-btn pb-btn--primary pb-btn--lg" onClick={start} disabled={busy || !text.trim() || !route?.ok}>
          {tr("translate", lang)}
        </button>
      )}
      {phase === "error" ? <p className="pb-alert pb-alert--bad" role="alert">{tr("error", lang)}</p> : null}

      {phase === "done" && output ? (
        <div className="pb-card pb-card--pad">
          <p className="tr__out" lang={tgt}>
            {tokens.map((tk, i) =>
              tk.word ? (
                <button key={i} type="button" className="tr__word" aria-expanded={picked?.word === tk.text} onClick={() => pick(tk.text)}>{tk.text}</button>
              ) : (
                <span key={i}>{tk.text}</span>
              ),
            )}
          </p>
          <button type="button" className="pb-btn pb-btn--ghost" onClick={() => void copy()}>{copied ? tr("copied", lang) : tr("copy", lang)}</button>
          <p className="pb-muted">{tr("tapHint", lang)}</p>
        </div>
      ) : null}
      {picked ? <WordSheet word={picked.word} lang={tgt} ui={lang} entry={picked.entry} onAddWord={onAddWord} onClose={() => setPicked(null)} /> : null}

      <p className="pb-muted tr__attr">
        {tr("attribution", lang)} <a href={TRANSLATOR_CONFIG.attributionUrl} target="_blank" rel="noreferrer">Helsinki-NLP</a> ·{" "}
        <a href={TRANSLATOR_CONFIG.licenceUrl} target="_blank" rel="noreferrer">CC-BY-4.0</a> · {tr("offline", lang)}
      </p>
    </section>
  );
}

