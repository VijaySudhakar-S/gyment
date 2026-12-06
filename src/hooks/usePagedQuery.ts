'use client';

import { useCallback, useState } from 'react';
import { useDebounce } from './useDebounce';
import { useApi } from './useApi';
import { SEARCH_DEBOUNCE_MS } from '@/constants/team';

/**
 * Search + filter + pagination state for a server-paged list.
 *
 *   const list = usePagedQuery((q) => staffApi.listStaff(q), { status: 'all' });
 *   list.search / list.setSearch       – input value (debounced before fetching)
 *   list.filters / list.setFilter       – extra query params; changing one resets to page 1
 *   list.page, list.pageSize, list.setPage(p, size)
 *   list.data, list.loading, list.error, list.reload(), list.patch(fn)
 */
export function usePagedQuery<T, F extends Record<string, string>>(
  fetcher: (q: F & { page: number; pageSize: number; search: string }) => Promise<{ status: boolean; data?: T | null }>,
  initialFilters: F,
  initialPageSize = 10,
) {
  const [search, setSearchRaw] = useState('');
  const [filters, setFilters] = useState<F>(initialFilters);
  const [page, setPageRaw] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const debounced = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);

  const query = { ...filters, page, pageSize, search: debounced };
  const api = useApi(() => fetcher(query), [query]);

  const setSearch = useCallback((v: string) => {
    setSearchRaw(v);
    setPageRaw(1);
  }, []);
  const setFilter = useCallback(<K extends keyof F>(key: K, value: F[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPageRaw(1);
  }, []);
  const setPage = useCallback((p: number, size?: number) => {
    if (size && size !== pageSize) {
      setPageSize(size);
      setPageRaw(1);
    } else setPageRaw(p);
  }, [pageSize]);

  return {
    search,
    setSearch,
    /** true while the typed search hasn't been sent yet */
    searching: search.trim() !== debounced,
    filters,
    setFilter,
    page,
    pageSize,
    setPage,
    data: api.data,
    loading: api.loading,
    error: api.error,
    reload: api.reload,
    patch: api.setData,
  };
}
