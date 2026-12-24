export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 1 | -1;
}

export const parsePagination = (
  query: Record<string, unknown>,
  defaultLimit = 20,
  maxLimit = 100
): PaginationParams => {
  const pageRaw = Number(query.page ?? 1);
  const limitRaw = Number(query.limit ?? defaultLimit);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(Math.floor(limitRaw), maxLimit) : defaultLimit;
  const skip = (page - 1) * limit;
  const sortBy = typeof query.sortBy === 'string' && /^[a-zA-Z0-9_]+$/.test(query.sortBy)
    ? query.sortBy
    : 'createdAt';
  const sortOrder: 1 | -1 = query.sortOrder === 'asc' ? 1 : -1;

  return { page, limit, skip, sortBy, sortOrder };
};

export const buildPaginationMeta = (total: number, page: number, limit: number) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
