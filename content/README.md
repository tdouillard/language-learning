# Content

YAML-only course data. The engine never hard-codes language features; everything is declared here.

```
content/
  concepts/*.yaml                    language-agnostic meanings (id, pos, tags, cefr, image)
  languages/<code>/
    language.yaml                    name, script, features, articles, wordOrder, tts
    lexicon/*.yaml                   lexemes: concept -> lemma, features, forms, audio, examples
    grammar/*.yaml                   grammar points: localized explain + generators
    curriculum.yaml                  units -> lessons (concept lists or selectors)
```

## Adding a language
1. `npm run content:new-language <code>` (or copy `languages/en/`).
2. Declare its features in `language.yaml` (only features that language has).
3. Add lexemes for each concept, grammar points, and a curriculum.
4. `npm run content:audio <code>` then `npm run content:validate`.

Rules: every lexeme concept must exist, every feature key/value must be declared in `language.yaml`, and every curriculum reference must resolve. Explanations are given in en/fr/de/nl (en is the fallback).
