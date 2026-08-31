// ---------------------------------------------------------------------------
// Phone normalization (India-first) + column detection + lead helpers
// ---------------------------------------------------------------------------

/**
 * Clean and normalize an Indian phone number.
 * Returns { phone, valid, reason }
 *   phone  -> normalized number in "91XXXXXXXXXX" form (or best-effort digits)
 *   valid  -> true if it is a plausible 10-digit Indian mobile number
 *   reason -> human readable reason when invalid
 */
export function normalizePhone(raw) {
  if (raw === null || raw === undefined) {
    return { phone: "", valid: false, reason: "Empty number" };
  }

  let value = String(raw).trim();
  if (!value) {
    return { phone: "", valid: false, reason: "Empty number" };
  }

  // Strip everything except digits and a leading +
  value = value.replace(/[^\d+]/g, "");

  // Handle 0091 / 0091-prefixed international dialing
  if (value.startsWith("0091")) {
    value = "+91" + value.slice(4);
  }

  // Handle leading +
  let hasPlus = value.startsWith("+");
  let digits = value.replace(/\+/g, "");

  // Remove a single leading 0 (Indian trunk prefix), e.g. 098433 76077
  if (!hasPlus && digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  // Now figure out the 10-digit local number
  let local = "";
  if (digits.length === 10) {
    local = digits;
  } else if (digits.length === 12 && digits.startsWith("91")) {
    local = digits.slice(2);
  } else if (digits.length === 13 && digits.startsWith("091")) {
    local = digits.slice(3);
  } else if (digits.length > 10) {
    // Fall back: take the last 10 digits
    local = digits.slice(-10);
  } else {
    local = digits;
  }

  if (local.length !== 10) {
    return { phone: digits, valid: false, reason: "Not a 10-digit number" };
  }

  if (!/^[6-9]\d{9}$/.test(local)) {
    return {
      phone: "91" + local,
      valid: false,
      reason: "Must start with 6, 7, 8 or 9",
    };
  }

  return { phone: "91" + local, valid: true, reason: "" };
}

const NAME_COLUMN_HINTS = [
  "name",
  "customer",
  "customer name",
  "customer_name",
  "business",
  "business name",
  "business_name",
  "shop",
  "shop name",
  "shop_name",
  "company",
  "company name",
  "company_name",
  "store",
  "store name",
];

const PHONE_COLUMN_HINTS = [
  "phone",
  "phone number",
  "phone_number",
  "mobile",
  "mobile number",
  "mobile_number",
  "contact",
  "contact number",
  "contact_number",
  "whatsapp",
  "whatsapp number",
  "whatsapp_number",
  "telephone",
  "tel",
];

function normalizeHeader(header) {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Given an array of column headers, guess which one holds the name
 * and which one holds the phone number.
 */
export function detectColumns(headers) {
  const cleaned = headers.map((h) => normalizeHeader(h));

  const findMatch = (hints) => {
    // Exact match first
    for (let i = 0; i < cleaned.length; i++) {
      if (hints.includes(cleaned[i])) return headers[i];
    }
    // Partial / contains match second
    for (let i = 0; i < cleaned.length; i++) {
      if (hints.some((hint) => cleaned[i].includes(hint))) return headers[i];
    }
    return null;
  };

  const nameColumn = findMatch(NAME_COLUMN_HINTS);
  const phoneColumn = findMatch(PHONE_COLUMN_HINTS);

  return { nameColumn, phoneColumn };
}

/** Simple unique id generator */
let idCounter = 0;
export function makeId() {
  idCounter += 1;
  return `lead_${Date.now()}_${idCounter}`;
}

/** Build the personalized message for a lead */
export function buildMessage(template, name, service) {
  return template
    .replaceAll("{{name}}", name || "there")
    .replaceAll("{{service}}", service || "our services");
}

/** Build a wa.me link for a normalized phone number + message */
export function buildWaLink(phone, message) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
