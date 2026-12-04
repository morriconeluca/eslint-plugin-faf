import nodeCrypto from 'node:crypto';

import type {
  TModuleRecord,
  TModuleRecordProducer,
} from '../../../../_conformity@shared/_types/verification-model.type.js';
import type {
  TModuleRecordStore,
  TWrapProducerOptions,
} from './module-record-store.type.js';

import { toPosixPath } from '../../../../../../_src@shared/_utils/to-posix-path/index.js';
import { readModuleRecordCache } from './_utils/read-module-record-cache/index.js';
import { writeModuleRecordCache } from './_utils/write-module-record-cache/index.js';
import {
  MAX_IN_MEMORY_CACHE_ENTRIES,
  MODULE_RECORD_CACHE_SCHEMA_VERSION,
} from './module-record-store.constant.js';

export const moduleRecordStore: TModuleRecordStore = (() => {
  const inMemoryCache = new Map<string, TModuleRecord>();
  const persistentCache = new Map<string, TModuleRecord>();
  const usedSinceLoad = new Map<string, TModuleRecord>();
  let activeBaseDirectory: null | string = null;
  let activePackageVersion: null | string = null;

  const setInMemoryEntry = (key: string, record: TModuleRecord): void => {
    if (
      !inMemoryCache.has(key) &&
      inMemoryCache.size >= MAX_IN_MEMORY_CACHE_ENTRIES
    ) {
      const oldestKey = inMemoryCache.keys().next().value;
      if (oldestKey !== undefined) {
        inMemoryCache.delete(oldestKey);
      }
    }
    inMemoryCache.set(key, record);
  };

  const calculateContentKey = (
    path: string,
    text: string,
    schemaVersion: number
  ): string =>
    nodeCrypto
      .createHash('sha256')
      .update(String(schemaVersion))
      .update('\0')
      .update(toPosixPath(path))
      .update('\0')
      .update(text)
      .digest('hex');

  const clear = (): void => {
    inMemoryCache.clear();
    persistentCache.clear();
    usedSinceLoad.clear();
    activeBaseDirectory = null;
    activePackageVersion = null;
  };

  const getAllEntries = (): ReadonlyMap<string, TModuleRecord> =>
    new Map(usedSinceLoad);

  const setPersistentEntries = (
    entries: ReadonlyMap<string, TModuleRecord>
  ): void => {
    persistentCache.clear();
    usedSinceLoad.clear();
    for (const [key, record] of entries) {
      persistentCache.set(key, record);
    }
  };

  const loadCache = (baseDirectory: string, packageVersion: string): void => {
    if (
      activeBaseDirectory !== baseDirectory ||
      activePackageVersion !== packageVersion
    ) {
      inMemoryCache.clear();
      activeBaseDirectory = baseDirectory;
      activePackageVersion = packageVersion;
    }
    setPersistentEntries(
      readModuleRecordCache({
        baseDirectory,
        packageVersion,
        schemaVersion: MODULE_RECORD_CACHE_SCHEMA_VERSION,
      })
    );
  };

  const saveCache = (baseDirectory: string, packageVersion: string): void => {
    writeModuleRecordCache({
      baseDirectory,
      entries: getAllEntries(),
      packageVersion,
      schemaVersion: MODULE_RECORD_CACHE_SCHEMA_VERSION,
    });
  };

  const wrapProducer = (
    producer: TModuleRecordProducer,
    options?: TWrapProducerOptions
  ): TModuleRecordProducer => {
    if (options?.persistentEntries !== undefined) {
      setPersistentEntries(options.persistentEntries);
    }

    return (path: string, text: string): TModuleRecord => {
      const key = calculateContentKey(
        path,
        text,
        MODULE_RECORD_CACHE_SCHEMA_VERSION
      );
      const inMemoryMatch = inMemoryCache.get(key);
      if (inMemoryMatch !== undefined) {
        usedSinceLoad.set(key, inMemoryMatch);
        return inMemoryMatch;
      }

      const persistentMatch = persistentCache.get(key);
      if (persistentMatch !== undefined) {
        setInMemoryEntry(key, persistentMatch);
        usedSinceLoad.set(key, persistentMatch);
        return persistentMatch;
      }

      const freshRecord = producer(path, text);
      setInMemoryEntry(key, freshRecord);
      usedSinceLoad.set(key, freshRecord);
      return freshRecord;
    };
  };

  return {
    clear,
    getAllEntries,
    loadCache,
    saveCache,
    setPersistentEntries,
    wrapProducer,
  };
})();
