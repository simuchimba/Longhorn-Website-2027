import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
  it.each([
    "/about",
    "/about/team",
    "/about/core-values",
    "/about/governance",
    "/products",
    "/products/pension-fund-management",
    "/products/unit-trust-fund-management",
    "/products/credit",
    "/products/securities-stock-broking",
    "/products/consultancy-advisory",
    "/products/risk-management",
    "/funds/equities",
    "/funds/fixed-income",
    "/funds/property",
    "/funds/multi-asset",
    "/funds/education",
    "/funds/white-coat",
    "/funds/gratuity",
    "/insights",
    "/investing-with-us",
    "/estimate-your-earnings",
    "/contact",
    "/careers",
    "/careers/a-job",
    "/compare-funds",
    "/documents",
    "/insights/an-article",
    "/a-page/added-in-the-dashboard",
    "/portal",
    "/portal/new-application",
    "/portal/existing-client",
    "/portal/account-help",
  ])("preserves the official website journey at %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(path).at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
