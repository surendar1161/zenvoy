import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";

/**
 * Fetch a web address typed in by a user, without letting it reach private or internal networks.
 *
 * The address is checked at the moment of connecting (not only beforehand), so a hostname that
 * changes its DNS answer between the check and the request is still caught. Every redirect is
 * checked the same way.
 */

export class BlockedUrlError extends Error {
  constructor(message = "That address can't be analyzed. Enter a public website, like https://example.com.") {
    super(message);
    this.name = "BlockedUrlError";
  }
}

const blocked = new net.BlockList();
const IPV4_BLOCKED: [string, number][] = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];
for (const [address, prefix] of IPV4_BLOCKED) blocked.addSubnet(address, prefix, "ipv4");

// Only ordinary public IPv6 (2000::/3) is allowed, minus the ranges inside it that wrap an IPv4
// address or are reserved.
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const IPV6_BLOCKED: [string, number][] = [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]];
for (const [address, prefix] of IPV6_BLOCKED) blocked.addSubnet(address, prefix, "ipv6");

/** True only for an IP address on the public internet. */
export function isPublicAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return !blocked.check(ip, "ipv4");
  if (family === 6) return publicV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
  return false;
}

/** Parse a user-supplied address, allowing only plain http(s) on the standard ports. */
export function parsePublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError();
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // URL drops the default port, so any port left here is a non-standard one.
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) throw new BlockedUrlError();
  if (net.isIP(host) && !isPublicAddress(host)) throw new BlockedUrlError();
  return url;
}

/** DNS lookup for the connection itself: refuses the host if any of its addresses is not public. */
export const publicOnlyLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) return callback(new BlockedUrlError(), "", 0);
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

export type SafeResponse = { ok: boolean; status: number; statusText: string; text: string };
export type SafeFetchOptions = {
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  /** Time limit for the whole request, redirects included. */
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
};

const DECODERS: Record<string, () => zlib.Gunzip | zlib.BrotliDecompress | zlib.Inflate> = {
  gzip: () => zlib.createGunzip(),
  br: () => zlib.createBrotliDecompress(),
  deflate: () => zlib.createInflate(),
};

type Hop = { status: number; statusText: string; location?: string; text: string };

function requestOnce(url: URL, method: string, headers: Record<string, string>, maxBytes: number, signal: AbortSignal): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      { method, headers: { Accept: "text/html,*/*;q=0.8", "Accept-Encoding": "gzip, br", ...headers }, lookup: publicOnlyLookup, signal, agent: false },
      (res) => {
        const status = res.statusCode ?? 0;
        const done = (text: string) => resolve({ status, statusText: res.statusMessage ?? "", location: res.headers.location, text });
        if (method === "HEAD" || (status >= 300 && status < 400)) {
          res.destroy();
          return done("");
        }
        const decoder = DECODERS[(res.headers["content-encoding"] ?? "").toLowerCase()]?.();
        const body = decoder ? res.pipe(decoder) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        const fail = (err: Error) => {
          req.destroy();
          reject(err);
        };
        // The limit counts decompressed bytes, so a tiny compressed file can't expand without end.
        body.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) return fail(new Error("The page is too large to analyze."));
          chunks.push(chunk);
        });
        body.on("end", () => done(Buffer.concat(chunks).toString("utf8")));
        body.on("error", fail);
        res.on("error", fail);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function safeFetch(raw: string, options: SafeFetchOptions = {}): Promise<SafeResponse> {
  const { method = "GET", headers = {}, timeoutMs = 10_000, maxBytes = 10 * 1024 * 1024, maxRedirects = 5 } = options;
  const signal = AbortSignal.timeout(timeoutMs);
  let url = parsePublicUrl(raw);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await requestOnce(url, method, headers, maxBytes, signal);
    if ([301, 302, 303, 307, 308].includes(res.status) && res.location) {
      url = parsePublicUrl(new URL(res.location, url).href);
      continue;
    }
    return { ok: res.status >= 200 && res.status < 300, status: res.status, statusText: res.statusText, text: res.text };
  }
  throw new Error("The website redirected too many times.");
}
