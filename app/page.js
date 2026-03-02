'use client';
import React, { useState, useRef } from 'react';

// parseSlots and helpers
import { parseSlots } from '../lib/slotParser';
import { isValidISODate, isCheckOutAfterCheckIn } from '../lib/dateUtils';

function logDebug(...args) {
  if (process.env.NODE_ENV !== 'production') console.log(...args);
}

// helper to pick next missing slot in order
function getNextMissing(slots) {
  // if we don't have a code, ask again (even if name was provided)
  if (!slots.destinationCode) return 'destination';
  if (!slots.checkIn) return 'checkIn';
  if (!slots.checkOut) return 'checkOut';
  if (!slots.adults) return 'adults';
  if (!slots.rooms) return 'rooms';
  return null;
}

function slotPrompt(slot) {
  switch (slot) {
    case 'destination': return 'Which city are you traveling to? (e.g., Singapore, Dubai, Saudi Arabia, London, Paris, Bangkok, Tokyo)';
    case 'checkIn': return 'What is the check-in date? (YYYY-MM-DD)';
    case 'checkOut': return 'What is the check-out date? (YYYY-MM-DD)';
    case 'adults': return 'How many adults are traveling?';
    case 'rooms': return 'How many rooms?';
    default: return '';
  }
}

export default function Page() {
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hello — I can help find hotels worldwide. Where would you like to go, and what are your dates? (Try Singapore, Dubai, Saudi Arabia, London, Paris, Bangkok, Tokyo, and more!)' }
  ]);
  const [loading, setLoading] = useState(false);
  const [slots, setSlots] = useState({ destinationName: null, destinationCode: null, checkIn: null, checkOut: null, adults: null, rooms: null });
  const [lastAskedSlot, setLastAskedSlot] = useState(null);
  const inputRef = useRef();

  function pushMessage(msg) {
    setMessages(m => [...m, msg]);
  }

  async function handleUserText(text) {
    pushMessage({ from: 'user', text });

    // Handle change commands
    if (/change dates/i.test(text)) {
      setSlots(s => ({ ...s, checkIn: null, checkOut: null }));
      setLastAskedSlot('checkIn');
      pushMessage({ from: 'bot', text: 'Sure — what are the new check-in and check-out dates (YYYY-MM-DD)?' });
      return;
    }
    if (/change destination/i.test(text)) {
      setSlots(s => ({ ...s, destinationName: null, destinationCode: null }));
      setLastAskedSlot('destination');
      pushMessage({ from: 'bot', text: 'Okay — which destination would you like instead?' });
      return;
    }

    // Parse incoming text
    const parsed = parseSlots(text);
    logDebug('parsed slots:', parsed);

    // merge with existing slots
    const merged = { ...slots };
    
    // Context-aware parsing: if we just asked for a specific slot and user gave just a number, use it
    const trimmed = text.trim();
    const justNumber = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
    if (justNumber !== null) {
      if (lastAskedSlot === 'adults') {
        logDebug('matched plain number as adults:', justNumber);
        merged.adults = justNumber;
      } else if (lastAskedSlot === 'rooms') {
        logDebug('matched plain number as rooms:', justNumber);
        merged.rooms = justNumber;
      }
    }

    // set destination fields if parsed
    if (parsed.destinationName) merged.destinationName = parsed.destinationName;
    if (parsed.destinationCode) merged.destinationCode = parsed.destinationCode;
    if (parsed.adults) merged.adults = parsed.adults;
    if (parsed.rooms) merged.rooms = parsed.rooms;

    // handle dates depending on context
    if (parsed.checkIn || parsed.checkOut) {
      // if user already filled checkIn but not checkOut and they sent a single date,
      // assume it's checkOut
      if (slots.checkIn && !slots.checkOut && parsed.checkIn && !parsed.checkOut) {
        merged.checkOut = parsed.checkIn;
      } else if (slots.checkIn && !slots.checkOut && parsed.checkOut) {
        merged.checkOut = parsed.checkOut;
      } else if (!slots.checkIn && parsed.checkIn && !parsed.checkOut) {
        // user supplying only one date and we haven't set checkIn yet
        merged.checkIn = parsed.checkIn;
      } else if (!slots.checkIn && parsed.checkIn && parsed.checkOut) {
        merged.checkIn = parsed.checkIn;
        merged.checkOut = parsed.checkOut;
      } else if (slots.checkIn && slots.checkOut && parsed.checkIn && parsed.checkOut) {
        merged.checkIn = parsed.checkIn;
        merged.checkOut = parsed.checkOut;
      }
    }

    // validate dates with single response
    if (merged.checkIn && !isValidISODate(merged.checkIn)) {
      pushMessage({ from: 'bot', text: 'That check-in date is invalid. Please use YYYY-MM-DD. ' + slotPrompt('checkIn') });
      merged.checkIn = null;
    }

    if (merged.checkOut) {
      if (!isValidISODate(merged.checkOut)) {
        pushMessage({ from: 'bot', text: 'That check-out date is invalid. Please use YYYY-MM-DD.' });
        merged.checkOut = null;
      } else if (merged.checkIn && !isCheckOutAfterCheckIn(merged.checkIn, merged.checkOut)) {
        let msg;
        if (new Date(merged.checkOut).getFullYear() < new Date(merged.checkIn).getFullYear()) {
          msg = 'Your check-out year looks earlier than your check-in year. Please confirm the correct check-out date (YYYY-MM-DD).';
        } else {
          msg = 'That check-out date is invalid. It must be after the check-in date.';
        }
        // include prompt to re-enter
        msg += ' ' + slotPrompt('checkOut');
        pushMessage({ from: 'bot', text: msg });
        merged.checkOut = null;
      }
    }

    setSlots(merged);
    logDebug('merged slots:', merged);

    const next = getNextMissing(merged);
    logDebug('next missing slot:', next);
    if (next) {
      setLastAskedSlot(next);
      pushMessage({ from: 'bot', text: slotPrompt(next) });
      return;
    }

    // All required info present — supply defaults if necessary
    const finalSlots = { ...merged };
    if (!finalSlots.adults) finalSlots.adults = 2;
    if (!finalSlots.rooms) finalSlots.rooms = 1;

    setSlots(finalSlots);
    setLastAskedSlot(null);

    setLoading(true);
    pushMessage({ from: 'bot', text: 'Searching hotels…' });
    try {
      const reqBody = {
        destinationCode: finalSlots.destinationCode || finalSlots.destinationName,
        checkIn: finalSlots.checkIn,
        checkOut: finalSlots.checkOut,
        adults: finalSlots.adults,
        rooms: finalSlots.rooms
      };
      logDebug('search request body', reqBody);

      const res = await fetch('/api/hotelbeds/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(reqBody) });

      const data = await res.json();
      if (!res.ok) {
        pushMessage({ from: 'bot', text: data.error || 'Search failed — please try again.' });
        setLoading(false);
        return;
      }

      const results = data.results || [];
      if (results.length === 0) {
        pushMessage({ from: 'bot', text: 'No results found — try broadening dates or destination.' });
        setLoading(false);
        return;
      }

      // Display results as Options A, B, C
      const optionLabels = ['Option A', 'Option B', 'Option C'];
      results.forEach((r, idx) => {
        const locStr = typeof r.location === 'string' ? r.location : (r.location && (r.location.addressLine || r.location.address || r.location.name)) ? (r.location.addressLine || r.location.address || r.location.name) : 'Location not available';
        const priceStr = r.price ? `${r.currency || 'USD'} ${r.price}` : 'Price not available';
        const card = `${optionLabels[idx]}: ${r.name}\n⭐ ${r.categoryName || 'Unrated'}\n📍 ${locStr}\n💰 ${priceStr}\n🛏️  ${r.roomName}\n🍽️  ${r.board}`;
        pushMessage({ from: 'bot', text: card });
      });
      pushMessage({ from: 'bot', text: 'Which option would you like? Reply with "Option A", "Option B", or "Option C".' });
    } catch (err) {
      console.error('Search error', err);
      pushMessage({ from: 'bot', text: 'Connection issue — please verify API credentials.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    React.createElement('div', { style: { display: 'flex', height: '100vh', fontFamily: 'Inter, system-ui, sans-serif' } },
      React.createElement('div', { style: { flex: 1, margin: 'auto', maxWidth: 760, width: '100%', display: 'flex', flexDirection: 'column', border: '1px solid #e6e6e6', borderRadius: 8, overflow: 'hidden' } },
        React.createElement('div', { style: { padding: 20, borderBottom: '1px solid #eee', background: '#fafafa' } },
          React.createElement('strong', null, 'Travel B2B Agent')
        ),
        React.createElement('div', { style: { flex: 1, padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 } },
          messages.map((m, i) => React.createElement('div', { key: i, style: { alignSelf: m.from === 'user' ? 'flex-end' : 'flex-start', background: m.from === 'user' ? '#0b5cff' : '#f1f5f9', color: m.from === 'user' ? '#fff' : '#000', padding: '10px 14px', borderRadius: 8, maxWidth: '80%' } }, m.text))
        ),
        React.createElement('div', { style: { padding: 12, borderTop: '1px solid #eee', display: 'flex', gap: 8 } },
          React.createElement('input', { ref: inputRef, placeholder: 'Type your request...', style: { flex: 1, padding: '10px 12px', borderRadius: 6, border: '1px solid #d1d5db' }, onKeyDown: (e) => { if (e.key === 'Enter') { handleUserText(e.target.value); e.target.value = ''; } } }),
          React.createElement('button', { onClick: () => { const v = inputRef.current.value; if (!v) return; handleUserText(v); inputRef.current.value = ''; }, style: { padding: '10px 14px', background: '#0b5cff', color: '#fff', border: 'none', borderRadius: 6 } }, loading ? 'Searching…' : 'Send')
        )
      )
    )
  );
}
