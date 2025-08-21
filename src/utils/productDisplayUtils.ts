import type { Product, CategoryDisplaySetting } from '@/types';
import { sanitizeCategoryName, categoriesEqual, logCategoryOperation, normalizeCategoryNameForComparison } from '@/lib/categoryUtils';
import { t, type SupportedLanguage } from '@/lib/i18n';

export interface ProductFilters {
  query: string;
  status: string;
  minPrice: number;
  maxPrice: number;
  category: string;
  brand: string;
  gender: string;
  condition: string;
}

export interface GroupedProducts {
  [category: string]: Product[];
}

export interface FilterSettings {
  showSearch?: boolean;
  showPriceRange?: boolean;
  showCategories?: boolean;
  showBrands?: boolean;
  showGender?: boolean;
  showStatus?: boolean;
  showCondition?: boolean;
}

export interface FilterResult {
  filteredProducts: Product[];
  isSearchActive: boolean;
}

/**
 * Organizes products by category based on category display settings
 */
export function organizeProductsByCategory(
  allProducts: Product[],
  categorySettings: CategoryDisplaySetting[],
  language: SupportedLanguage = 'pt-BR'
): GroupedProducts {
  logCategoryOperation('ORGANIZING_BY_CATEGORY_START', {
    totalProducts: allProducts.length,
    categorySettingsCount: categorySettings.length
  });

  const grouped: GroupedProducts = {};
  const uncategorizedProducts: Product[] = [];

  // Get enabled categories in correct order
  const enabledCategories = categorySettings.filter(setting => setting.enabled);
  
  logCategoryOperation('ENABLED_CATEGORIES', {
    count: enabledCategories.length,
    categories: enabledCategories.map(c => c.category)
  });

  // Organize products by enabled category
  enabledCategories.forEach(categoryConfig => {
    const sanitizedConfigCategory = sanitizeCategoryName(categoryConfig.category);
    
    logCategoryOperation('PROCESSING_CATEGORY', {
      originalCategory: categoryConfig.category,
      sanitizedCategory: sanitizedConfigCategory,
      order: categoryConfig.order
    });
    
    const categoryProducts = allProducts.filter(product => {
      // Check if product has categories
      if (!product.category || !Array.isArray(product.category) || product.category.length === 0) {
        return false;
      }
      
      // Check if any product category matches the configured category
      return product.category.some(productCategory => {
        const sanitizedProductCategory = sanitizeCategoryName(productCategory);
        const matches = categoriesEqual(sanitizedProductCategory, sanitizedConfigCategory);
        return matches;
      });
    });

    // Sort products within category
    const sortedCategoryProducts = categoryProducts.sort((a, b) => {
      const orderA = a.display_order ?? 999999;
      const orderB = b.display_order ?? 999999;
      
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    if (sortedCategoryProducts.length > 0) {
      grouped[sanitizedConfigCategory] = sortedCategoryProducts;
    }
  });

  // Identify uncategorized products
  allProducts.forEach(product => {
    // Products without category
    if (!product.category || !Array.isArray(product.category) || product.category.length === 0) {
      uncategorizedProducts.push(product);
      logCategoryOperation('UNCATEGORIZED_NO_CATEGORY', { 
        productId: product.id, 
        title: product.title 
      });
      return;
    }

    // Products with category, but category is not enabled
    const hasEnabledCategory = product.category.some(productCategory => {
      const sanitizedProductCategory = sanitizeCategoryName(productCategory);
      return enabledCategories.some(categoryConfig => 
        categoriesEqual(sanitizeCategoryName(categoryConfig.category), sanitizedProductCategory)
      );
    });

    if (!hasEnabledCategory) {
      uncategorizedProducts.push(product);
    }
  });

  // Add uncategorized products
  if (uncategorizedProducts.length > 0) {
    const sortedUncategorized = uncategorizedProducts.sort((a, b) => {
      const orderA = a.display_order ?? 999999;
      const orderB = b.display_order ?? 999999;
      
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    grouped[t('categories.others', language)] = sortedUncategorized;
  }

  logCategoryOperation('ORGANIZATION_COMPLETE', {
    totalCategories: Object.keys(grouped).length,
    categories: Object.keys(grouped),
    totalProductsGrouped: Object.values(grouped).reduce((sum, products) => sum + products.length, 0),
    originalProductsCount: allProducts.length
  });

  return grouped;
}

/**
 * Filters products based on search criteria and settings
 */
export function filterProducts(
  allProducts: Product[],
  filters: ProductFilters,
  settings: FilterSettings
): FilterResult {
  logCategoryOperation('APPLYING_SEARCH_FILTERS', filters);
  
  let filtered = [...allProducts];

  // Check if there are active filters
  const hasActiveFilters = filters.query || 
    filters.status !== 'todos' || 
    filters.category !== 'todos' || 
    filters.brand !== 'todos' || 
    filters.gender !== 'todos' || 
    filters.condition !== 'todos';

  const isSearchActive = hasActiveFilters;

  // Apply filters
  if (settings.showSearch && filters.query) {
    const query = filters.query.toLowerCase();
    filtered = filtered.filter(product =>
      product.title.toLowerCase().includes(query) ||
      (product.short_description && product.short_description.toLowerCase().includes(query)) ||
      (product.brand && product.brand.toLowerCase().includes(query)) ||
      (product.category && product.category.some(cat => 
        cat.toLowerCase().includes(query)
      ))
    );
  }

  if (settings.showStatus && filters.status !== 'todos') {
    filtered = filtered.filter(product => product.status === filters.status);
  }

  if (settings.showCategories && filters.category !== 'todos') {
    filtered = filtered.filter(product => 
      product.category && product.category.some(cat => {
        const productCat = sanitizeCategoryName(cat);
        const filterCat = sanitizeCategoryName(filters.category);
        return categoriesEqual(productCat, filterCat);
      })
    );
  }

  if (settings.showBrands && filters.brand !== 'todos') {
    filtered = filtered.filter(product => product.brand === filters.brand);
  }

  if (settings.showGender && filters.gender !== 'todos') {
    filtered = filtered.filter(product => product.gender === filters.gender);
  }

  if (settings.showCondition && filters.condition !== 'todos') {
    filtered = filtered.filter(product => product.condition === filters.condition);
  }

  if (settings.showPriceRange) {
    filtered = filtered.filter(product => {
      const price = product.discounted_price || product.price;
      return price >= filters.minPrice && price <= filters.maxPrice;
    });
  }

  // Sort filtered results
  filtered = filtered.sort((a, b) => {
    const orderA = a.display_order ?? 999999;
    const orderB = b.display_order ?? 999999;
    
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  logCategoryOperation('SEARCH_RESULTS', {
    originalCount: allProducts.length,
    filteredCount: filtered.length,
    hasActiveFilters,
    appliedFilters: filters
  });

  return {
    filteredProducts: filtered,
    isSearchActive
  };
}

/**
 * Applies URL filters to products
 */
export function parseUrlFilters(
  searchParams: URLSearchParams,
  settings: any
): ProductFilters {
  const urlCategory = searchParams.get('category');
  const urlQuery = searchParams.get('query');
  
  return {
    query: urlQuery ? decodeURIComponent(urlQuery).trim() : '',
    status: searchParams.get('status') || 'todos',
    minPrice: settings.priceRange?.minPrice || 10,
    maxPrice: settings.priceRange?.maxPrice || 5000,
    category: urlCategory ? decodeURIComponent(urlCategory).trim() : 'todos',
    brand: searchParams.get('brand') || 'todos',
    gender: searchParams.get('gender') || 'todos',
    condition: searchParams.get('condition') || 'todos'
  };
}