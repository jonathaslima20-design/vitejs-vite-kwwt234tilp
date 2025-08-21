import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { syncUserCategoriesWithStorefrontSettings } from '@/lib/utils';
import { db } from '@/lib/db';
import type { Product } from '@/types';

interface UseProductListManagementProps {
  userId?: string;
}

interface UseProductListManagementReturn {
  products: Product[];
  filteredProducts: Product[];
  loading: boolean;
  searchQuery: string;
  statusFilter: string;
  categoryFilter: string;
  availableCategories: string[];
  updatingProductId: string | null;
  reordering: boolean;
  isReorderModeActive: boolean;
  selectedProducts: Set<string>;
  bulkActionLoading: boolean;
  canReorder: boolean;
  allSelected: boolean;
  someSelected: boolean;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (status: string) => void;
  setCategoryFilter: (category: string) => void;
  setIsReorderModeActive: (active: boolean) => void;
  setSelectedProducts: (products: Set<string>) => void;
  toggleProductVisibility: (productId: string, currentVisibility: boolean) => Promise<void>;
  handleSelectProduct: (productId: string, checked: boolean) => void;
  handleSelectAll: (checked: boolean) => void;
  handleBulkVisibilityToggle: (visible: boolean) => Promise<void>;
  handleBulkCategoryChange: (newCategories: string[]) => Promise<void>;
  handleBulkBrandChange: (newBrand: string) => Promise<void>;
  handleBulkDelete: () => Promise<void>;
  handleDragEnd: (result: any) => Promise<void>;
  refreshProducts: () => Promise<void>;
}

export function useProductListManagement({ userId }: UseProductListManagementProps): UseProductListManagementReturn {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [categoryFilter, setCategoryFilter] = useState('todas');
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [updatingProductId, setUpdatingProductId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [isReorderModeActive, setIsReorderModeActive] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  // Derived states
  const canReorder = categoryFilter !== 'todas' && filteredProducts.length > 1;
  const allSelected = filteredProducts.length > 0 && filteredProducts.every(p => selectedProducts.has(p.id));
  const someSelected = selectedProducts.size > 0;

  // Fetch products
  const fetchProducts = async () => {
    if (!userId) return;

    try {
      const { data, error } = await db.fetch(
        supabase
          .from('products')
          .select('*')
          .eq('user_id', userId)
          .order('display_order', { ascending: true, nullsLast: true })
          .order('created_at', { ascending: false })
      );

      if (error) throw error;
      setProducts(data || []);

      // Extract unique categories
      const categories = new Set<string>();
      data?.forEach(product => {
        if (product.category && Array.isArray(product.category)) {
          product.category.forEach(cat => categories.add(cat));
        }
      });
      setAvailableCategories(Array.from(categories).sort());
    } catch (error) {
      console.error('Error fetching products:', error);
      toast.error('Erro ao carregar produtos. Tentando novamente...');
      
      // Retry after a delay
      setTimeout(() => fetchProducts(), 2000);
    } finally {
      setLoading(false);
    }
  };

  // Filter products based on current filters
  const filterProducts = () => {
    let filtered = [...products];

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(product =>
        product.title.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        (product.category && product.category.some(cat => 
          cat.toLowerCase().includes(query)
        )) ||
        (product.brand && product.brand.toLowerCase().includes(query))
      );
    }

    // Filter by status
    if (statusFilter !== 'todos') {
      if (statusFilter === 'visiveis') {
        filtered = filtered.filter(product => product.is_visible_on_storefront);
      } else if (statusFilter === 'ocultos') {
        filtered = filtered.filter(product => !product.is_visible_on_storefront);
      }
    }

    // Filter by category
    if (categoryFilter !== 'todas') {
      filtered = filtered.filter(product => 
        product.category && product.category.includes(categoryFilter)
      );
      
      // Sort by display_order when filtering by category
      filtered.sort((a, b) => {
        const orderA = a.display_order ?? 999999;
        const orderB = b.display_order ?? 999999;
        return orderA - orderB;
      });
    }

    setFilteredProducts(filtered);
  };

  // Toggle product visibility
  const toggleProductVisibility = async (productId: string, currentVisibility: boolean) => {
    try {
      setUpdatingProductId(productId);

      const { error } = await supabase
        .from('products')
        .update({ is_visible_on_storefront: !currentVisibility })
        .eq('id', productId)
        .eq('user_id', userId);

      if (error) throw error;

      // Update local state
      setProducts(prev => prev.map(product => 
        product.id === productId 
          ? { ...product, is_visible_on_storefront: !currentVisibility }
          : product
      ));

      toast.success(
        !currentVisibility 
          ? 'Produto ativado na vitrine' 
          : 'Produto removido da vitrine'
      );
    } catch (error) {
      console.error('Error updating product visibility:', error);
      toast.error('Erro ao atualizar visibilidade do produto');
    } finally {
      setUpdatingProductId(null);
    }
  };

  // Handle product selection
  const handleSelectProduct = (productId: string, checked: boolean) => {
    setSelectedProducts(prev => {
      const newSet = new Set(prev);
      if (checked) {
        newSet.add(productId);
      } else {
        newSet.delete(productId);
      }
      return newSet;
    });
  };

  // Handle select all
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedProducts(new Set(filteredProducts.map(p => p.id)));
    } else {
      setSelectedProducts(new Set());
    }
  };

  // Bulk visibility toggle
  const handleBulkVisibilityToggle = async (visible: boolean) => {
    try {
      setBulkActionLoading(true);
      const selectedIds = Array.from(selectedProducts);

      const { error } = await supabase
        .from('products')
        .update({ is_visible_on_storefront: visible })
        .in('id', selectedIds)
        .eq('user_id', userId);

      if (error) throw error;

      // Update local state
      setProducts(prev => prev.map(product => 
        selectedIds.includes(product.id) 
          ? { ...product, is_visible_on_storefront: visible }
          : product
      ));

      setSelectedProducts(new Set());
      
      // Force sync categories after bulk visibility change
      if (userId) {
        try {
          await syncUserCategoriesWithStorefrontSettings(userId);
        } catch (syncError) {
          console.warn('Category sync warning:', syncError);
        }
      }
      
      toast.success(`${selectedIds.length} produtos ${visible ? 'ativados' : 'ocultados'} na vitrine`);
    } catch (error) {
      console.error('Error updating bulk visibility:', error);
      toast.error('Erro ao atualizar visibilidade dos produtos');
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Bulk category change
  const handleBulkCategoryChange = async (newCategories: string[]) => {
    try {
      setBulkActionLoading(true);
      const selectedIds = Array.from(selectedProducts);

      const { error } = await supabase
        .from('products')
        .update({ category: newCategories })
        .in('id', selectedIds)
        .eq('user_id', userId);

      if (error) throw error;

      // Update local state
      setProducts(prev => prev.map(product => 
        selectedIds.includes(product.id) 
          ? { ...product, category: newCategories }
          : product
      ));

      setSelectedProducts(new Set());
      toast.success(`Categoria atualizada para ${selectedIds.length} produtos`);
    } catch (error) {
      console.error('Error updating bulk category:', error);
      toast.error('Erro ao atualizar categoria dos produtos');
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Bulk brand change
  const handleBulkBrandChange = async (newBrand: string) => {
    try {
      setBulkActionLoading(true);
      const selectedIds = Array.from(selectedProducts);

      const { error } = await supabase
        .from('products')
        .update({ brand: newBrand })
        .in('id', selectedIds)
        .eq('user_id', userId);

      if (error) throw error;

      // Update local state
      setProducts(prev => prev.map(product => 
        selectedIds.includes(product.id) 
          ? { ...product, brand: newBrand }
          : product
      ));

      setSelectedProducts(new Set());
      toast.success(`Marca atualizada para ${selectedIds.length} produtos`);
    } catch (error) {
      console.error('Error updating bulk brand:', error);
      toast.error('Erro ao atualizar marca dos produtos');
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Bulk delete
  const handleBulkDelete = async () => {
    try {
      setBulkActionLoading(true);
      const selectedIds = Array.from(selectedProducts);

      // Get products to delete (to remove images from storage)
      const productsToDelete = products.filter(p => selectedIds.includes(p.id));

      // Delete images from storage
      for (const product of productsToDelete) {
        const { data: images } = await supabase
          .from('product_images')
          .select('url')
          .eq('product_id', product.id);

        if (images) {
          for (const image of images) {
            const fileName = image.url.split('/').pop();
            if (fileName) {
              await supabase.storage
                .from('public')
                .remove([`products/${fileName}`]);
            }
          }
        }
      }

      // Delete products
      const { error } = await supabase
        .from('products')
        .delete()
        .in('id', selectedIds)
        .eq('user_id', userId);

      if (error) throw error;

      // Update local state
      setProducts(prev => prev.filter(product => !selectedIds.includes(product.id)));
      setSelectedProducts(new Set());
      
      toast.success(`${selectedIds.length} produtos excluídos com sucesso`);
    } catch (error) {
      console.error('Error deleting products:', error);
      toast.error('Erro ao excluir produtos');
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Handle drag and drop reordering
  const handleDragEnd = async (result: any) => {
    if (!result.destination) return;

    const sourceIndex = result.source.index;
    const destinationIndex = result.destination.index;

    if (sourceIndex === destinationIndex) return;

    try {
      setReordering(true);

      // Create a copy of the filtered products array
      const items = Array.from(filteredProducts);
      const [reorderedItem] = items.splice(sourceIndex, 1);
      items.splice(destinationIndex, 0, reorderedItem);

      // Update local state immediately for better UX
      setFilteredProducts(items);

      // Update display_order for all products in the current category
      const updates = items.map((product, index) => ({
        id: product.id,
        display_order: index,
        user_id: userId
      }));

      // Update each product individually to avoid conflicts
      for (const update of updates) {
        const { error } = await supabase
          .from('products')
          .update({ display_order: update.display_order })
          .eq('id', update.id)
          .eq('user_id', userId);

        if (error) {
          console.error('Error updating product order:', error);
          throw error;
        }
      }

      // Update the main products array
      setProducts(prev => prev.map(product => {
        const update = updates.find(u => u.id === product.id);
        return update ? { ...product, display_order: update.display_order } : product;
      }));

      toast.success('Ordem dos produtos atualizada com sucesso');
    } catch (error) {
      console.error('Error reordering products:', error);
      toast.error('Erro ao reordenar produtos');
      // Revert the local state change
      filterProducts();
    } finally {
      setReordering(false);
    }
  };

  // Refresh products
  const refreshProducts = async () => {
    await fetchProducts();
  };

  // Effects
  useEffect(() => {
    if (userId) {
      fetchProducts();
    }
  }, [userId]);

  useEffect(() => {
    filterProducts();
  }, [products, searchQuery, statusFilter, categoryFilter]);

  // Reset reorder mode when filters change
  useEffect(() => {
    setIsReorderModeActive(false);
    setSelectedProducts(new Set()); // Clear selections when filters change
  }, [categoryFilter, searchQuery, statusFilter]);

  return {
    products,
    filteredProducts,
    loading,
    searchQuery,
    statusFilter,
    categoryFilter,
    availableCategories,
    updatingProductId,
    reordering,
    isReorderModeActive,
    selectedProducts,
    bulkActionLoading,
    canReorder,
    allSelected,
    someSelected,
    setSearchQuery,
    setStatusFilter,
    setCategoryFilter,
    setIsReorderModeActive,
    setSelectedProducts,
    toggleProductVisibility,
    handleSelectProduct,
    handleSelectAll,
    handleBulkVisibilityToggle,
    handleBulkCategoryChange,
    handleBulkBrandChange,
    handleBulkDelete,
    handleDragEnd,
    refreshProducts,
  };
}