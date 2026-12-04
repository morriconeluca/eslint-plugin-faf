export const EMPTY_FOREIGN_SELECTION: {
  readonly foreignDomainItemIds: ReadonlySet<number>;
  readonly foreignDomainPaths: ReadonlySet<string>;
  readonly foreignNodeItemIds: ReadonlySet<number>;
  readonly foreignNodePaths: ReadonlySet<string>;
} = {
  foreignDomainItemIds: new Set<number>(),
  foreignDomainPaths: new Set<string>(),
  foreignNodeItemIds: new Set<number>(),
  foreignNodePaths: new Set<string>(),
};
