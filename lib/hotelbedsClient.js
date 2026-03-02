import crypto from 'crypto';

const API_KEY = process.env.HOTELBEDS_API_KEY || '';
const API_SECRET = process.env.HOTELBEDS_API_SECRET || '';
const ENV = (process.env.HOTELBEDS_ENV || 'test').toLowerCase();

const BASES = {
  test: 'https://api.test.hotelbeds.com',
  live: 'https://api.hotelbeds.com',
};

function getBase() {
  return BASES[ENV] || BASES.test;
}

function getSignature(apiKey = API_KEY, secret = API_SECRET, timestampSeconds) {
  const ts = String(timestampSeconds);
  const input = String(apiKey) + String(secret) + ts;
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

async function hbFetch(path, { method = 'GET', body, headers = {}, retry = 3 } = {}) {
  const base = getBase();
  const url = path.startsWith('http') ? path : `${base}${path}`;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = getSignature(API_KEY, API_SECRET, timestamp);

  const finalHeaders = Object.assign({
    'Api-key': API_KEY,
    'X-Signature': signature,
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  }, headers);

  let attempt = 0;
  while (attempt <= retry) {
    try {
      const res = await fetch(url, {
        method,
        headers: finalHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (res.status === 429 && attempt < retry) {
        const wait = Math.pow(2, attempt) * 500; // backoff
        console.warn(`Rate limited, retrying after ${wait}ms`);
        await new Promise(r => setTimeout(r, wait));
        attempt++;
        continue;
      }

      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch (e) { /* ignore */ }
      return { ok: res.ok, status: res.status, text, json };
    } catch (err) {
      if (attempt >= retry) throw err;
      const wait = Math.pow(2, attempt) * 300;
      await new Promise(r => setTimeout(r, wait));
      attempt++;
    }
  }
}

async function getStatus() {
  return hbFetch('/hotel-api/1.0/status', { method: 'GET' });
}

async function searchHotels({ destination, checkIn, checkOut, adults = 1, rooms = 1 } = {}) {
  // `destination` may already be a code or a name. Use code when provided.
  const destPart = destination ? (destination.toUpperCase() === destination && destination.length === 3
    ? { code: destination }
    : { name: destination })
    : {};
  const numRooms = Number(rooms) || 1;
  const totalAdults = Number(adults) || 1;
  const baseAdultsPerRoom = Math.floor(totalAdults / numRooms);
  const remainder = totalAdults % numRooms;
  const occupancies = Array.from({ length: numRooms }).map((_, i) => ({
    adults: baseAdultsPerRoom + (i < remainder ? 1 : 0),
    children: 0
  }));

  const body = {
    stay: { checkIn, checkOut },
    occupancies,
    destination: destPart
  };

  console.log('Searching hotels with (body):', JSON.stringify(body));
  const res = await hbFetch('/hotel-api/1.0/hotels', { method: 'POST', body });
  console.log('Hotelbeds response status:', res.status, 'ok:', res.ok);
  console.log('Response JSON:', JSON.stringify(res.json).substring(0, 500)); // Log first 500 chars

  // Map top 3 results if available
  // API returns: { hotels: { hotels: [ { code, name, ... }, ... ] } }
  const items = res.json && res.json.hotels && Array.isArray(res.json.hotels.hotels) 
    ? res.json.hotels.hotels 
    : null;
    
  if (!items || !Array.isArray(items)) {
    console.log('No valid items array found, returning raw response');
    return { ok: res.ok, status: res.status, raw: res.json || res.text };
  }

  const mapped = (items || []).slice(0, 3).map((h, idx) => {
    const hotelCode = h.code || h.hotelCode || h.hotel && h.hotel.code;
    const name = h.name || (h.hotel && h.hotel.name) || '';
    const categoryName = h.categoryName || (h.hotel && h.hotel.categoryName) || 'Unrated';
    const destinationName = h.destinationName || '';
    const location = (h.hotel && h.hotel.content && h.hotel.content.address) || (h.address) || 'Location not available';
    const category = h.category || (h.hotel && h.hotel.category) || null;
    const images = (h.hotel && h.hotel.images) || [];
    
    // Parse rooms array from API response
    const roomsArray = h.roomTypes || h.rooms || [];
    console.log(`Hotel ${idx}: ${name} - rooms:`, JSON.stringify(roomsArray).substring(0, 300));
    
    const rooms = roomsArray.map(r => {
      // Extract price from rates array if available
      let price = (r.price && r.price.total) || (r.net) || null;
      if (!price && r.rates && r.rates.length > 0) {
        price = parseFloat(r.rates[0].net) || null;
      }
      
      return {
        roomName: r.name || r.roomName || 'Standard Room',
        board: r.board || r.boardName || 'No board included',
        price: price,
        currency: (r.price && r.price.currency) || (r.currency) || 'USD',
        cancellation: r.cancellation || r.cancellationPolicy || null
      };
    });

    const bestRoom = rooms[0] || {};

    return {
      hotelCode,
      name,
      categoryName,
      destinationName,
      location,
      category,
      image: images[0] || null,
      roomName: bestRoom.roomName || 'Room type not specified',
      board: bestRoom.board || 'Board not specified',
      price: bestRoom.price || null,
      currency: bestRoom.currency || 'USD',
      cancellation: bestRoom.cancellation || null,
    };
  });

  return { ok: res.ok, status: res.status, results: mapped, raw: res.json || res.text };
}

export { getSignature, hbFetch, getStatus, searchHotels };
