/* Injected on demand (activeTab) after js/price.js: finds the current price of the product page. Read-only. */
(() => {
  const P = self.PriceTools;
  return { url: location.href, title: P.pageTitle(document), result: P.extractPrice(document, { live: true }) };
})();
