export function stripQueryAndFragment(value: string): string {
  const queryIndex = value.indexOf('?');
  const fragmentIndex = value.indexOf('#', 1);
  if (queryIndex === -1 && fragmentIndex === -1) {
    return value;
  }
  if (queryIndex === -1) {
    return value.slice(0, fragmentIndex);
  }
  if (fragmentIndex === -1) {
    return value.slice(0, queryIndex);
  }
  return value.slice(0, Math.min(queryIndex, fragmentIndex));
}
