import { useId, type ReactNode } from "react";
import { t, type UiLang } from "../../i18n";

interface FlagSwitchProps {
  label: string;
  checked: boolean;
  lang: UiLang;
  onChange: (next: boolean) => void;
  /** Extra line under the label (state of the game, why it is hidden…). */
  note?: ReactNode;
  /** Stable hook for tests and styling. */
  flagId: string;
}

/** A labelled switch. The state is also written out ("On"/"Off"), so it never relies on colour alone. */
export function FlagSwitch({ label, checked, lang, onChange, note, flagId }: FlagSwitchProps) {
  const labelId = useId();
  return (
    <li className="admin-row" data-flag={flagId}>
      <div className="admin-row__text">
        <span id={labelId} className="admin-row__label">{label}</span>
        {note && <span className="pb-muted pb-small">{note}</span>}
      </div>
      <span className="pb-tag pb-tag--flat admin-row__state">{checked ? `✓ ${t("admin.on", lang)}` : `✗ ${t("admin.off", lang)}`}</span>
      <button
        type="button"
        role="switch"
        className="pb-switch admin-row__switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        onClick={() => onChange(!checked)}
      />
    </li>
  );
}
