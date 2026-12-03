/**
 * Fingerprint of one file or directory entry used to invalidate a memoized verification.
 */
export type TFileFingerprint = {
  /**
   * Modification time in milliseconds since the Unix epoch, or -1 when unreadable.
   */
  readonly mtimeMs: number;

  /**
   * Absolute path of the fingerprinted entry.
   */
  readonly path: string;

  /**
   * Entry size in bytes, or -1 when unreadable.
   */
  readonly size: number;
};

/**
 * Separated fingerprints for watched files and fractal tree origins.
 */
export type TFileFingerprints = {
  /**
   * Fingerprints per fractal tree origin path.
   */
  readonly treeOrigins: ReadonlyMap<string, TTreeOriginFingerprints>;

  /**
   * Fingerprints per watched configuration, package, or external file path.
   */
  readonly watchedFiles: ReadonlyMap<string, TFileFingerprint>;
};

/**
 * Fingerprints of a single fractal tree origin directory and its entries.
 */
export type TTreeOriginFingerprints = {
  /**
   * Fingerprints of entries discovered under the origin directory, keyed by absolute path.
   */
  readonly entries: ReadonlyMap<string, TFileFingerprint>;

  /**
   * Fingerprint of the origin directory itself.
   */
  readonly origin: TFileFingerprint;
};
