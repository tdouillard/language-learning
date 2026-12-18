import fs from "node:fs";
import path from "node:path";

/* `content:new-language <code>`: a minimal, valid language folder. Pure content; no engine change needed. */

function displayName(code: string, locale: string): string {
  return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
}

export function scaffoldLanguage(contentDir: string, code: string): string {
  if (!/^[a-z]{2,3}$/.test(code)) throw new Error(`Invalid language code '${code}' (expected 2-3 lowercase letters)`);
  const dir = path.join(contentDir, "languages", code);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  const names = ["en", "fr", "de", "nl"].map((l) => `${l}: ${JSON.stringify(displayName(code, l))}`).join(", ");
  const files: Record<string, string> = {
    "language.yaml": `code: ${code}
name: { ${names} }
script: latin
# Declare only the grammatical features this language has. Lexemes may only use keys/values declared here.
features:
  number: { values: [sg, pl], appliesTo: [noun, verb] }
  # gender: { values: [m, f, n], appliesTo: [noun], display: article }
articles: {}
wordOrder: { main: SVO, subordinate: SVO }
tts: {}   # piperVoice: <voice id>, e.g. xx_XX-name-medium
`,
    "lexicon/basics.yaml": `# - concept: food.apple
#   lemma: ...
#   features: { number: sg }
#   forms: { pl: ... }
#   audio: auto
[]
`,
    "grammar/basics.yaml": `# - id: ${code}.example
#   cefr: A1
#   skill: gender
#   explain: { en: "..." }   # fr/de/nl optional (warning when missing)
#   generators: [{ shape: choice, source: { pos: noun } }]
[]
`,
    "curriculum.yaml": `units: []
# units:
#   - id: ${code}.u1
#     cefr: A1
#     title: { en: "First words" }
#     lessons:
#       - { id: ${code}.u1.l1, concepts: [food.apple], grammar: [], unlock: { after: null } }
`,
  };
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text);
  }
  return dir;
}
