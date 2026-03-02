// simple date helpers
function isValidISODate(str) {
  if (!str || typeof str !== 'string') return false;
  const d = new Date(str);
  if (isNaN(d)) return false;
  // verify format
  return /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function isCheckOutAfterCheckIn(checkIn, checkOut) {
  if (!isValidISODate(checkIn) || !isValidISODate(checkOut)) return false;
  return new Date(checkOut) > new Date(checkIn);
}

export { isValidISODate, isCheckOutAfterCheckIn };
