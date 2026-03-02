function formatPrice(amount, currency) {
  if (amount == null) return 'N/A';
  const n = Number(amount);
  if (isNaN(n)) return String(amount);
  return `${currency || ''} ${n.toFixed(2)}`.trim();
}

function summarizeCancellation(cancellation) {
  if (!cancellation) return 'Cancellation information not available.';
  if (typeof cancellation === 'string') return cancellation;
  // Try common fields
  if (cancellation.freeUntil) return `Free cancellation until ${cancellation.freeUntil}`;
  if (cancellation.policy) return cancellation.policy.slice(0, 200);
  return 'Cancellation policy available; review full policy for details.';
}

module.exports = { formatPrice, summarizeCancellation };
