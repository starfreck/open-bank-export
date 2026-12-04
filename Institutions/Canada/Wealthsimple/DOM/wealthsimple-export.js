// Run in DevTools Console while logged into https://my.wealthsimple.com
(async () => {
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith("_oauth2_access_v2="))
    ?.split("=")
    .slice(1)
    .join("=");
  let tok = decodeURIComponent(raw || "");
  try { tok = JSON.parse(tok).access_token || tok; } catch {}
  if (!tok) throw new Error("Missing _oauth2_access_v2 cookie");

  const jwt = JSON.parse(atob(tok.split(".")[1]));
  const identityId = jwt.identity_canonical_id || jwt.sub;

  async function gql(operationName, query, variables) {
    const r = await fetch("https://my.wealthsimple.com/graphql", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + tok
      },
      body: JSON.stringify({ operationName, query, variables })
    });
    const d = await r.json();
    if (!r.ok || d.errors) {
      throw new Error(operationName + ": " + JSON.stringify(d.errors || r.status));
    }
    return d.data;
  }

  const accQuery = `query FetchAllAccounts($identityId: ID!, $cursor: String) {
    identity(id: $identityId) {
      id
      accounts(filter: {}, first: 50, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        edges {
          node {
            id
            currency
            unifiedAccountType
            isOpen
            createdAt
            closedAt
            type
            status
            naming {
              savedNickname
              defaultNickname {
                __typename
                ... on YouthAccountDefaultNickname { firstName }
                ... on PortfolioAccountDefaultNickname { kind }
              }
            }
            custodianAccounts {
              id
              branch
              custodian
              status
              updatedAt
            }
          }
        }
      }
    }
  }`;

  let accounts = [], accCursor = null;
  while (true) {
    const d = await gql("FetchAllAccounts", accQuery, { identityId, cursor: accCursor });
    const conn = d.identity.accounts;
    accounts.push(...conn.edges.map((e) => e.node));
    if (!conn.pageInfo.hasNextPage) break;
    accCursor = conn.pageInfo.endCursor;
  }

  const actQuery = `query FetchActivityFeedItems($first: Int, $cursor: Cursor) {
    activityFeedItems(
      first: $first
      after: $cursor
      condition: {}
      orderBy: [OCCURRED_AT_DESC]
      accountScope: OWN
    ) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          accountId
          aftOriginatorName
          aftTransactionCategory
          aftTransactionType
          amount
          amountSign
          assetQuantity
          assetSymbol
          billPayCompanyName
          billPayPayeeNickname
          canonicalId
          chequeNumber
          counterPartyCurrency
          counterPartyCurrencyAmount
          counterPartyName
          currency
          eTransferEmail
          eTransferName
          externalCanonicalId
          fees
          fxRate
          institutionName
          occurredAt
          opposingAccountId
          p2pHandle
          p2pMessage
          productNickname
          redactedExternalAccountNumber
          reference
          rewardProgram
          spendMerchant
          status
          subType
          subtitle
          title
          transferReason
          transferType
          type
        }
      }
    }
  }`;

  let activities = [], actCursor = null, page = 1;
  while (true) {
    const d = await gql("FetchActivityFeedItems", actQuery, {
      first: 50,
      cursor: actCursor
    });
    const conn = d.activityFeedItems;
    activities.push(...conn.edges.map((e) => e.node));
    console.log("Page " + page++ + ": " + activities.length + " total");
    if (!conn.pageInfo.hasNextPage) break;
    actCursor = conn.pageInfo.endCursor;
  }

  const out = {
    exportedAt: new Date().toISOString(),
    identityId,
    accounts,
    activities
  };
  const blob = new Blob([JSON.stringify(out, null, 2)], {
    type: "application/json"
  });
  const el = document.createElement("a");
  el.href = URL.createObjectURL(blob);
  el.download = "wealthsimple-all-export.json";
  el.click();
})();
