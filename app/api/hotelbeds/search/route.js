import * as hb from '../../../../lib/hotelbedsClient.js';

export async function POST(req) {
  try {
    const body = await req.json();
    const { destinationCode, checkIn, checkOut, adults = 1, rooms = 1 } = body || {};
    if (!destinationCode || !checkIn || !checkOut) {
      return new Response(JSON.stringify({ error: 'Missing required search parameters.' }), { status: 400 });
    }

    const res = await hb.searchHotels({ destination: destinationCode, checkIn, checkOut, adults, rooms });

    if (!res.ok) {
      console.error('Search API error:', { status: res.status, raw: res.raw, text: res.text });
      if (res.status === 401 || res.status === 403) {
        return new Response(JSON.stringify({ error: 'Connection issue — please verify API credentials.' }), { status: 502 });
      }
      if (res.status === 429) {
        return new Response(JSON.stringify({ error: 'Temporarily rate-limited, please try again shortly.' }), { status: 429 });
      }
      return new Response(JSON.stringify({ error: 'Search failed', details: res.raw || res.text }), { status: 502 });
    }

    return new Response(JSON.stringify({ results: res.results || [], raw: res.raw || null }), { status: 200 });
  } catch (err) {
    console.error('Search route error', err);
    return new Response(JSON.stringify({ error: 'Server error' }), { status: 500 });
  }
}
