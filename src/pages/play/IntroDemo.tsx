/** About three seconds of looping-once pixel animation: a word tile slides into its slot and a check appears.
 *  Pure CSS, decorative (the caption below it is the text alternative); `still` or prefers-reduced-motion shows the end frame. */
export function IntroDemo({ caption, still }: { caption: string; still?: boolean }) {
  return (
    <figure className={`intro-demo${still ? " intro-demo--still" : ""}`}>
      <div className="intro-demo__stage" aria-hidden="true">
        <span className="intro-demo__slot" />
        <span className="intro-demo__tile" />
        <span className="intro-demo__check">✓</span>
      </div>
      <figcaption className="pb-muted pb-small">{caption}</figcaption>
    </figure>
  );
}
