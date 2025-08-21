import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';

interface DiscountPriceInputProps {
  originalPrice: string;
  discountedPrice: string;
  onOriginalPriceChange: (value: string) => void;
  onDiscountedPriceChange: (value: string) => void;
  currency?: string;
  locale?: string;
  isOptional?: boolean;
}

export function DiscountPriceInput({
  originalPrice,
  discountedPrice,
  onOriginalPriceChange,
  onDiscountedPriceChange,
  currency = 'BRL',
  locale = 'pt-BR',
  isOptional = false
}: DiscountPriceInputProps) {
  const [showDiscount, setShowDiscount] = useState(false);

  // Show discount field if there's already a discounted price
  useEffect(() => {
    if (discountedPrice) {
      setShowDiscount(true);
    }
  }, [discountedPrice]);

  // Calculate discount percentage
  const getDiscountPercentage = () => {
    if (!originalPrice || !discountedPrice) return null;
    
    const original = parseFloat(originalPrice.replace(/[^\d,]/g, '').replace(',', '.'));
    const discounted = parseFloat(discountedPrice.replace(/[^\d,]/g, '').replace(',', '.'));
    
    if (original > 0 && discounted > 0 && discounted < original) {
      return Math.round(((original - discounted) / original) * 100);
    }
    
    return null;
  };

  const discountPercentage = getDiscountPercentage();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">
            {isOptional ? 'Preço Original (opcional)' : 'Preço Original'}
          </Label>
          <Input
            id="price"
            placeholder={isOptional ? "Deixe em branco se não houver preço" : "0,00"}
            value={originalPrice}
            onChange={(e) => onOriginalPriceChange(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Label htmlFor="discounted_price">Preço com Desconto</Label>
            {discountPercentage && (
              <Badge variant="secondary" className="text-xs">
                -{discountPercentage}% OFF
              </Badge>
            )}
          </div>
          {showDiscount ? (
            <div className="space-y-2">
              <Input
                id="discounted_price"
                placeholder="0,00"
                value={discountedPrice}
                onChange={(e) => onDiscountedPriceChange(e.target.value)}
              />
              <button
                type="button"
                onClick={() => {
                  setShowDiscount(false);
                  onDiscountedPriceChange('');
                }}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Remover desconto
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDiscount(true)}
              className="w-full h-10 border border-dashed border-muted-foreground/50 rounded-md text-sm text-muted-foreground hover:border-muted-foreground hover:text-foreground transition-colors"
              disabled={!originalPrice}
            >
              + Adicionar preço com desconto
            </button>
          )}
        </div>
      </div>

      {/* Price Preview */}
      {originalPrice && (
        <div className="p-3 bg-muted/50 rounded-lg">
          <Label className="text-xs text-muted-foreground">Preview do preço:</Label>
          <div className="mt-1">
            {discountedPrice ? (
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground line-through">
                  {originalPrice}
                </div>
                <div className="text-lg font-bold text-primary">
                  {discountedPrice}
                </div>
              </div>
            ) : (
              <div className="text-lg font-bold text-primary">
                {originalPrice}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}