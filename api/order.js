const products = {
  "ball": "Brass ball valves",
  "check": "Non return valves",
  "cock": "Brass cocks",
  "nipple": "Extension nipples",
  "nrv": "One inch brass NRV",
  "ferrule": "Brass ferrule cock"
};
const recipient = "sribalaji.technologies@yahoo.com";
const maxBodyBytes = 12_000;

function clean(value, maxLength, required = true) {
  if (typeof value !== "string") return required ? null : "";
  const trimmed = value.trim();
  if (trimmed.length > maxLength || (required && !trimmed)) return null;
  return trimmed;
}

async function readOrder(req) {
  if (req.body !== undefined) {
    const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(body) > maxBodyBytes) throw new Error("Order too large");
    return JSON.parse(body);
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    length += buffer.length;
    if (length > maxBodyBytes) throw new Error("Order too large");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use the quote form to send a request." });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  const requestId = req.headers["x-order-request"];
  if (origin !== "https://" + host || !String(req.headers["content-type"]).startsWith("application/json") ||
      typeof requestId !== "string" || !/^[0-9a-f-]{36}$/i.test(requestId)) {
    return res.status(403).json({ error: "Please submit from the quote form on this site." });
  }

  let order;
  try {
    order = await readOrder(req);
  } catch {
    return res.status(400).json({ error: "The quote request could not be read." });
  }
  if (order?.website) return res.status(400).json({ error: "The quote request could not be read." });

  const name = clean(order?.name, 100);
  const email = clean(order?.email, 150);
  const phone = clean(order?.phone, 20);
  const city = clean(order?.city, 100);
  const notes = clean(order?.notes, 500, false);
  if (!name || !email || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) ||
      !phone || !/^[+\d(). -]{8,20}$/.test(phone) || phone.replace(/\D/g, "").length < 8 || !city || notes === null) {
    return res.status(400).json({ error: "Please check your name, email, phone, city and notes." });
  }

  if (!Array.isArray(order.items) || !order.items.length || order.items.length > Object.keys(products).length) {
    return res.status(400).json({ error: "Choose at least one product." });
  }

  const selected = new Map();
  for (const item of order.items) {
    if (typeof item?.id !== "string" || !Object.hasOwn(products, item.id) || selected.has(item.id) ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100000) {
      return res.status(400).json({ error: "Check the products and enter whole quantities from 1 to 100,000." });
    }
    selected.set(item.id, item.quantity);
  }

  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!key || !from) {
    return res.status(503).json({ error: "Online requests are temporarily unavailable. Please email " + recipient + " directly." });
  }

  const text = [
    "New quote request from the Sri Balaji Technologies website",
    "Reference: " + requestId,
    "",
    "Name: " + name, "Email: " + email, "Phone: " + phone, "City: " + city,
    "",
    ...[...selected].map(([id, quantity]) => products[id] + " — quantity " + quantity),
    "",
    "Notes: " + (notes || "None provided"),
  ].join("\n");

  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "quote/" + requestId,
      },
      body: JSON.stringify({ from, to: [recipient], reply_to: email, subject: "New website quote request", text }),
      signal: AbortSignal.timeout(7500),
    });
    if (!result.ok) {
      console.error("Resend rejected quote request", result.status);
      return res.status(502).json({ error: "Your request couldn’t be confirmed. Please try again or email " + recipient + "." });
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: "Your request couldn’t be confirmed. Please try again or email " + recipient + "." });
  }
}
