import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Loader } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Product } from '@/types';
import { logCategoryOperation, sanitizeCategoryName } from '@/lib/categoryUtils';
import CorretorHeader from '@/components/corretor/CorretorHeader';
import PromotionalBanner from '@/components/corretor/PromotionalBanner';
import ProductSearch from '@/components/product/ProductSearch';
import ShareCategoryButton from '@/components/corretor/ShareCategoryButton';
import ProductCard from '@/components/product/ProductCard';
import { Link } from 'react-router-dom';
import { useCorretorData } from '@/hooks/useCorretorData';
import { useProductData } from '@/hooks/useProductData';
import { useProductSearch } from '@/hooks/useProductSearch';
import { 
  organizeProductsByCategory, 
  type GroupedProducts 
} from '@/utils/productDisplayUtils';

// Configuração de paginação para busca
const SEARCH_PRODUCTS_PER_PAGE = 24;

export default function CorretorPage() {
  const { slug } = useParams();
  const [groupedProducts, setGroupedProducts] = useState<GroupedProducts>({});
  const [connectionError, setConnectionError] = useState(false);
  const [language, setLanguage] = useState<string>('pt-BR');
  const [currency, setCurrency] = useState<string>('BRL');

  // Use custom hooks for data management
  const { corretor, loading: corretorLoading, error: corretorError } = useCorretorData({ slug });
  const { 
    allProducts, 
    categorySettings, 
    settings, 
    loading: productLoading, 
    error: productError 
  } = useProductData({ 
    userId: corretor?.id || '', 
    language: language 
  });

  // Use custom hook for search functionality
  const {
    filteredProducts,
    isSearchActive,
    filters,
    searchDisplayLimit,
    handleSearch,
    handleLoadMore
  } = useProductSearch({
    allProducts,
    settings,
    searchProductsPerPage: SEARCH_PRODUCTS_PER_PAGE
  });
  // Combine loading and error states
  const loading = corretorLoading || productLoading;
  const error = corretorError || productError;
  
  // Update language and currency when corretor data loads
  useEffect(() => {
    if (corretor) {
      setLanguage(corretor.language || 'pt-BR');
      setCurrency(corretor.currency || 'BRL');
    }
  }, [corretor]);
  
  // Reorganizar produtos quando dados mudam
  useEffect(() => {
    if (allProducts.length > 0) {
      if (isSearchActive) {
        logCategoryOperation('SEARCH_MODE_ACTIVE', { 
          productsCount: filteredProducts.length 
        });
      } else {
        logCategoryOperation('ORGANIZING_PRODUCTS', { 
          totalProducts: allProducts.length,
          categorySettingsCount: categorySettings.length 
        });
        const grouped = organizeProductsByCategory(allProducts, categorySettings, language);
        setGroupedProducts(grouped);
      }
    }
  }, [allProducts, categorySettings, isSearchActive, filteredProducts, language]);


  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Carregando Vitrine...</p>
      </div>
    );
  }

  if (error || !corretor) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <h2 className="text-2xl font-bold mb-4">
          {error?.includes('não encontrado') ? 'Usuário não encontrado' : 'Erro ao carregar vitrine'}
        </h2>
        <p className="text-muted-foreground mb-6 text-center">
          {error || 'O usuário que você está procurando não existe ou não está disponível.'}
        </p>
        <Button asChild>
          <Link to="/">Voltar para a página inicial</Link>
        </Button>
      </div>
    );
  }

  // Decidir qual visualização mostrar
  const showGroupedView = Object.keys(groupedProducts).length > 0 && !isSearchActive;
  const productsToShow = isSearchActive ? filteredProducts : allProducts;

  logCategoryOperation('DISPLAY_DECISION', {
    showGroupedView,
    isSearchActive,
    groupedCategoriesCount: Object.keys(groupedProducts).length,
    filteredProductsCount: filteredProducts.length,
    allProductsCount: allProducts.length
  });

  return (
    <div className="flex-1">
      <CorretorHeader corretor={corretor} />

      {settings?.showFilters && (
        <div className="container mx-auto px-5 mb-8">
          <ProductSearch 
            onFiltersChange={handleSearch}
            products={allProducts} 
            currency={currency as any}
            language={language as any}
            settings={{
              showSearch: settings.showSearch,
              showPriceRange: settings.showPriceRange,
              showCategories: settings.showCategories,
              showBrands: settings.showBrands,
              showGender: settings.showGender,
              showFilters: settings.showFilters,
              showStatus: settings.showStatus,
              showCondition: settings.showCondition,
              priceRange: settings.priceRange
            }}
          />
        </div>
      )}

      <PromotionalBanner corretor={corretor} />
      
      <div className="container mx-auto px-5 mb-16">
        {showGroupedView ? (
          // Visualização agrupada por categoria
          <div className="space-y-8">
            {Object.entries(groupedProducts).map(([category, categoryProducts]) => (
              <div key={category} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">
                    {category}
                  </h2>
                  <ShareCategoryButton 
                    corretorSlug={corretor.slug || ''} 
                    categoryName={category}
                    className="opacity-60 hover:opacity-100 transition-opacity"
                  />
                </div>
                
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                  {categoryProducts.map((product, index) => (
                    <ProductCard 
                      key={product.id} 
                      product={product} 
                      corretorSlug={corretor.slug || ''} 
                      index={index}
                      currency={corretor.currency || 'BRL'}
                      locale={corretor.language || 'pt-BR'}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          // Visualização de lista (busca ou sem categorias)
          <>
            {productsToShow.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">
                  {isSearchActive
                    ? 'Nenhum produto encontrado com os filtros selecionados.' 
                    : 'Nenhum produto disponível no momento.'
                  }
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                {productsToShow.slice(0, searchDisplayLimit).map((product, index) => (
                  <ProductCard 
                    key={product.id} 
                    product={product} 
                    corretorSlug={corretor.slug || ''} 
                    index={index}
                    currency={corretor?.currency || 'BRL'}
                    locale={corretor?.language || 'pt-BR'}
                  />
                ))}
              </div>
            )}
            
            {productsToShow.length > searchDisplayLimit && (
              <div className="text-center mt-8">
                <Button onClick={handleLoadMore}>
                  Carregar Mais Produtos
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}