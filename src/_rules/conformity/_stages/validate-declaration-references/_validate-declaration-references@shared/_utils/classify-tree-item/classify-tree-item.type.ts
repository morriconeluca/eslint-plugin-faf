import type {
  TEffectiveTree,
  TInventory,
  TInventoryItem,
  TLogicalDomainKind,
  TRoleForm,
} from '../../../../../_conformity@shared/_types/verification-model.type.js';

/**
 * Inputs required to classify one tree item during declaration reference checks.
 */
export type TClassifyTreeItemInput = {
  /**
   * Normalized base directory hosting faf.config.ts.
   */
  readonly baseDirectory: string;

  /**
   * Additional mimetic parent paths declared in common configuration.
   */
  readonly extraMimeticPaths?: ReadonlySet<string>;

  /**
   * Inventory of files and directories.
   */
  readonly inventory: TInventory;

  /**
   * Inventory item to classify within its owning tree.
   */
  readonly item: TInventoryItem;

  /**
   * Effective tree specification owning the classified item.
   */
  readonly tree: TEffectiveTree;
};

/**
 * Directory classification state propagated while walking from tree origin to target item.
 */
export type TDirectoryStepState = {
  /**
   * Classified domain kind of the directory, or null when unclassifiable.
   */
  readonly domainKind: null | TLogicalDomainKind;

  /**
   * Category form propagated to descendant domains, or null when none applies.
   */
  readonly form: null | TRoleForm;

  /**
   * Whether direct children sit inside a mimetic path structure.
   */
  readonly isMimeticContext: boolean;

  /**
   * POSIX path of the classified directory.
   */
  readonly path: string;
};

/**
 * Lightweight classification summary of an inventory item within its Fractal Tree.
 */
export type TTreeItemClassificationSummary = {
  /**
   * Whether a directory or file is an authorized externalDependencies source.
   */
  readonly isAuthorizedExternalSource: boolean;

  /**
   * Whether a directory is a Category of Fragments eligible for Mimetic Path Structure.
   */
  readonly isMimeticCategoryEligible: boolean;
};
