// Lightweight slot parser for dates, destination, adults, rooms.
const months = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

const DEST_CODES = {
  // Asia
  singapore: 'SIN', bangkok: 'BKK', 'kuala lumpur': 'KUL', 'ho chi minh': 'SGN',
  delhi: 'DEL', mumbai: 'BOM', bangkok: 'BKK', 'hong kong': 'HKG',
  tokyo: 'NRT', seoul: 'ICN', shanghai: 'PVG', 'phuket': 'HKT',
  
  // Middle East
  dubai: 'DXB', 'abu dhabi': 'AUH', riyadh: 'RUH', 'saudi arabia': 'RUH',
  jeddah: 'JED', doha: 'DOH', qatar: 'DOH', 'kuwait': 'KWI',
  
  // Europe
  london: 'LHR', paris: 'CDG', barcelona: 'BCN', amsterdam: 'AMS',
  berlin: 'BER', rome: 'FCO', madrid: 'MAD', zurich: 'ZRH',
  
  // Americas
  'new york': 'JFK', 'los angeles': 'LAX', toronto: 'YYZ', 'mexico city': 'MEX'
};

function normalizeDateInput(text) {
  text = text.trim();
  // ISO
  const iso = text.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (iso) return iso[1];
  // DD/MM/YYYY
  const dmy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${mm}-${dd}`;
  }
  // e.g. 10 Mar or March 10
  const words = text.toLowerCase().match(/^(\d{1,2})\s*(?:of\s*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:\s+(\d{4}))?/i);
  if (words) {
    const day = words[1].padStart(2, '0');
    const mon = months[words[2].slice(0,3).toLowerCase()];
    const year = words[3] || new Date().getFullYear();
    return `${year}-${mon}-${day}`;
  }
  return null;
}

function parseDates(text) {
  // natural range like '12th to 14th March'
  const range = text.match(/(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:of\s*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))?\s*(?:to|-)\s*(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:of\s*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i);
  if (range) {
    const day1 = range[1].padStart(2,'0');
    const mon1 = range[2] ? months[range[2].slice(0,3).toLowerCase()] : null;
    const day2 = range[3].padStart(2,'0');
    const mon2 = months[range[4].slice(0,3).toLowerCase()];
    const year = new Date().getFullYear();
    const m1 = mon1 || mon2;
    return { checkIn: `${year}-${m1}-${day1}`, checkOut: `${year}-${mon2}-${day2}` };
  }

  const matches = text.match(/(\d{4}-\d{2}-\d{2})/g) || [];
  if (matches.length >= 2) return { checkIn: matches[0], checkOut: matches[1] };
  if (matches.length === 1) return { checkIn: matches[0], checkOut: null };
  // try from ... to ... segments
  const fromTo = text.match(/from\s+([^,]+?)\s+to\s+([^,\.]+)/i);
  if (fromTo) {
    const a = normalizeDateInput(fromTo[1]) || null;
    const b = normalizeDateInput(fromTo[2]) || null;
    return { checkIn: a, checkOut: b };
  }
  return { checkIn: null, checkOut: null };
}

function mapDestinationToCode(name) {
  if (!name) return null;
  const key = name.toLowerCase().trim();
  return DEST_CODES[key] || null;
}

function parseSlots(text) {
  const t = text.trim();
  const lower = t.toLowerCase();
  let destMatch = t.match(/in ([A-Za-z\s]{2,60})(?=\s|$)/i) || t.match(/to ([A-Za-z\s]{2,60})(?=\s|$)/i);
  let destinationName = destMatch ? destMatch[1].trim() : null;
  // if no preposition and text is a simple word / phrase, treat as destination
  if (!destinationName && /^[A-Za-z\s]+$/.test(t) && t.length <= 60) {
    destinationName = t;
  }
  if (destinationName) {
    // strip trailing prepositions
    destinationName = destinationName.replace(/\b(from|on|from)\b$/i, '').trim();
  }
  const destinationCode = mapDestinationToCode(destinationName);

  const dates = parseDates(t);
  const adultsMatch = lower.match(/(\d+)\s*adult/);
  const roomsMatch = lower.match(/(\d+)\s*room/);
  const adults = adultsMatch ? Number(adultsMatch[1]) : null;
  const rooms = roomsMatch ? Number(roomsMatch[1]) : null;

  return Object.assign({ destinationName, destinationCode, adults, rooms }, dates);
}

export { parseSlots, normalizeDateInput, mapDestinationToCode };
