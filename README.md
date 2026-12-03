# @morriconeluca/eslint-plugin-faf

ESLint plugin verifying TypeScript and JavaScript codebases against the **[Fractal Architecture Framework (FAF)](https://github.com/morriconeluca/fractal-architecture-framework)** specification ([`FAF.md`](https://github.com/morriconeluca/fractal-architecture-framework/blob/main/FAF.md)) via a single zero-option rule: `faf/conformity`.

## Requirements

- **Node.js**: `>= 24`
- **ESLint**: `^9.0.0 || ^10.0.0` (Flat Config)

## Installation

```bash
npm install --save-dev @morriconeluca/eslint-plugin-faf eslint typescript-eslint
```

`typescript-eslint` can be omitted only when no linted file — including `faf.config.ts` — uses TypeScript syntax.

## Quick Start

### 1. Configure ESLint

Add `faf.configs.recommended` alongside `typescript-eslint` in `eslint.config.js` or `eslint.config.ts`:

```ts
import faf from '@morriconeluca/eslint-plugin-faf';
import tseslint from 'typescript-eslint';

export default [
  ...tseslint.configs.recommended,
  faf.configs.recommended,
  // ...other ESLint configs
];
```

`faf.configs.recommended` registers the `faf` plugin and enables `faf/conformity` (`'error'`) on `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, and `.cts` files. Include `...tseslint.configs.recommended` (or `languageOptions: { parser: tseslint.parser }`) whenever any linted file — including `faf.config.ts` — contains TypeScript syntax.

#### Manual Setup and Custom Config Path

By default, the plugin searches upward from ESLint's working directory for `faf.config.ts`. To use a custom path (resolved from ESLint's working directory, or absolute), set `settings.faf.configFile`:

```ts
import faf from '@morriconeluca/eslint-plugin-faf';
import tseslint from 'typescript-eslint';

export default [
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
    languageOptions: {
      parser: tseslint.parser,
    },
    plugins: { faf },
    rules: {
      'faf/conformity': 'error',
    },
    settings: {
      faf: {
        configFile: 'configs/faf.config.ts',
      },
    },
  },
];
```

### 2. Create `faf.config.ts`

Create `faf.config.ts` at the project root to declare Fractal Trees, the Role catalog, and architectural constraints:

```ts
import type { TFAFConfig } from '@morriconeluca/eslint-plugin-faf';

export default {
  faf: {
    locals: [
      {
        roles: [
          {
            name: 'constant',
            category: '_constants',
            isCategoryNode: true,
            allowMultipleSymbols: true,
          },
          {
            name: 'type',
            category: '_types',
            isCategoryNode: true,
            allowMultipleSymbols: true,
          },
          {
            name: 'util',
            category: '_utils',
            allowMultipleSymbols: true,
          },
          [
            { name: 'component', category: '_components' },
            { name: 'page', category: '_pages' },
            { name: 'service', category: '_services' },
          ],
        ],
        subGraphRoles: [{ name: 'spec' }, { name: 'story' }],
        rootFragments: [
          {
            path: 'src',
            rootNodes: [['main.tsx']],
          },
        ],
        publicRootNodes: ['src/main.tsx'],
      },
    ],
  },
} satisfies TFAFConfig;
```

### 3. Run ESLint

Lint the full project:

```json
{
  "scripts": {
    "lint": "eslint ."
  }
}
```

> **Important — Do not pass `--cache` to ESLint**: ESLint's `--cache` skips unchanged files and misses violations when `faf.config.ts`, directory structure, or neighboring files change. `eslint-plugin-faf` maintains its own dependency-aware cache. `eslint --fix` remains supported (`faf/conformity` is diagnostic-only while other plugins apply autofixes).

---

## `faf.config.ts` Configuration Reference

### Module Requirements

`faf.config.ts` is loaded via Node.js native TypeScript type stripping:

- Must `export default` a synchronous plain serializable object (not a function, class instance, or `Promise`).
- The nearest `package.json` must not declare `"type": "commonjs"` (use `"type": "module"` or omit `"type"`).
- Relative value imports in `faf.config.ts` must include explicit extensions matching the file on disk (e.g., `./roles.ts` for a `.ts` file; Node.js native type stripping does not remap `.js` to `.ts`). `import type` statements are exempt.
- Only erasable TypeScript syntax is allowed in `faf.config.ts` and its imports (no `enum`, runtime `namespace`, or parameter properties).
- Configured paths are **POSIX paths relative to `faf.config.ts`'s directory** (e.g., `'src/main.ts'`, or `'.'` for that directory itself — no leading `./`, `/`, trailing `/`, `..`, or `\`).

### `common` and `locals`

```ts
export default {
  faf: {
    common: {
      roles: [{ name: 'util', category: '_utils' }],
    },
    locals: [
      {
        rootLayers: ['src'],
      },
    ],
  },
} satisfies TFAFConfig;
```

- **`faf.locals`** _(required)_: Non-empty array of tree configurations. **`locals`-only properties**: `rootLayers`, `rootFragments`, `horizontalHierarchies`.
- **`faf.common`** _(optional)_: Defaults inherited by every `locals` entry. **`common`-only property**: `aliases`.
- **Shared properties** (`common` or `locals`): `roles`, `subGraphRoles`, `horizontalHierarchyModels`, `mimeticPathStructures`, `foreignDomains`, `foreignNodes`, `publicRootNodes`, `treeDependencies`, `externalDependencies`. When a `locals` entry defines a shared property, it **replaces** the `common` property in full (no merging).

### Tree Origins (`locals` only)

Each `locals` entry declares `rootLayers`, `rootFragments`, or both:

- **`rootLayers`**: Non-empty array of Root Layer origin paths; Public Surface is determined structurally.
  ```ts
  rootLayers: ['packages/ui/src', 'packages/utils/src'];
  ```
- **`rootFragments`**: Non-empty array of Root Fragment definitions (`TFAFRootFragment`):
  ```ts
  rootFragments: [
    {
      path: 'src',
      // Direct-child filenames ordered from Rank 0 upward ([] if none)
      rootNodes: [['env.ts'], ['app.tsx'], ['main.tsx']],
      subRootFragments: [
        {
          path: 'src/routes',
          rootNodes: [['home.tsx', 'settings.tsx']],
        },
      ],
      // from: filenames in this Root Fragment; to: config-relative paths in other Root Fragments of this tree
      dependencyEdges: [
        {
          from: ['app.tsx'],
          to: ['src/routes/home.tsx', 'src/routes/settings.tsx'],
        },
      ],
    },
  ];
  ```
  Every direct-child file of a Root Fragment must be listed in `rootNodes` or excluded via `foreignNodes`.

### Roles Catalog (`common` or `locals`)

Every Fractal Tree requires a `roles` catalog (in `locals` or inherited from `common`):

- **`roles`** (`TFAFRoles`): Array ordered from **Rank `0`** upward. Each element is a single `TFAFRole` or a non-empty array `TFAFRole[]` of co-ranked Roles:
  - `name`: Unique `kebab-case` Role identifier in `<name>.<role>.<ext>` (e.g., `'component'`), disjoint from `subGraphRoles`.
  - `category`: Unique `_kebab-case` Category directory name (e.g., `'_components'`).
  - `isCategoryNode` _(optional, default `false`)_: `false` for a Category of Fragments; `true` for a Category of Category Nodes.
  - `allowMultipleSymbols` _(optional, default `false`)_: Permits multiple root-scope Symbols in explicit-Role Logical Nodes (Master Nodes still export a single Symbol).
  - `implicitRoleExtensions` _(optional)_: Non-empty array of dot-prefixed non-JS/TS Asset extensions (e.g., `['.css']`, `['.png', '.svg']`) whose first segment matches no catalog Role or Sub-Graph Role name. Requires Category Nodes form (`isCategoryNode` defaults to `true` and cannot be `false`).
- **`subGraphRoles`** _(optional, default `[]`)_: Entry-point Roles at top Rank that cannot be imported by any Logical Node (e.g., `[{ name: 'spec' }, { name: 'story' }]`).

### Horizontal Hierarchies and Mimetic Paths

Hierarchies are arrays of Rank tiers (`[['lowest'], ['higher']]`) from Rank `0` upward, authorizing dependencies from higher Rank to strictly lower Rank:

- **`horizontalHierarchyModels`** (`common` or `locals`, `readonly TFAFHorizontalHierarchyModel[]`): Tree-wide models exclusively for **Sub-Categories** (at least two non-empty tiers of `_kebab-case` names distinct from all catalog `category` names). Instantiates a Horizontal Hierarchy in every Category (including Private Categories) or ordinary Sub-Category where matching direct-child Sub-Categories exist:
  ```ts
  horizontalHierarchyModels: [
    [['_atoms'], ['_molecules'], ['_organisms'], ['_templates']],
    [
      ['_primitives'],
      ['_compounds'],
      ['_aggregates'],
      ['_systems'],
      ['_ecosystems'],
    ],
  ];
  ```
- **`horizontalHierarchies`** (`locals` only, `readonly TFAFHorizontalHierarchy[]`): Orders direct children of a single parent Logical Domain `path` (sibling Layers/Sub-Layers, non-private Categories, or non-Path Sub-Categories). Requires at least two non-empty Rank tiers; every listed child must exist as a direct child of `path`, and multiple hierarchies under one parent (including `horizontalHierarchyModels`) must cover disjoint child sets:
  ```ts
  horizontalHierarchies: [
    {
      path: 'src/_src@shared',
      hierarchy: [['_domain'], ['_network', '_state', '_ui']],
    },
  ];
  ```
- **`mimeticPathStructures`** (`common` or `locals`, `readonly TFAFMimeticPathStructure[]`): Designates Categories of Fragments mirroring external address spaces (enabling `_<segment>/` and `_[<parameter>]/` Path Sub-Categories alongside Path Fragments named `<action>-<target>` when `actions` is set, or `<target>` otherwise):
  ```ts
  mimeticPathStructures: [
    {
      paths: ['src/_apis'],
      actions: ['get', 'list', 'post', 'put', 'patch', 'delete'],
    },
  ];
  ```

### Foreign Domains and Foreign Nodes (`common` or `locals`)

Exclude non-architectural entries inside Fractal Trees from the Dependency Graph:

- **`foreignDomains`**: Directory paths inside a Fractal Tree excluded with their entire subtree:
  ```ts
  foreignDomains: ['src/_tooling'];
  ```
- **`foreignNodes`**: File paths inside a Fractal Tree, or scoped glob families (`paths` inside Fractal Trees; case-sensitive `*`, `?`, and `**`; no `!` negation or `{}` braces; patterns without `/` match filenames at any depth under `paths`, while patterns with `/` match relative paths under `paths`):
  ```ts
  foreignNodes: [
    'src/vite-env.d.ts',
    {
      paths: ['src'],
      patterns: ['*.md', '__snapshots__/*.snap'],
    },
  ];
  ```

### Public Surface, Multi-Tree Relations, External Files, and Path Aliases

- **`publicRootNodes`** (`common` or `locals`, default `[]`): Root Node paths exposed to external consumers for Root Fragment trees:
  ```ts
  publicRootNodes: ['src/main.ts'];
  ```
- **`treeDependencies`** (`common` or `locals`, default `[]`): Directed dependencies between distinct Fractal Tree origins (must form a DAG):
  ```ts
  treeDependencies: [
    {
      from: ['apps/web/src'],
      to: ['packages/design-system/src', 'packages/contracts/src'],
    },
  ];
  ```
- **`externalDependencies`** (`common` or `locals`, default `[]`): Authorizes internal Logical Nodes (excluding Fragment Access Nodes) or Logical Domains (`from`) to import modular files or directories outside all Fractal Trees (`to`):
  ```ts
  externalDependencies: [
    {
      from: ['src/_apis/legacy-client/legacy-client.api.ts'],
      to: ['legacy/client.ts'],
    },
  ];
  ```
- **Path Aliases** (`package.json#imports` or `faf.common.aliases` — mutually exclusive; declaring both is an error):
  - **Preferred**: Define subpath imports in `package.json` `"imports"` (e.g., `{ "#shared/*": "./src/_src@shared/*" }`) and omit `faf.common.aliases`.
  - **Alternative**: When `package.json` has no `"imports"`, map prefixes to existing directories in `faf.common.aliases` (keys without trailing `/` or `*`):
    ```ts
    common: {
      aliases: {
        '#shared': 'src/_src@shared',
      },
    }
    ```
  - `tsconfig.json` `paths` is not read by the plugin: declare any alias used in a Fractal Tree in one of the two sources above, and anchor intra-tree aliases to a Fractal Branch (`_<scope>@shared`).

### Exported TypeScript Types

All configuration types are exported from the package root:

```ts
import type {
  TFAFCommonConfig,
  TFAFConfig,
  TFAFExternalDependency,
  TFAFForeignNodeFamily,
  TFAFHierarchy,
  TFAFHorizontalHierarchy,
  TFAFHorizontalHierarchyModel,
  TFAFLocalConfig,
  TFAFMimeticPathStructure,
  TFAFNonEmptyArray,
  TFAFRole,
  TFAFRoles,
  TFAFRootDependencyEdge,
  TFAFRootFragment,
  TFAFSharedConfig,
  TFAFSubGraphRole,
  TFAFTreeDependency,
} from '@morriconeluca/eslint-plugin-faf';
```

---

## Diagnostics and Editor Behavior

Violations are reported as ESLint errors (`severity: 2`) in the format:

```text
<family>/<constraint>: <message> (<FAF section>).
```

Six diagnostic families:

- **`configuration`**: Invalid `faf.config.ts` module, schema, path syntax, or contradictory Declarations.
- **`classification`**: Unclassified entries, containment violations, missing Master/Access Nodes, invalid hierarchies, or naming violations.
- **`symbol`**: Symbol uniqueness, Master Node single-export, Access Node contract, or re-export violations.
- **`dependency`**: Peer separation, Fragment/Private Category/Fractal Branch encapsulation, Root Node discipline, Tree opacity, external file, or path alias violations.
- **`acyclicity`**: Dependency cycles within or across Fractal Trees.
- **`unverified`**: Constructs static analysis cannot verify (e.g., non-literal `import(expr)` or `require(expr)`, CommonJS `module.exports` / `export =`, unresolved specifiers, cyclic Root Fragment or inter-tree authorizations, or symlinks inside a Fractal Tree).

### Editor vs. Full-Project Linting

- **Deterministic anchoring**: File-level issues report at the offending statement; directory-level, Asset, and configuration issues anchor deterministically to a lintable child file or `faf.config.ts`. Single-file editor linting reports only diagnostics anchored to that file — run `eslint .` in CI to verify the whole project.
- **Session invalidation**: Changes to `faf.config.ts` (and its local imports), `package.json`, external files, tree structure, or unsaved editor buffers invalidate the in-memory session cache on the next lint pass without restarting the ESLint server.

---

## Specification and License

- **FAF Specification**: [github.com/morriconeluca/fractal-architecture-framework](https://github.com/morriconeluca/fractal-architecture-framework)
- **License**: [MIT](./LICENSE) © [Luca Morricone](https://github.com/morriconeluca)
