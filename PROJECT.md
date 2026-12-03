# eslint-plugin-faf — Project Specificities

Internal codebase architecture, conventions, testing, and verification gates. Complements `AGENTS.md` (FAF rules) and `faf.config.ts` (repository Declarations); see `README.md` for consumer usage and `CONTRIBUTING.md` for Git, pull request, and release workflow.

## 1. Product Contract and Runtime Boundaries

- **Normative References**: Diagnostic `normativeReference` strings in `OUTCOME_CATALOG` cite upstream [`FAF.md`](https://github.com/morriconeluca/fractal-architecture-framework/blob/main/FAF.md) sections, which differ from condensed `AGENTS.md` numbering.
- **Entry and Scope Boundaries**: `src/main.ts` is the sole package entry (reads `name` and `version` from `package.json`, default-exports the plugin with `meta`, `rules.conformity`, and `configs.recommended`, and re-exports `TFAF*` types). Do not add a CLI, programmatic API, rule options, warning tier, or autofix.
- **Synchronous Execution**: ESLint ignores deferred `context.report()` calls. Keep `faf/conformity` synchronous end-to-end: sync `node:fs`, `oxc-parser` `parseSync`, sync `oxc-resolver`, and worker-thread `Atomics.wait` for `faf.config.ts` evaluation.
- **Runtime Dependencies**: Only `oxc-parser`, `oxc-resolver`, and `zod` (v4). Use Zod at untyped external boundaries (`faf.config.ts` payload, `package.json`, rule `settings`, worker messages, deserialized cache payloads). `TFAFConfig` is hand-written (not `z.infer`), aligned with `validateConfigFormat` (`TResult<TFAFConfig>`), and verified in `test/types/`.

## 2. Verification Pipeline and State

- **Orchestration** _(`src/_rules/conformity/`)_: `conformity` (`conformity.rule.ts` + `conformity.util.ts`) runs `discoverConfig` -> `session` lookup -> `resolveDeclarations` -> `buildInventory` -> `validateDeclarationReferences` -> `classifyTaxonomy` -> `deriveHorizontalHierarchies` -> `derivePublicSurface` -> `collectModules` -> `buildDependencyGraph` -> `deriveExternalCrossings` -> `_norms/*` -> `anchorOutcomes` -> `session` save.
- **Independence and Failure Mode**: `conformity` composes `_stages/*`, `_norms/*`, and `_stores/session` directly without wrapper Fragments; stages and norms never import one another, and each `_norms/` Fragment is named after the FAF prescription it checks. Blocking defects in `discoverConfig` report immediately; blocking defects in `resolveDeclarations`, `buildInventory`, or `validateDeclarationReferences` skip downstream stages and norms directly to `anchorOutcomes` and `session` save; otherwise all stages and `_norms/*` accumulate outcomes.
- **Outcomes and Anchoring**: Build every diagnostic through `createOutcome` (family-specific typed constructors over `OUTCOME_CATALOG`); `anchorOutcomes` deterministically maps each outcome to one lintable file path.
- **State and Caching**: `conformity/_stores/session` memoizes anchored outcomes per `faf.config.ts` using file/origin fingerprints (`faf.config.ts`, its local imports, `package.json`, external files, tree origins) and `context.sourceCode.text` overlays. `collect-modules/_stores/module-record-store` persists content-addressed `Module Record` entries (`node:v8` serialization) under `node_modules/.cache/eslint-plugin-faf`.

## 3. Roles, Purity, and Placement

- **Role Responsibilities** _(Ranks, Category forms, and Symbol multiplicity are declared in `faf.config.ts`)_:
  - `constant`: static literals and patterns.
  - `schema`: Zod validation schemas.
  - `type`: static type declarations.
  - `config` / `mock`: `config` for immutable domain tables/catalogs; `mock` for synthetic in-memory test data.
  - `util`: domain helpers (pure functions, plus synchronous host I/O in `HOST_IO_BOUNDARY_FILES`).
  - `norm` / `stage` / `store` / `rule`: `norm` for pure FAF norm checks `(model) => outcomes`; `stage` for pipeline stages under `conformity/_stages/`; `store` for modules encapsulating mutable in-memory state in closures (`session`, `module-record-store`); `rule` for ESLint `{ meta, create }` rules (`conformity`).
- **Host I/O Boundary Isolation**: In `src/**/*.ts` (excluding `*.spec.ts`), `child_process` is forbidden everywhere, and `fs`, `worker_threads`, `oxc-resolver`, and `process` are forbidden outside `HOST_IO_BOUNDARY_FILES` in `eslint.config.ts`. Every listed boundary file must exist, use a restricted host effect (`test/tooling/role-purity.test.ts`), and translate external exceptions into `TResult` / `TOutcome`.
- **Placement and Boundaries**:
  - Place and promote production units by production consumers (`*.spec.ts` excluded).
  - Every file in `src/` excluding `*.spec.ts` and `*.mock.ts` must be reachable from `src/main.ts` (`dependency-cruiser`).
  - Code outside `src/` (`test/`, `bench/`, `scripts/`, root configs) imports the plugin only via `src/main.ts` — never internal `src/` modules or `dist/`.

## 4. Coding, Type, and Comment Conventions

- **Language**: English across codebase files (identifiers, diagnostics, JSDoc, tests, docs), preserving exact FAF terminology.
- **Type System (`tsconfig.json` + ESLint)**:
  - `type` aliases only (`interface` is forbidden), named in `PascalCase` with a `T` prefix (e.g., `TOutcome`); imported third-party types keep their original names.
  - Explicit module boundary types.
  - `erasableSyntaxOnly`, `verbatimModuleSyntax`, and `NodeNext`: no `enum` or `namespace`, `import type` / `export type`, and explicit `.js` extensions on relative imports.
  - Type assertions are forbidden (`assertionStyle: 'never'`); `as const` and `satisfies` are permitted.
  - Strict boolean expressions (no implicit string, number, or nullable-object coercion), exhaustive `switch`, `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature`, and `@typescript-eslint/no-unnecessary-condition` (`checkTypePredicates: true`).
  - **`repository/no-unknown-parameters`**: forbids `unknown` in function parameter annotations under `src/` (excluding `*.spec.ts`) except (1) on parameter `p` with explicit return predicate `p is T` or `asserts p is T`, or (2) in `*.schema.ts`, or in `*.util.ts` value-importing `/_schemas/` or `*.schema.js`.
  - **`repository/no-decided-assertion`**: forbids `assertInvariant(typeof x === '...')` when static operand types already decide the check.
- **Functional Style, Immutability, and Limits**:
  - `class`, `this`, and `throw` are forbidden across the repository, except `throw` inside `assert-invariant.util.ts` (`src/_rules/conformity/_conformity@shared/_utils/assert-invariant/`) for broken internal invariants. Model expected failures as `TResult` / `TOutcome` values.
  - Reserve module-level IIFEs (`(() => { ... })()`) for stateful `*.store.ts` modules; never wrap stateless modules in an IIFE.
  - Keep boundary types, properties, arrays, Maps, and Sets `readonly`, and never mutate function parameters; local mutation is allowed only on structures allocated inside the executing function.
  - Structural limits: cyclomatic complexity `<= 10`, cognitive complexity `<= 15`, boolean expression complexity `<= 3`, control-flow nesting `<= 3`, parenthesized arrow parameters, no wildcard imports (`import * as`), `eslint-plugin-perfectionist` natural sorting, and `kebab-case` ASCII file/directory segments (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).
- **Comments and `*.type.ts` (`repository/comment-policy` + `jsdoc/*`)**:
  - In `.ts` and `.js` files, all comments, ESLint disable comments, `@ts-*` directives, triple-slash directives, and shebangs are forbidden, except JSDoc blocks (`/** ... */`) in `*.type.ts`.
  - `*.type.ts` files forbid runtime constructs and value imports, and require informative JSDoc blocks (no type annotations in tags; allowed tags: `@default`, `@example`) on every `type` alias and property signature.

## 5. Testing Discipline

- **Fragment Specs**: Every Fragment under `src/` requires a sibling `<name>.spec.ts` testing only that Fragment without retesting Sub-Fragments.
- **In-Memory vs. Disk Fixtures**:
  - Specs for pure Fragments use in-memory inputs (`_mocks` or inline data) with no filesystem or process I/O.
  - Specs exercising host I/O, `conformity`, and disk-based suites in `test/` use real temporary directories via `fs-fixture` or `os.tmpdir()` (no `memfs` / `mock-fs`; no custom wrappers around `fs-fixture`), except `test/tooling/` suites linting against this repository's `eslint.config.ts`, which place temporary files under `tsconfig.json`-included paths (`.cache/test-fixtures/` or `src/`) for `projectService` and glob matching.
  - Acceptance suites use `test/support/acceptance-project.ts` (`createProject`, `warmupESLint`, `lintScenario`, `expectScenario`, `lintProject`).
- **Non-Tautological Assertions (`repository/no-tautological-assertion`)**: In `*.spec.ts` and `*.test.ts`, `expect` / `expect.soft` subjects that execute no code (`CallExpression`, `NewExpression`, `AwaitExpression`, `TaggedTemplateExpression`) and resolve solely to `*.constant.js` or `*.config.js` imports (directly or via `const` bindings) are forbidden; assert observable outputs against literal expected values.

## 6. Quality Gates and Commands

Never weaken or bypass any gate or threshold; `npm run ci` runs gates 1–5 in order:

1. **`gate:1`**: `prettier --check` + `tsc --noEmit`.
2. **`gate:2`**: `eslint .` (including self-hosted `faf/conformity` and repository/type-checked rules).
3. **`gate:3`**: `vitest run --coverage` (`>= 95%` lines and `>= 90%` branches per file on `src/**/*.ts`, excluding `*.mock.ts`, `*.spec.ts`, `*.type.ts`), including `test/fitness/dependency-graph.test.ts`.
4. **`gate:4:diff`** (`npm run gate:4:diff [-- <base>]`): Stryker diff mutation on touched `src/` directories (`>= 80%` per file; `*.config.ts`, `*.constant.ts`, `*.mock.ts`, `*.spec.ts`, `*.type.ts`, and `index.ts` excluded; `*.schema.ts` included). Base resolution: CLI arg -> `FAF_DIFF_BASE` -> `main`.
5. **`gate:5`**: `tsup && publint --strict && attw -q --pack .`.

- **Workflow Commands**:
  - `npm run check [-- <base>]`: fast loop (`tsc --noEmit` -> `eslint` on changed `.ts` files -> `test/fitness` -> `vitest related --run`; base defaults to `main`).
  - `npm run sanitize`: `eslint --fix .` + `prettier --write .`.
  - `npm run gate:4:incremental`: post-merge incremental mutation on `main` (`>= 80%` per file).
  - `npm run gate:4:force` / `npm run gate:all:force`: full forced mutation — run only on explicit user request.
