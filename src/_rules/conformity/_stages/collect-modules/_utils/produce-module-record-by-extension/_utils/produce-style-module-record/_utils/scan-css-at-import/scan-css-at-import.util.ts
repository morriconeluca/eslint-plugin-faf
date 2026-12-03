import type { TScanAtImportResult } from './scan-css-at-import.type.js';

import { readUrlSpecifier } from '../../_produce-style-module-record@shared/_utils/read-url-specifier/index.js';
import {
  DELIMITER_CHARS,
  IDENTIFIER_CHAR_PATTERN,
  SASS_NEWLINES,
  STATEMENT_TERMINATORS,
} from './scan-css-at-import.constant.js';

export function scanCssAtImport(
  text: string,
  startIndex: number,
  isSass: boolean
): TScanAtImportResult {
  type TSpecifierResult = {
    readonly nextIndex: number;
    readonly raw: string;
  };

  const readQuotedSpecifier = (
    specifierStart: number,
    quote: string
  ): TSpecifierResult => {
    const terminators: ReadonlySet<string> = new Set(['\n', '\r', quote]);

    let index = specifierStart;
    while (index < text.length && !terminators.has(text[index] ?? '')) {
      if (text[index] === '\\') {
        if (index + 1 >= text.length) {
          break;
        }
        index += 2;
      } else {
        index += 1;
      }
    }

    const raw = text.slice(specifierStart, index).replaceAll(/\\(.)/g, '$1');
    const isClosed = index < text.length && text[index] === quote;
    const nextIndex = isClosed ? index + 1 : index;

    return { nextIndex, raw };
  };

  const readBareSpecifier = (specifierStart: number): TSpecifierResult => {
    let braceDepth = 0;
    let index = specifierStart;

    while (index < text.length) {
      const char = text[index] ?? '';
      if (char === '{') {
        braceDepth += 1;
        index += 1;
      } else if (char === '}' && braceDepth > 0) {
        braceDepth -= 1;
        index += 1;
      } else if (braceDepth === 0 && DELIMITER_CHARS.includes(char)) {
        break;
      } else {
        index += 1;
      }
    }

    const raw = text.slice(specifierStart, index).trim();
    return { nextIndex: index, raw };
  };

  const readAtImportSpecifier = (specifierStart: number): TSpecifierResult => {
    const quote = text[specifierStart];
    const isQuoted = quote === '"' || quote === "'";
    if (isQuoted) {
      return readQuotedSpecifier(specifierStart + 1, quote);
    }

    const isUrl =
      text.slice(specifierStart, specifierStart + 3).toLowerCase() === 'url';
    return isUrl
      ? (readUrlSpecifier(text, specifierStart) ?? {
          nextIndex: specifierStart,
          raw: '',
        })
      : readBareSpecifier(specifierStart);
  };

  const skipBlockComment = (cursor: number): number => {
    const closeIndex = text.indexOf('*/', cursor + 2);
    return closeIndex === -1 ? text.length : closeIndex + 2;
  };

  const skipQuotedString = (cursor: number, quote: string): number => {
    let index = cursor + 1;
    while (index < text.length) {
      const char = text[index];
      if (char === '\\') {
        index += 2;
      } else if (char === quote || char === '\n' || char === '\r') {
        return Math.min(index + 1, text.length);
      } else {
        index += 1;
      }
    }
    return text.length;
  };

  const skipWhitespaceAndComments = (cursor: number): number => {
    let index = cursor;
    while (index < text.length) {
      const char = text[index];
      const isInlineSpace = char === ' ' || char === '\t' || char === '\f';
      const isLineSpace = !isSass && (char === '\n' || char === '\r');
      if (isInlineSpace || isLineSpace) {
        index += 1;
      } else if (char === '/' && text[index + 1] === '*') {
        index = skipBlockComment(index);
      } else {
        break;
      }
    }
    return index;
  };

  const isStatementStop = (char: string): boolean =>
    STATEMENT_TERMINATORS.includes(char) ||
    (isSass && SASS_NEWLINES.includes(char));

  const advanceStatementCursor = (statementEnd: number): number => {
    const char = text[statementEnd] ?? '';
    if (char === '/' && text[statementEnd + 1] === '*') {
      return skipBlockComment(statementEnd);
    }
    if (char === '"' || char === "'") {
      return skipQuotedString(statementEnd, char);
    }
    return statementEnd + 1;
  };

  const skipAtImportStatement = (specifierEnd: number): number => {
    let statementEnd = specifierEnd;
    while (statementEnd < text.length) {
      const char = text[statementEnd] ?? '';
      const isCommentOrString =
        (char === '/' && text[statementEnd + 1] === '*') ||
        char === '"' ||
        char === "'";
      if (!isCommentOrString && isStatementStop(char)) {
        break;
      }
      statementEnd = advanceStatementCursor(statementEnd);
    }

    return text[statementEnd] === ';' ? statementEnd + 1 : statementEnd;
  };

  const isAtImportKeyword =
    text.slice(startIndex, startIndex + 7).toLowerCase() === '@import';
  if (!isAtImportKeyword) {
    return { nextIndex: startIndex };
  }

  const nextChar = text[startIndex + 7];
  const isFollowedByIdentifier =
    nextChar !== undefined && IDENTIFIER_CHAR_PATTERN.test(nextChar);
  if (isFollowedByIdentifier) {
    return { nextIndex: startIndex };
  }

  const contentStart = skipWhitespaceAndComments(startIndex + 7);
  const isMissingOnLine =
    contentStart >= text.length ||
    (isSass && SASS_NEWLINES.includes(text[contentStart] ?? ''));
  if (isMissingOnLine) {
    return { nextIndex: startIndex };
  }

  const specifierResult = readAtImportSpecifier(contentStart);
  const nextIndex = skipAtImportStatement(specifierResult.nextIndex);

  return { nextIndex, raw: specifierResult.raw };
}
