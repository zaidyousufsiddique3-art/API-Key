const crypto = require("crypto");

const apiKey = "234a5d7202080b22068affa0cf1e672b";
const secret = "b336185a78";
const environment = "test";

const STATUS_URLS = {
  test: "https://api.test.hotelbeds.com/hotel-api/1.0/status",
  live: "https://api.hotelbeds.com/hotel-api/1.0/status",
};

function buildSignature(key, secretValue, timestamp) {
  const input = key + secretValue + timestamp;
  return crypto.createHash("sha256").update(input).digest("hex");
}

async function main() {
  if (
    apiKey === "PASTE_API_KEY_HERE" ||
    secret === "PASTE_SECRET_HERE"
  ) {
    console.error("ERROR: Replace API key and secret first.");
    process.exit(1);
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = buildSignature(apiKey, secret, timestamp);
  const url = STATUS_URLS[environment];

  console.log("Endpoint:", url);
  console.log("Timestamp:", timestamp);
  console.log("Signature length:", signature.length);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Api-key": apiKey,
        "X-Signature": signature,
        "Accept": "application/json",
      },
    });

    const text = await res.text();

    if (res.ok) {
      console.log("SUCCESS:");
      console.log(text);
    } else {
      console.error("ERROR:", res.status);
      console.error(text);
    }
  } catch (err) {
    console.error("ERROR:", err.message);
  }
}

main();