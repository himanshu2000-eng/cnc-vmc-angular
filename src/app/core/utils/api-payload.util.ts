/**
 * API Payload Utility
 * Shared helpers for building consistent API request payloads.
 */

/**
 * Ensures paired search filter fields are sent together or not at all.
 * Used for APIs that require both `column` and `search_word` (or similar pairs)
 * to be present together - sending only one is invalid.
 *
 * @param payload - The payload object containing the paired search fields
 * @param columnField - The name of the column field (default: 'column')
 * @param searchField - The name of the search word field (default: 'search_word')
 * @returns A new payload with both fields included only if both have values
 *
 * @example
 * // With column + search_word pairing
 * const payload = withPairedSearchFilter({
 *   page: 1,
 *   limit: 10,
 *   column: 'name',
 *   search_word: 'Shell'
 * });
 * // Result: { page: 1, limit: 10, column: 'name', search_word: 'Shell' }
 *
 * @example
 * // With only one field set
 * const payload = withPairedSearchFilter({
 *   page: 1,
 *   limit: 10,
 *   column: 'name',
 *   search_word: null
 * });
 * // Result: { page: 1, limit: 10 } - both fields omitted
 */
export function withPairedSearchFilter<T extends Record<string, any>>(
  payload: T,
  columnField: string = 'column',
  searchField: string = 'search_word',
): T {
  const columnValue = payload[columnField] as string | null | undefined;
  const searchValue = payload[searchField] as string | null | undefined;

  // Create a copy without the paired fields
  const { [columnField]: _col, [searchField]: _search, ...rest } = payload;

  // Only include both fields if both have non-empty values
  if (columnValue && searchValue && columnValue.trim() !== '' && searchValue.trim() !== '') {
    return { ...rest, [columnField]: columnValue, [searchField]: searchValue } as T;
  }

  // Omit both fields if either is empty/missing
  return { ...rest } as T;
}
