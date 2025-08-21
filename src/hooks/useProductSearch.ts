import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { filterProducts, parseUrlFilters, type ProductFilters } from '@/utils/productDisplayUtils';
import { logCategoryOperation, sanitizeCategoryName } from '@/lib/categoryUtils';
import type { Product } from '@/types';

interface UseProductSearchProps {
  allProducts: Product[];
  settings: any;
  searchProductsPerPage?: number;
}

interface UseProductSearchReturn {
  filteredProducts: Product[];
  isSearchActive: boolean;
  filters: ProductFilters;
  searchDisplayLimit: number;
  handleSearch: (newFilters: ProductFilters) => void;
  handleLoadMore: () => void;
  setFilters: (filters: ProductFilters) => void;
}

/**
 * Custom hook for managing product search and filtering
 */
export function useProductSearch({
  allProducts,
  settings,
  searchProductsPerPage = 24
}: UseProductSearchProps): UseProductSearchReturn {
  const [searchParams] = useSearchParams();
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchDisplayLimit, setSearchDisplayLimit] = useState(searchProductsPerPage);
  const [filters, setFilters] = useState<ProductFilters>({
    query: '',
    status: 'todos',
    minPrice: 10,
    maxPrice: 5000,
    category: 'todos',
    brand: 'todos',
    gender: 'todos',
    condition: 'todos'
  });

  // Initialize filtered products
  useEffect(() => {
    setFilteredProducts(allProducts);
  }, [allProducts]);

  // Apply URL filters when products and settings are loaded
  useEffect(() => {
    if (allProducts.length > 0 && settings) {
      const urlCategory = searchParams.get('category');
      const urlQuery = searchParams.get('query');
      
      if (urlCategory || urlQuery) {
        logCategoryOperation('APPLYING_URL_FILTERS', { 
          urlCategory, 
          urlQuery,
          productsLoaded: allProducts.length,
          settingsLoaded: !!settings
        });
        
        const urlFilters = parseUrlFilters(searchParams, settings);
        
        handleSearch(urlFilters);
      }
    }
  }, [allProducts, settings, searchParams]);

  const handleSearch = (newFilters: ProductFilters) => {
    // Update filters state
    setFilters(newFilters);
    
    // Use the extracted filter function
    const result = filterProducts(allProducts, newFilters, settings);
    setFilteredProducts(result.filteredProducts);
    setIsSearchActive(result.isSearchActive);
    setSearchDisplayLimit(searchProductsPerPage);
  };

  const handleLoadMore = () => {
    setSearchDisplayLimit(prev => prev + searchProductsPerPage);
  };

  return {
    filteredProducts,
    isSearchActive,
    filters,
    searchDisplayLimit,
    handleSearch,
    handleLoadMore,
    setFilters
  };
}