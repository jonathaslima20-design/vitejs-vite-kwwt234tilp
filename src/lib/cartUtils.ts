import type { CartItem } from '@/types';
import { formatCurrencyI18n, generateWhatsAppMessage, type SupportedLanguage, type SupportedCurrency } from '@/lib/i18n';

/**
 * Generate a formatted WhatsApp message for a cart order
 */
export function generateCartOrderMessage(
  cartItems: CartItem[],
  total: number,
  sellerName: string,
  currency: SupportedCurrency = 'BRL',
  language: SupportedLanguage = 'pt-BR'
): string {
  if (cartItems.length === 0) return '';

  const greeting = generateWhatsAppMessage(language, sellerName);
  
  let orderMessage = `${greeting}\n\n`;
  
  // Order header
  const orderTitles = {
    'pt-BR': '🛒 *PEDIDO DE COMPRA*',
    'en-US': '🛒 *PURCHASE ORDER*',
    'es-ES': '🛒 *ORDEN DE COMPRA*',
  };
  
  orderMessage += `${orderTitles[language] || orderTitles['pt-BR']}\n`;
  orderMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  // Add each item
  cartItems.forEach((item, index) => {
    const price = item.discounted_price || item.price;
    const itemTotal = price * item.quantity;
    
    orderMessage += `${index + 1}. *${item.title}*\n`;
    
    const quantityLabels = {
      'pt-BR': 'Quantidade',
      'en-US': 'Quantity',
      'es-ES': 'Cantidad',
    };
    
    const unitPriceLabels = {
      'pt-BR': 'Preço unitário',
      'en-US': 'Unit price',
      'es-ES': 'Precio unitario',
    };
    
    const subtotalLabels = {
      'pt-BR': 'Subtotal',
      'en-US': 'Subtotal',
      'es-ES': 'Subtotal',
    };
    
    orderMessage += `   ${quantityLabels[language] || quantityLabels['pt-BR']}: ${item.quantity}\n`;
    orderMessage += `   ${unitPriceLabels[language] || unitPriceLabels['pt-BR']}: ${formatCurrencyI18n(price, currency, language)}\n`;
    orderMessage += `   ${subtotalLabels[language] || subtotalLabels['pt-BR']}: ${formatCurrencyI18n(itemTotal, currency, language)}\n`;
    
    // Add notes if they exist
    if (item.notes && item.notes.trim()) {
      const notesLabels = {
        'pt-BR': '📝 Observação',
        'en-US': '📝 Notes',
        'es-ES': '📝 Observación',
      };
      orderMessage += `   ${notesLabels[language] || notesLabels['pt-BR']}: ${item.notes}\n`;
    }
    
    orderMessage += `\n`;
  });

  // Order footer
  orderMessage += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  
  const totalLabels = {
    'pt-BR': '💰 *TOTAL',
    'en-US': '💰 *TOTAL',
    'es-ES': '💰 *TOTAL',
  };
  
  orderMessage += `${totalLabels[language] || totalLabels['pt-BR']}: ${formatCurrencyI18n(total, currency, language)}*\n\n`;
  
  const footerMessages = {
    'pt-BR': 'Gostaria de finalizar este pedido. Aguardo retorno com informações sobre pagamento e entrega.',
    'en-US': 'I would like to finalize this order. I await your response with payment and delivery information.',
    'es-ES': 'Me gustaría finalizar este pedido. Espero su respuesta con información de pago y entrega.',
  };
  
  orderMessage += footerMessages[language] || footerMessages['pt-BR'];

  return orderMessage;
}

/**
 * Calculate cart statistics
 */
export function calculateCartStats(cartItems: CartItem[]) {
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = cartItems.reduce((sum, item) => {
    const price = item.discounted_price || item.price;
    return sum + (price * item.quantity);
  }, 0);

  return { itemCount, total };
}

/**
 * Validate cart item before adding
 */
export function validateCartItem(item: CartItem): boolean {
  return !!(
    item.id &&
    item.title &&
    item.price > 0 &&
    item.quantity > 0
  );
}