// Run in DevTools Console while viewing your PC Financial account
(async () => {
  const c = JSON.parse(sessionStorage.getItem("CREDENTIALS") || "{}");
  if (!c.access_token) throw new Error("Missing CREDENTIALS");

  const jwt = JSON.parse(atob(c.access_token.split(".")[1]));
  const corrId =
    sessionStorage.getItem("UVCRLID") || crypto.randomUUID();
  const fp =
    "localCountry#^##^#localLang#^#en#^#localVariant#^#CA"
    + "#^#userAgent#^#" + navigator.userAgent;

  function makeHeaders() {
    return {
      "accept": "application/json",
      "access-control-allow-credentials": "true",
      "authorization": "Bearer " + c.access_token,
      "x-pcf-csrf-token": c.x_pcf_csrf_token,
      "x-nonce": crypto.randomUUID(),
      "channel-timezone-name": "America/Toronto",
      "language": "en",
      "groupid": "pcf_securesite_web",
      "MCID": jwt.pcfcustid || "",
      "uservice-api-version": "1",
      "uservice-channel-type": "DESKTOP_WEB",
      "uservice-correlation-id": corrId,
      "uservice-message-id": crypto.randomUUID().replace(/-/g, ""),
      "uservice-traceability-id": crypto.randomUUID().replace(/-/g, ""),
      "fingerprint": fp
    };
  }

  let accountId =
    location.href.match(/s1d-[a-f0-9]+/)?.[0]
    || performance.getEntriesByType("resource")
      .map((e) => e.name.match(/accounts\/(s1d-[a-f0-9]+)/)?.[1])
      .find(Boolean)
    || Array.from(document.querySelectorAll("a[href]"))
      .map((a) => a.href.match(/s1d-[a-f0-9]+/)?.[0])
      .find(Boolean)
    || [sessionStorage, localStorage]
      .flatMap((s) => Object.values(s))
      .map((v) => String(v).match(/s1d-[a-f0-9]+/)?.[0])
      .find(Boolean);

  if (!accountId) {
    const r = await fetch(
      "https://app.pcfinancial.ca/inet/banking/v2.0/accounts",
      { credentials: "include", headers: makeHeaders() }
    ).catch(() => null);
    if (r?.ok) {
      accountId = (await r.text()).match(/s1d-[a-f0-9]+/)?.[0];
    }
  }
  if (!accountId) throw new Error("Open an account page first");

  const base =
    "https://app.pcfinancial.ca/inet/banking/v2.0/accounts/"
    + accountId;

  async function api(path) {
    const r = await fetch(base + path, {
      credentials: "include",
      headers: makeHeaders()
    });
    if (!r.ok) {
      throw new Error(path + " -> " + r.status + " " + await r.text());
    }
    return r.json();
  }

  const details = await api("/details");
  const authorized = await api("/authorized-transactions");

  const posted = [];
  let offset = 0, freezeMarker = null;
  const limit = 100;
  while (true) {
    const qs =
      "/posted-transactions?offset=" + offset + "&limit=" + limit
      + "&sortField=TRANSACTION_DATE&orderDirection=DESCENDING"
      + (freezeMarker ? "&freezeMarker=" + encodeURIComponent(freezeMarker) : "");
    const d = await api(qs);
    const batch = d.transactions || [];
    posted.push(...batch);
    freezeMarker = d.pagination?.freezeMarker || freezeMarker;
    const total = d.pagination?.totalCount ?? posted.length;
    console.log("Posted: " + posted.length + " / " + total);
    if (!batch.length || posted.length >= total) break;
    offset += limit;
  }

  const out = {
    exportedAt: new Date().toISOString(),
    accountId,
    details,
    authorizedTransactions:
      authorized.transactions || authorized || [],
    postedTransactions: posted
  };
  const blob = new Blob([JSON.stringify(out, null, 2)], {
    type: "application/json"
  });
  const el = document.createElement("a");
  el.href = URL.createObjectURL(blob);
  el.download = "pcfinancial-export.json";
  el.click();
})();
