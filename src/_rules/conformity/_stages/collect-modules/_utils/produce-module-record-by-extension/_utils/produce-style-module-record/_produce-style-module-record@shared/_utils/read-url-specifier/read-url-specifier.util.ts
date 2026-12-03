import type { TReadUrlSpecifierResult } from './read-url-specifier.type.js';

import { URL_HEADER_PATTERN } from './read-url-specifier.constant.js';

export function readUrlSpecifier(
  text: string,
  startIndex: number
): null | TReadUrlSpecifierResult {
  const CSS_WHITESPACE = new Set([' ', '\t', '\n', '\r', '\f']);

  const skipBlockComment = (cursor: number): number => {
    const closeIndex = text.indexOf('*/', cursor + 2);
    return closeIndex === -1 ? text.length : closeIndex + 2;
  };

  const skipWhitespaceAndComments = (cursor: number): number => {
    let index = cursor;
    while (index < text.length) {
      const char = text[index] ?? '';
      if (CSS_WHITESPACE.has(char)) {
        index += 1;
      } else if (char === '/' && text[index + 1] === '*') {
        index = skipBlockComment(index);
      } else {
        break;
      }
    }
    return index;
  };

  const findClosingParen = (cursor: number): number => {
    let index = cursor;
    while (index < text.length) {
      const char = text[index];
      if (char === '/' && text[index + 1] === '*') {
        index = skipBlockComment(index);
      } else if (char === ')') {
        return index + 1;
      } else {
        index += 1;
      }
    }
    return text.length;
  };

  const readQuotedUrl = (
    contentStart: number,
    quote: string
  ): TReadUrlSpecifierResult => {
    const isTerminatingChar = (char: string | undefined): boolean =>
      char === undefined || char === quote || char === '\n' || char === '\r';

    let index = contentStart;
    while (index < text.length) {
      const char = text[index];
      const isTrailingEscape = char === '\\' && index + 1 >= text.length;

      if (isTrailingEscape || isTerminatingChar(char)) {
        break;
      }

      if (char === '\\') {
        index += 2;
      } else {
        index += 1;
      }
    }

    const raw = text.slice(contentStart, index).replaceAll(/\\(.)/g, '$1');
    const nextIndex = findClosingParen(
      index < text.length && text[index] === quote ? index + 1 : index
    );

    return { nextIndex, raw };
  };

  const readUnquotedUrl = (contentStart: number): TReadUrlSpecifierResult => {
    let parenDepth = 0;
    let index = contentStart;
    let raw = '';

    while (index < text.length) {
      const char = text[index];
      if (char === '/' && text[index + 1] === '*') {
        index = skipBlockComment(index);
      } else if (char === '(') {
        parenDepth += 1;
        raw += char;
        index += 1;
      } else if (char === ')' && parenDepth === 0) {
        break;
      } else if (char === ')') {
        parenDepth -= 1;
        raw += char;
        index += 1;
      } else {
        raw += char ?? '';
        index += 1;
      }
    }

    const nextIndex = index < text.length ? index + 1 : text.length;

    return { nextIndex, raw: raw.trim() };
  };

  URL_HEADER_PATTERN.lastIndex = startIndex;
  const match = URL_HEADER_PATTERN.exec(text);
  if (match === null) {
    return null;
  }

  const contentStart = skipWhitespaceAndComments(startIndex + match[0].length);
  const quote = text[contentStart];
  const isQuoted = quote === '"' || quote === "'";
  return isQuoted
    ? readQuotedUrl(contentStart + 1, quote)
    : readUnquotedUrl(contentStart);
}
