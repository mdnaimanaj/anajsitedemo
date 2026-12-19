export interface WhatsAppOrderItem {
  productName: string;
  unit: string;
  quantity: number;
}

export interface WhatsAppOrderInput {
  orderNumber: string;
  businessType: 'grocery' | 'wholesale';
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
  createdAt: string;
  items: WhatsAppOrderItem[];
}

export function sanitizePhoneForWhatsApp(rawNumber: string): string {
  return rawNumber.replace(/[^\d]/g, '');
}

export function buildOrderWhatsAppMessage(input: WhatsAppOrderInput): string {
  const productList = input.items
    .map((item, idx) => `${idx + 1}. ${item.productName} (${item.unit}) x ${item.quantity}`)
    .join('\n');

  const notesText = input.notes.trim() || 'N/A';

  if (input.businessType === 'grocery') {
    return [
      'NEW GROCERY ORDER',
      '',
      `Order ID: ${input.orderNumber}`,
      '',
      `Customer Name: ${input.customerName}`,
      '',
      `Phone: ${input.customerPhone}`,
      '',
      `Address: ${input.customerAddress}`,
      '',
      'Products:',
      productList,
      '',
      `Additional Notes: ${notesText}`,
      '',
      `Order Date: ${input.createdAt}`,
      '',
      'Please contact the customer to confirm the order and discuss pricing.',
    ].join('\n');
  }

  return [
    'NEW WHOLESALE ORDER',
    '',
    `Order ID: ${input.orderNumber}`,
    '',
    `Customer Name: ${input.customerName}`,
    '',
    `Phone: ${input.customerPhone}`,
    '',
    `Address: ${input.customerAddress}`,
    '',
    'Products:',
    productList,
    '',
    `Additional Notes: ${notesText}`,
    '',
    `Order Date: ${input.createdAt}`,
    '',
    'Please contact the customer to confirm the order and discuss wholesale pricing.',
  ].join('\n');
}

export function buildWhatsAppClickToChatUrl(
  rawManagerNumber: string,
  orderInput: WhatsAppOrderInput
): { whatsappUrl: string; destinationConfigured: boolean } {
  const cleanDigits = sanitizePhoneForWhatsApp(rawManagerNumber);
  const message = buildOrderWhatsAppMessage(orderInput);
  const encodedText = encodeURIComponent(message);

  if (cleanDigits.length >= 8) {
    return {
      whatsappUrl: `https://wa.me/${cleanDigits}?text=${encodedText}`,
      destinationConfigured: true,
    };
  }

  return {
    whatsappUrl: `https://wa.me/?text=${encodedText}`,
    destinationConfigured: false,
  };
}
