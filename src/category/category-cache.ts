// Cache keys shared by the public CategoryService (reads) and AdminCategoriesService (invalidation).
export const CategoryCacheKey = {
  all: 'categories:all',
  one: (id: number) => `categories:${id}`,
};
