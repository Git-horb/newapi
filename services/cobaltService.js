// Self-hosted Cobalt backend for download endpoints.
// Configure COBALT_URL (instance base URL, e.g. https://cobalt.example.com)
// and COBALT_API_KEY on the DLAPI host. When unset, controllers keep using
// their original upstream service, so deploying this code alone changes
// nothing until a Cobalt instance is pointed at it.

function cobaltConfigured() {
  return Boolean(process.env.COBALT_URL);
}

async function fetchViaCobalt(url, options = {}) {
  const base = (process.env.COBALT_URL || "").replace(/\/+$/, "");
  if (!base) throw new Error("Cobalt is not configured on this server.");

  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (process.env.COBALT_API_KEY) {
    headers.Authorization = `Api-Key ${process.env.COBALT_API_KEY}`;
  }

  let res;
  try {
    res = await fetch(base, {
      method: "POST",
      headers,
      body: JSON.stringify({ url, ...options }),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    throw new Error(
      err.name === "TimeoutError"
        ? "Downloader timed out. Try again in a moment."
        : "Downloader is unreachable right now."
    );
  }

  const body = await res.json().catch(() => null);
  if (!body) throw new Error("Downloader returned an unreadable response.");

  switch (body.status) {
    case "tunnel":
    case "redirect":
      // Tunnel URLs expire fast (~90s default) — clients must fetch now.
      return { downloadUrl: body.url, filename: body.filename ?? null, source: "cobalt" };
    case "picker":
      return {
        items: (body.picker ?? []).map((item) => ({
          type: item.type,
          downloadUrl: item.url,
          thumbnail: item.thumb ?? null,
        })),
        audioUrl: body.audio ?? null,
        source: "cobalt",
      };
    case "error":
      throw new Error(
        body.error?.code
          ? `Could not fetch that link (${body.error.code}).`
          : "Could not fetch that link."
      );
    default:
      throw new Error("Downloader returned an unexpected response.");
  }
}

// Try Cobalt first when configured; on any Cobalt failure, fall back to the
// controller's original upstream so a Cobalt outage never makes an endpoint
// worse than it was.
async function cobaltOrFallback(url, options, fallback) {
  if (cobaltConfigured()) {
    try {
      return await fetchViaCobalt(url, options);
    } catch {
      // fall through to the original upstream
    }
  }
  return fallback();
}

module.exports = { fetchViaCobalt, cobaltOrFallback, cobaltConfigured };
