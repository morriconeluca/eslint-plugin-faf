import type {
  TEffectiveTree,
  TEntryKind,
  TInventory,
  TOriginKind,
} from '../../../../../_conformity@shared/_types/verification-model.type.js';

/**
 * Root node file enumerated by a Root Fragment declaration.
 */
export type TEnumeratedRootNode = {
  /**
   * Directory of the Root Fragment that lists this file by its direct name.
   */
  readonly rootFragmentPath: string;

  /**
   * Apical origin of the Fractal Tree that contains the Root Fragment.
   */
  readonly treeOrigin: string;
};

/**
 * Expected inventory entry kind (`directory`, `file`, or `file-or-directory`).
 */
export type TExpectedEntryKind = 'file-or-directory' | TEntryKind;

/**
 * Apical origin directory that must exist and must not sit inside another tree.
 */
export type TOriginDirectoryCheck = {
  /**
   * Inventory and configuration base used to judge the origin path.
   */
  readonly context: TReferenceContext;

  /**
   * English noun used in the diagnostic to name the origin.
   */
  readonly label: string;

  /**
   * Declared origin path relative to the directory of `faf.config.ts`.
   */
  readonly path: string;

  /**
   * Object access path of the origin declaration.
   */
  readonly propertyPath: string;
};

/**
 * Tree origin owned by this configuration, with the local element that declares it.
 */
export type TOwnedOrigin = {
  /**
   * Index of the owning `locals` element, or a negative sentinel when only effective declarations name the origin.
   */
  readonly localIndex: number;

  /**
   * Whether the origin is a Root Fragment or a Root Layer.
   */
  readonly originKind: TOriginKind;
};

/**
 * Lookup data shared by punctual reference checks.
 */
export type TReferenceContext = {
  /**
   * Alias prefixes acquired for this configuration, matched at segment boundaries.
   */
  readonly aliasPrefixes: readonly string[];

  /**
   * POSIX directory of `faf.config.ts`, the sole base of relative references.
   */
  readonly baseDirectory: string;

  /**
   * Enumerated root nodes available to root dependency edges.
   */
  readonly enumeratedRootNodes: ReadonlyMap<string, TEnumeratedRootNode>;

  /**
   * In-memory inventory of directories, files, and symlinks under the repository.
   */
  readonly inventory: TInventory;

  /**
   * Map from tree origin path to ownership metadata.
   */
  readonly ownedOrigins: ReadonlyMap<string, TOwnedOrigin>;

  /**
   * Optional map from tree origin path to effective tree specification.
   */
  readonly treesByOrigin?: ReadonlyMap<string, TEffectiveTree>;
};

/**
 * Punctual directory or file reference that must exist inside the allowed trees.
 */
export type TReferenceScopeCheck = {
  /**
   * Inventory, owned origins, and configuration base used to judge the path.
   */
  readonly context: TReferenceContext;

  /**
   * Expected inventory entry kind (`directory`, `file`, or `file-or-directory`).
   */
  readonly expectedKind: TExpectedEntryKind;

  /**
   * English noun used in the diagnostic to name the configured element.
   */
  readonly label: string;

  /**
   * Configured path, relative to the directory of `faf.config.ts`.
   */
  readonly path: string;

  /**
   * Object access path of the configured value.
   */
  readonly propertyPath: string;

  /**
   * Common or local scope that is allowed to name this entry.
   */
  readonly scope: TScopeBinding;
};

/**
 * Scope selector used to restrict directory and file references.
 */
export type TScopeBinding =
  | {
      /**
       * Common scope permits references into any tree of this configuration.
       */
      readonly kind: 'common';
    }
  | {
      /**
       * Discriminant for the local element scope.
       */
      readonly kind: 'local';

      /**
       * Index of the local configuration element whose trees are allowed.
       */
      readonly localIndex: number;
    };
