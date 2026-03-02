import * as hb from '../../../../lib/hotelbedsClient.js';

export async function GET() {
  try {
    // compute timestamp and signature locally for debug purposes
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = hb.getSignature(process.env.HOTELBEDS_API_KEY, process.env.HOTELBEDS_API_SECRET, timestamp);
    console.log('hb/status timestamp', timestamp);
    console.log('hb/status signature length', signature.length);

    const res = await hb.getStatus();
    if (!res) {
      return new Response(JSON.stringify({ error: 'No response from Hotelbeds' }), { status: 502 });
    }
    if (!res.ok) {
      // authentication failure
      return new Response(JSON.stringify({ error: 'Authentication failed' }), { status: 401 });
    }
    // return simplified success body
    return new Response(JSON.stringify({ status: 'OK' }), { status: 200 });
  } catch (err) {
    console.error('Status error', err);
    return new Response(JSON.stringify({ error: 'Connection issue — please verify API credentials.' }), { status: 502 });
  }
}
