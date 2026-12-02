// Números nacionais usam o DDI brasileiro; números internacionais explícitos são preservados.
export function telefoneWhatsApp(value) {
  const raw = String(value ?? '').trim();
  if (!raw || /[^\d\s()+.\-]/.test(raw)) return null;
  let digits = raw.replace(/\D/g, '');
  const international = raw.startsWith('+') || raw.startsWith('00');
  if (raw.startsWith('00')) digits = digits.slice(2);
  if (international) return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  if (/^[1-9]{2}\d{8,9}$/.test(digits)) return `55${digits}`;
  if (/^55[1-9]{2}\d{8,9}$/.test(digits)) return digits;
  return null;
}

export function contatoPedido(order) {
  const phone = telefoneWhatsApp(order.telefone);
  if (!phone) return null;
  const message = `Olá! Somos do restaurante e gostaríamos de falar com você sobre o pedido #${order.id}.`;
  return { url: `https://wa.me/${phone}?text=${encodeURIComponent(message)}`, message };
}
