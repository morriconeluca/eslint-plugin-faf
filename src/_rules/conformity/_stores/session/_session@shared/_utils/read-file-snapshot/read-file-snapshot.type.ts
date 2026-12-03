/**
 * Disk snapshot and canonical path used to detect stale configuration and source overlays.
 */
export type TFileSnapshot =
  | {
      /**
       * Canonicalized absolute path resolved without dereferencing the leaf entry.
       */
      readonly canonicalPath: string;

      /**
       * Discriminant for a path that cannot be read as a regular file.
       */
      readonly present: false;
    }
  | {
      /**
       * Canonicalized absolute path resolved without dereferencing the leaf entry.
       */
      readonly canonicalPath: string;

      /**
       * Discriminant for a readable regular file.
       */
      readonly present: true;

      /**
       * UTF-8 text of the file.
       */
      readonly text: string;
    };
