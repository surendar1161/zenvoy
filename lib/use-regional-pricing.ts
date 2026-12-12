"use client";

import { useEffect, useState } from "react";
import type { Plan } from "./plans";
import { currencySymbol, formatMoney, regionalPricingPayload } from "./regional-pricing";
import type { RegionalPlanPrice, RegionalPricingPayload } from "./regional-pricing";

const USD_DEFAULT = regionalPricingPayload(null, "default");

function isPayload(value: unknown): value is RegionalPricingPayload {
  const v = value as RegionalPricingPayload | null;
  return !!v && typeof v.currency === "string" && typeof v.locale === "string" && !!v.prices?.pro && !!v.prices?.business;
}

/**
 * Prices for the visitor's region. Renders USD first so the server and client markup match,
 * then switches once /api/region answers. If the request fails the page simply stays in USD.
 */
export function useRegionalPricing() {
  const [data, setData] = useState<RegionalPricingPayload>(USD_DEFAULT);

  useEffect(() => {
    let alive = true;
    // ?country=XX is honoured by the API only outside production, for local testing.
    const country = new URLSearchParams(window.location.search).get("country");
    const url = country ? `/api/region?country=${encodeURIComponent(country)}` : "/api/region";
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => { if (alive && isPayload(json)) setData(json); })
      .catch(() => { /* stay on USD */ });
    return () => { alive = false; };
  }, []);

  return {
    region: data.region,
    currency: data.currency,
    symbol: currencySymbol(data.currency, data.locale),
    price: (plan: Plan): RegionalPlanPrice => data.prices[plan],
    money: (amount: number) => formatMoney(amount, data.currency, data.locale),
  };
}
