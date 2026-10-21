# Domain Docs

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root — domain glossary, tag taxonomy, user roles
- **`docs/adr/`** — read ADRs that touch the area you're about to work in

If these files don't exist, proceed silently.

## File structure

Single-context repo:

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-tech-stack.md
│   ├── 0002-auth-model.md
│   └── 0003-v1-scope.md
└── src/
```

## Use the glossary's vocabulary

When naming things (issues, refactor proposals, test names), use terms as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding.
