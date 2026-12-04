# eslint-plugin-faf

## 0.11.1

### Patch Changes

- 51efe3a: Harden FAF specification fidelity across declaration loading and validation, module and stylesheet extraction, architectural norms, and live session invalidation:

  - **Declarations, Path Aliases, and Exported Types**: Narrow `TFAFRole` to require `isCategoryNode?: true` when `implicitRoleExtensions` is defined and refine `TFAFConfig` JSDoc contracts; resolve `faf.common.aliases` directly without requiring `tsconfig.json#paths`; support nested conditional targets in `package.json#imports` while reporting invalid JSON (`configuration/invalid-package-json`) and wildcard target mismatches; harden worker `loadConfig` handling for symlinked transitive imports, `file://` URL decoding, thenable exports, and prototype-bearing records; and enforce `FAF §6.9` format and structural reference checks across `rootFragments`, `roles`, `foreignNodes`, `horizontalHierarchies`, `mimeticPathStructures`, `publicRootNodes`, and `externalDependencies`.
  - **Inventory, Taxonomy, and Module Analysis**: Canonicalize Fractal Tree origin `realpath`s and dot-origin (`"."`) Fractal Branches; exclude custom `settings.faf.configFile` from external inventory and `dependency/tree-opacity`; allow CommonJS (`module.exports` / `exports`) and TypeScript (`export =`) export assignments in `Foreign Nodes` and external files while preserving import verification; and harden AST and CSS extraction for string-literal export aliases, `export default abstract class`, `import x = require(...)`, shadowed/destructured `require`, strict UTF-8 decoding, CSS `@import`/`url()` comment and escape scanning, and specifier query/hash stripping.
  - **Architectural Norms and Live Session Store**: Fix edge cases in `dependency/acyclicity` (Root Node tier authorization and exercised inter-tree cycles), `dependency/fractal-branch-unidirectionality`, `dependency/path-alias-anchoring`, `dependency/re-entry-prohibition`, `symbol/re-export-prohibition`, `symbol/access-node-master-export`, `classification/nomenclature`, and `dependency/sub-graph-node-isolation`, and ensure the live `session` store invalidates cached outcomes on external file edits, blocked configuration transitions, and case-colliding paths.

## 0.11.0

### Minor Changes

- a9be541: Unify `publicRootNodes` reference validation across `common` and `locals` (checking existence, file kind, external-tree membership, and local scope before Root Layer origin checks) and support Logical Domains in `externalDependencies.from` and external directories in `externalDependencies.to` per FAF §7.3.

### Patch Changes

- 61af8f9: Fix a false negative in `classification/category-role` so every non-Foreign direct file (including absent-Role files and `index.ts`) inside a non-mimetic Category of Fragments or Sub-Category of Fragments is reported as a violation.
- 64ba2c9: Fix worker configuration diagnostics and documentation: emit the configuration file basename (`nodePath.basename(configPath)`) as the diagnostic `element` instead of an OS-absolute path, restrict `configuration/unresolved-relative-import` to extensionless local `ERR_MODULE_NOT_FOUND` targets (falling back to `configuration/commonjs-package-type` or `configuration/config-load-failure` for explicit-extension missing files, missing packages, and `node_modules` paths), include `roles` in standalone `TFAFConfig` examples, and document `typescript-eslint` parser setup and `externalDependencies` (`from`/`to`) semantics in `README.md`.
- 64ff18c: Fix external inventory discovery in `includeExternalTargets` so source dot-directories (such as `.storybook/`), nested artifact-named directories (such as `__test__/build/`), active ESLint file overlays, and configuration-referenced paths outside Fractal Trees are accurately indexed instead of being silently skipped or misreported as `configuration/non-existent-path`.
- 3045d18: Fix an algorithmic soundness bug in `dependency/fractal-branch-unidirectionality` by removing unsound cross-source memoization in `findBranchViolationPaths` so indirect violations from nested Fractal Branches routed through deeper outer Fractal Branch nodes are always detected.
- 730b7fe: Extract TypeScript triple-slash file reference directives (`/// <reference path="..." />`) as `typescript-reference-path` imports, preserve `#` stylesheet subpath aliases containing `/`, and match declared path aliases after CSS bare-specifier fallback in `resolveSpecifiers`.

## 0.10.0

### Minor Changes

- e3e4961: Refactor internal plugin architecture to a zero-domain-hierarchy FAF Screaming Architecture:

  - Introduce the `stage` Role (`_stages`) co-ranked at top Rank alongside `norm`, `rule`, and `store`, removing obsolete `service` and `adapter` Roles and eliminating all domain-level `horizontalHierarchies` and `horizontalHierarchyModels` from self-hosting `faf.config.ts`.
  - Dissolve procedural umbrella wrappers (`verify-project` and `prepare-project`) so `conformity` directly coordinates `_stores/session`, the 11 pipeline `_stages`, and all 23 FAF `_norms`.
  - Replace polymorphic `createOutcome` overloading with family-specific typed constructors, adopt declarative Zod schemas across untyped external boundaries, contract disproportionate micro-Fragments into Fragment Nodes, and align codebase nomenclature strictly with `FAF.md`.

## 0.9.0

### Minor Changes

- 2d01020: Align Horizontal Hierarchy configuration properties, exported TypeScript types, and diagnostic constraint names with the exact concepts defined in the FAF specification (`FAF §4`, `§6.3.4`, `§6.4.2`):

  - **Tree-wide `horizontalHierarchyModels`** (`common` or `locals`, `readonly TFAFHorizontalHierarchyModel[]`): Replaces the non-normative `subCategoryHierarchies` property (`configuration/unknown-property`) to declare tree-wide Horizontal Hierarchy models for Sub-Categories, reporting Category name collisions via `configuration/horizontal-hierarchy-model-category-conflict`.
  - **Single-parent `horizontalHierarchies`** (`locals` only, `readonly TFAFHorizontalHierarchy[]`): Orders direct-child Logical Domains actually present under a single parent Logical Domain `path`.
  - **Exported TypeScript Types**: Export `TFAFHorizontalHierarchyModel` and `TFAFHorizontalHierarchy`, removing `TFAFDomainHierarchy`.

## 0.8.0

### Minor Changes

- c9b7cfa: Redesign Horizontal Hierarchy declarations in `faf.config.ts` (`TFAFConfig`) to align with the FAF specification (`FAF §4`, `§6.3.4`, `§6.4.2`):

  - **Tree-wide `subCategoryHierarchies`** (`common` or `locals`, `readonly TFAFDomainHierarchy[]`): Replaces tree-wide `horizontalHierarchies` exclusively for Sub-Categories, requiring at least two non-empty Rank tiers (`configuration/insufficient-hierarchy-tiers`), underscore-prefixed `kebab-case` names (`configuration/invalid-sub-category-name`), and disjunction from every Category name in the `roles` catalog (`configuration/sub-category-hierarchy-category-conflict`). Instantiates solely on `Category` (including Private Categories) and `Sub-Category` parents for direct-child `Sub-Category` domains.
  - **Domain-scoped `horizontalHierarchies`** (`locals` only, `readonly TFAFHorizontalHierarchy[]` as `{ path, hierarchy }`): Replaces `localHorizontalHierarchies` (`configuration/unknown-property`), targeting a single parent Logical Domain `path` (`configuration/scope-mismatch` in `common`) with at least two non-empty Rank tiers where every declared member must physically exist as a direct child of `path` (`configuration/non-existent-path`).
  - **Exported TypeScript Types**: Export `TFAFDomainHierarchy` and `TFAFHorizontalHierarchy`, retain `TFAFHierarchy` for `TFAFRootFragment['rootNodes']`, and remove `TFAFLocalHorizontalHierarchy`.

## 0.7.0

### Minor Changes

- 0c3cc05: Rename the default configuration file from `fafconfig.ts` to `faf.config.ts` across configuration discovery, external file scanning, diagnostics, types, and documentation, and rewrite `README.md` with a complete `TFAFConfig` configuration reference.

## 0.6.2

### Patch Changes

- a3246eb: Replace internal planning codes in `OUTCOME_CATALOG` with normative `FAF` specification clause references (`FAF §1.2`, `FAF §1.2, §6.9`, `FAF §3`, `FAF §3, §6.9`, `FAF §4`, `FAF §5, §6.2.2`, `FAF §6.2.1, §6.2.2`, `FAF §6.5, §6.9`, `FAF §6.7`, `FAF §6.9`, `FAF §7.2`, `FAF §7.3`) so every `faf/conformity` diagnostic cites its governing specification section.

## 0.6.1

### Patch Changes

- 802838f: Align configuration validation, path alias resolution, external file discovery, mimetic naming, module analysis, and outcome diagnostics with the FAF specification:

  - **External Subdirectory Discovery**: Recursively discover lintable local codebase files in external subdirectories outside all Fractal Trees so unauthorized imports into non-public Tree nodes (`dependency/tree-opacity`) and Foreign Nodes (`dependency/foreign-node-isolation`) are reliably detected.
  - **Undeclared `tsconfig.json` Alias Discordance**: Detect imports resolved via `tsconfig.json` (`paths` / `baseUrl`) that are not declared in the official alias source (`common.aliases` or `package.json#imports`) and report `unverified/unresolved-import` discordance instead of bypassing `FAF §7.4` path alias anchoring.
  - **Direct Alias & External Reference Validation**: Validate that `common.aliases` values identify existing directories without wildcards, reject platform-specific backslash separators in literal configuration paths, propagate effective alias prefixes into reference validation (`configuration/external-dependency-to-alias`), and report `configuration/expected-file` when `externalDependencies.to` targets an existing directory.
  - **Mimetic Path Fragment Naming**: Enforce longest-prefix `<action>-<target>` decomposition when a Path Fragment name equals a composite action with an empty target, and resolve nested Mimetic Path Structures against their nearest Parent Category.
  - **Script Module Analysis & CommonJS Boundaries**: Distinguish local type-only exports (`export type { X }`) from value imports sharing the same identifier, and report CommonJS export assignments (`module.exports` / `exports.*`) as `unverified/unsupported-syntax`.
  - **Diagnostic Catalog & Documentation**: Align `OUTCOME_CATALOG` predicates and normative references (`FAF §4, §6.3.1`, `FAF §6.2`, `FAF §6.2.1`, `D-05`), forbid `.d.ts`/`.d.mts`/`.d.cts` in `implicitRoleExtensions`, and document the nominal `kebab-case` grammar in `README.md`.

## 0.6.0

### Minor Changes

- 422b368: # BREAKING CHANGES — Complete Rewrite (0.6.0)

  Version `0.6.0` represents a complete ground-up rewrite of `@morriconeluca/eslint-plugin-faf` around the formal Fractal Architecture Framework (FAF) specification and the `fafconfig.ts` configuration contract. Nothing from version `0.5.x` is compatible.

  ### Major Changes
  - **Single Unified Rule (`faf/conformity`)**: Replaced all legacy individual rules with a single zero-option, conjunctive architectural rule.
  - **Dedicated Architectural Configuration (`fafconfig.ts`)**: Removed `settings.faf.trees` and `faf.config.ts`. Architectural blueprints are now authored in `fafconfig.ts` implementing `TFAFConfig` with synchronous isolated worker evaluation.
  - **6 Uniform Diagnostic Families**: All diagnostics are blocking errors (`severity: 2`) categorized under `configuration`, `classification`, `symbol`, `dependency`, `acyclicity`, and `unverified`.
  - **High-Performance Parsers & Resolvers**: Native AST parsing via `oxc-parser` for TypeScript/JavaScript, dedicated CSS scanner, terminal binary asset handling, and resolution environment alignment via `oxc-resolver`.
  - **Sound In-Memory & Persistent Caching**: Replaced per-file caching (`eslint --cache` is unsupported) with deterministic whole-graph memoization and automatic cache invalidation based on filesystem fingerprinting.

## 0.5.0

### Minor Changes

- 0c6c054: Split `naming-conventions` and `no-peer-dependency` — the two rules that had accumulated most of the plugin's checks — into eleven focused rules along their real semantic boundaries, and added one previously-missing check to `no-fractal-branch-leak`. Every moved check keeps its exact behavior and error message text; only the reporting `ruleId` changes.

  This is a breaking change for anyone not using `configs.recommended` (which picks up the new rules automatically), or referencing a specific rule `id` directly (e.g. `// eslint-disable-next-line faf/<id>`, or a hand-written `rules` block).

  **`naming-conventions`** is now restricted to pure lexical checks (kebab-case, underscore prefix rules, Fractal Branch naming, single-Role-segment, Category loose-file naming). Three checks moved out of it:

  - **`logical-domain-placement`** (new): Root Fragment/Layer/Fragment/Fractal Branch topological placement — where a domain is allowed to physically sit relative to its parent.
  - **`enforce-access-node`** (existing rule, absorbs two checks): Access Node existence for a directory that should have one, and "Fragment has no Master Node".
  - **`fragment-master-node`** (new): Fragment Node name prefix, role requirement/uniqueness within a Fragment, Category/Route-imposed Master Node role, and the route terminal `<method>-<object>` naming pattern.

  **`no-peer-dependency`** is now restricted to horizontal hierarchy resolution (same-directory Fragment Node Role order, sibling directory hierarchies). Two checks moved out of it:

  - **`foreign-domain-isolation`** (new): Imports between Logical Nodes and Foreign Domains, in both directions.
  - **`root-node-dependency-direction`** (new): Dependency direction between Root Nodes via `rootFragments.rootNodes`, with no fallback to the Role scale.

  **`no-fractal-branch-leak`** gains a new check: a Fractal Branch depending on the subtree it serves — even indirectly, even on something outside a Private Category — is now reported. This is the only genuinely new behavior in this change; everything else is a move.

  `no-direct-fragment-import`, `no-private-category-leak`, and `category-mutually-exclusive` are unaffected.

  Internally, the repeated ancestor-directory traversal used by folder taxonomy and placement checks is now a single cached utility (`walkAncestors`) shared across rules, instead of being re-walked and re-classified per file per rule.

## 0.4.0

### Minor Changes

- cc9dac3: Removed an implicit role-based fallback in `no-peer-dependency` that allowed sibling directories to import each other when no horizontal hierarchy was declared for that pair, as long as their mapped Roles happened to be in a compatible order.

  This fallback was not authorized by the Law of Separation between Peers: reusing the Role scale is something an architect may choose when declaring a horizontal hierarchy, not a default the linter should infer in its absence. Sibling directories now require an explicit `localHorizontalHierarchies`/`globalHorizontalHierarchies` entry to import from one another; without one, the import is denied in both directions.

  This may surface new violations in codebases that were relying on this fallback without an explicit hierarchy declaration.

## 0.3.0

### Minor Changes

- 6ae3826: Tightened encapsulation checks around Private Categories and Fragment roots, added Master Node and Role uniqueness validation to Fragments, and added HTTP method validation for route-based Fragments.

  - **no-private-category-leak**: A Fractal Branch nested inside a Private Category is now the sole authority over access to its own contents; a direct child of the Private Category's owner no longer bypasses it.
  - **no-direct-fragment-import** & **no-peer-dependency**: A node nested inside a Private Category or Fractal Branch of a Fragment no longer has privileged access to that Fragment's own root files; only literal sibling Fragment Nodes are exempt from the Access Node requirement.
  - **no-peer-dependency**: Relationships between Root Nodes no longer fall back to the Role hierarchy when unconfigured; they are denied unless explicitly authorized via `rootNodes`.
  - **naming-conventions**:
    - Every Fragment must now contain at least one Fragment Node (its Master Node); an otherwise empty Fragment is reported.
    - Two Fragment Nodes can no longer share the same Role within the same Fragment.
    - A file named `index.ts`/`index.js` prescribed as a Root Node in `rootFragments` is no longer incorrectly flagged as a misplaced Access Node.
    - Route terminal Fragments must now follow the `<method>-<object>` naming pattern. The accepted HTTP methods are configurable per route hierarchy via the new `httpMethods` option (`TRouteHierarchyConfig`), and default to all standard HTTP methods.
  - Fixed a non-deterministic import resolution when multiple files share the same name prefix (e.g. `foo.ts` and `foo.spec.ts`), which could previously resolve to the wrong file depending on filesystem read order.
  - Documentation: corrected inaccurate rule descriptions and a broken code example in `CONTRIBUTING.md`, and documented that cycle detection is intentionally left to companion tooling (`eslint-plugin-import-x`, `dependency-cruiser`).

## 0.2.0

### Minor Changes

- ff85779: Refactored private category checks, added local domain utility helpers, and refined rule checks to improve rule precision.

  - **category-mutually-exclusive**: Skip reporting direct file node errors if the extension is disallowed, delegating the precise error to `naming-conventions`.
  - **no-fractal-branch-leak** & **no-private-category-leak**: Refine Private Category Leak checking to allow imports from within the same sub-domain under a private category or within authorized nested fractal branches.
  - **CI/CD**: Added a GitHub action release workflow using changesets.

## 0.1.1

### Patch Changes

- 2af8fc0: Refactor package entrypoint by decomposing `src/main.ts` into single-responsibility Root Nodes (`types.ts`, `rules.ts`, `configs.ts`, `main.ts`).
- 0ea809b: Refactor context utilities into individual fragments under systemic design directories, add strict nesting validation rules to `faf/naming-conventions`, and optimize linter caches.

## 0.1.0

### Minor Changes

- 91247b5: Initial release of the `eslint-plugin-faf` plugin, designed to enforce the Fractal Architecture Framework (FAF) guidelines:

  - Introduced the core FAF engine with high-performance caches (`dirCache`, `classifyCache`, `rolesCache`) for fast static analysis.
  - Introduced 7 rules to enforce FAF constraints:
    - `naming-conventions`: Enforces kebab-case folder structure, role suffix naming, and FAF taxonomy.
    - `enforce-access-node`: Restricts the barrel `index.ts` to export only its sibling Fragment Nodes.
    - `no-direct-fragment-import`: Prevents direct imports of Fragment internal files from the outside.
    - `no-private-category-leak`: Restricts access to Private Categories (e.g., nested `_components`).
    - `no-fractal-branch-leak`: Restricts access to Fractal Branches (e.g., `_src@shared`).
    - `no-peer-dependency`: Enforces sibling separation and horizontal/role import hierarchies.
    - `category-mutually-exclusive`: Enforces category purity (only Fragments or only Logical Nodes).
  - Fully compatible with modern ESLint flat configurations (v9 and v10) using `configs.recommended`.
  - Supports single-source-of-truth path aliases via `package.json` `"imports"`, with fallback to `faf.config.ts`.
