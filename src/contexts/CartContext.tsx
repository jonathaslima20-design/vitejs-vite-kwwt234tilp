import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { toast } from 'sonner';
import type { CartItem, CartState, Product } from '@/types';

interface CartContextType {
  cart: CartState;
  addToCart: (product: Product) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
  getItemQuantity: (productId: string) => number;
  updateItemNotes: (productId: string, notes: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = 'vitrineturbo_cart';

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>({
    items: [],
    total: 0,
    itemCount: 0,
  });

  // Load cart from localStorage on mount
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(STORAGE_KEY);
      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);
        setCart(parsedCart);
      }
    } catch (error) {
      console.error('Error loading cart from localStorage:', error);
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {
      console.error('Error saving cart to localStorage:', error);
    }
  }, [cart]);

  // Calculate totals whenever items change
  useEffect(() => {
    const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    const total = cart.items.reduce((sum, item) => {
      const price = item.discounted_price || item.price;
      return sum + (price * item.quantity);
    }, 0);

    setCart(prev => ({
      ...prev,
      total,
      itemCount,
    }));
  }, [cart.items]);

  const addToCart = (product: Product) => {
    // Check if product has a price
    if (!product.price || product.price <= 0) {
      toast.error('Este produto não pode ser adicionado ao carrinho pois não possui preço definido.');
      return;
    }

    setCart(prev => {
      const existingItem = prev.items.find(item => item.id === product.id);
      
      if (existingItem) {
        // Update quantity if item already exists
        const updatedItems = prev.items.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
        
        toast.success(`Quantidade atualizada: ${product.title}`);
        return { ...prev, items: updatedItems };
      } else {
        // Add new item to cart
        const newItem: CartItem = {
          id: product.id,
          title: product.title,
          price: product.price,
          discounted_price: product.discounted_price,
          quantity: 1,
          featured_image_url: product.featured_image_url,
          short_description: product.short_description,
          is_starting_price: product.is_starting_price,
          notes: '',
        };
        
        toast.success(`Adicionado ao carrinho: ${product.title}`);
        return { ...prev, items: [...prev.items, newItem] };
      }
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => {
      const item = prev.items.find(item => item.id === productId);
      if (item) {
        toast.success(`Removido do carrinho: ${item.title}`);
      }
      
      return {
        ...prev,
        items: prev.items.filter(item => item.id !== productId)
      };
    });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setCart(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.id === productId
          ? { ...item, quantity }
          : item
      )
    }));
  };

  const clearCart = () => {
    setCart({
      items: [],
      total: 0,
      itemCount: 0,
    });
    toast.success('Carrinho limpo');
  };

  const isInCart = (productId: string): boolean => {
    return cart.items.some(item => item.id === productId);
  };

  const getItemQuantity = (productId: string): number => {
    const item = cart.items.find(item => item.id === productId);
    return item?.quantity || 0;
  };

  const updateItemNotes = (productId: string, notes: string) => {
    setCart(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.id === productId
          ? { ...item, notes }
          : item
      )
    }));
  };

  const value = {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    isInCart,
    getItemQuantity,
    updateItemNotes,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart deve ser usado dentro de um CartProvider');
  }
  return context;
};