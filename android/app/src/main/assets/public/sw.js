/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-43e44e5a'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "1647835d5c9a666236d14786ed4ae6da"
  }, {
    "url": "pwa-192x192.png",
    "revision": "3e319af05c7eb459578d4c3f75ba0a08"
  }, {
    "url": "index.html",
    "revision": "380be42389f420a8251845a457317e03"
  }, {
    "url": "icon.svg",
    "revision": "49a1e00cef9b9620a5901c58981e2cc8"
  }, {
    "url": "icon-512.png",
    "revision": "e2bd436a93ceebbf8f403e102384a79c"
  }, {
    "url": "icon-192.png",
    "revision": "3e319af05c7eb459578d4c3f75ba0a08"
  }, {
    "url": "favicon.ico",
    "revision": "a17093735600e999f939ad8695dc299b"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "446c012f395d7608fcb82e5b156cb6de"
  }, {
    "url": "Screenshot_20261205-144946.png",
    "revision": "8599af95c89b39764ccf6ab94c3cfc09"
  }, {
    "url": "assets/weeklyTrendEngine-BTPgOfy4.js",
    "revision": null
  }, {
    "url": "assets/vendor-xlsx-B5taQJnr.js",
    "revision": null
  }, {
    "url": "assets/vendor-ui-C5XW1eCc.js",
    "revision": null
  }, {
    "url": "assets/vendor-pdf-BcVifavt.js",
    "revision": null
  }, {
    "url": "assets/vendor-ocr-CCWbrlrd.js",
    "revision": null
  }, {
    "url": "assets/vendor-firebase-B9pxAB7R.js",
    "revision": null
  }, {
    "url": "assets/vendor-charts-GK4KaYUO.js",
    "revision": null
  }, {
    "url": "assets/vendor-barcode-hHIhe4-T.js",
    "revision": null
  }, {
    "url": "assets/translations-DKzeNjpV.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-BCiCTKAo.js",
    "revision": null
  }, {
    "url": "assets/purify.es-Dqk5qvad.js",
    "revision": null
  }, {
    "url": "assets/offlineInvoiceOcr-BkjWjoZW.js",
    "revision": null
  }, {
    "url": "assets/jsx-dev-runtime-Cv6S0gFO.js",
    "revision": null
  }, {
    "url": "assets/index.es-BFQXL6PB.js",
    "revision": null
  }, {
    "url": "assets/index-XN8ral2H.js",
    "revision": null
  }, {
    "url": "assets/index-FZFu8ZN4.css",
    "revision": null
  }, {
    "url": "assets/hero_storefront_display_1796573053298-nsdiOFVh.jpg",
    "revision": null
  }, {
    "url": "assets/firebase-Dhc-jC1p.js",
    "revision": null
  }, {
    "url": "assets/fastBarcodeEngine-BGj91i3H.js",
    "revision": null
  }, {
    "url": "assets/exportReports-CwuV3ujo.js",
    "revision": null
  }, {
    "url": "assets/duesLedger-DyafwFm0.js",
    "revision": null
  }, {
    "url": "assets/creditLedgerGmailExport-d47n24D0.js",
    "revision": null
  }, {
    "url": "assets/catalog_empty_shelf_1796573053200-DIVjXhbw.jpg",
    "revision": null
  }, {
    "url": "assets/catalogService-HajGMt4_.js",
    "revision": null
  }, {
    "url": "assets/branchRtdbSync-CEzPJ7mI.js",
    "revision": null
  }, {
    "url": "assets/bourseEngine-C2v89DaF.js",
    "revision": null
  }, {
    "url": "assets/bluetoothScanner-DrB1Z8K3.js",
    "revision": null
  }, {
    "url": "assets/backendSecurityClient-C1K2ISMU.js",
    "revision": null
  }, {
    "url": "assets/WebsiteErrorBoundary-BjzQA_C7.js",
    "revision": null
  }, {
    "url": "assets/WebsiteApp-WCJ3vA8H.js",
    "revision": null
  }, {
    "url": "assets/VoiceAssistantModal-DRKUU3ss.js",
    "revision": null
  }, {
    "url": "assets/TheftSecurityModal-DrrxcRup.js",
    "revision": null
  }, {
    "url": "assets/StoreMapView-C3LwvQwt.js",
    "revision": null
  }, {
    "url": "assets/ShopEarView-BXgn-zdz.js",
    "revision": null
  }, {
    "url": "assets/ShopEarQuickModal-BW3C34fH.js",
    "revision": null
  }, {
    "url": "assets/ShiftsView-DMpINh6f.js",
    "revision": null
  }, {
    "url": "assets/SettingsView-D3BbAktE.js",
    "revision": null
  }, {
    "url": "assets/ScanPublishView-DWOy-DbQ.js",
    "revision": null
  }, {
    "url": "assets/RemoteSalesView-Ds82AJnm.js",
    "revision": null
  }, {
    "url": "assets/RemiseBoxView-5cNjqAPq.js",
    "revision": null
  }, {
    "url": "assets/ReceiptModal-ghjcXzWp.js",
    "revision": null
  }, {
    "url": "assets/QuickNewBarcodeProductModal--xFknu3a.js",
    "revision": null
  }, {
    "url": "assets/QuickChangeCalculatorModal-_UGKm7U2.js",
    "revision": null
  }, {
    "url": "assets/PurchaseInvoiceScanModal-D4fMrS-Z.js",
    "revision": null
  }, {
    "url": "assets/PublicCatalogView-COqZwlsf.js",
    "revision": null
  }, {
    "url": "assets/ProductImageThumb-3NEcLNlS.js",
    "revision": null
  }, {
    "url": "assets/PriceCheckerModal-mw2ktl9t.js",
    "revision": null
  }, {
    "url": "assets/PriceAlertAdvisor-BIYpp_PF.js",
    "revision": null
  }, {
    "url": "assets/PosContext-LYlErwmO.js",
    "revision": null
  }, {
    "url": "assets/OrdersView-C1v8qZrU.js",
    "revision": null
  }, {
    "url": "assets/MarketRadarView-D0JLK2gp.js",
    "revision": null
  }, {
    "url": "assets/InvoicesTrashModal-DtZbxMM_.js",
    "revision": null
  }, {
    "url": "assets/InvoiceOcrView-CU3NKMtf.js",
    "revision": null
  }, {
    "url": "assets/InventoryView-Z5XmqcCq.js",
    "revision": null
  }, {
    "url": "assets/ImportProductsModal-DkXb2lcg.js",
    "revision": null
  }, {
    "url": "assets/HeldTicketsModal-BMkfzK33.js",
    "revision": null
  }, {
    "url": "assets/FinMchaElMhalView-DDNsWLTJ.js",
    "revision": null
  }, {
    "url": "assets/ExpensesView-CKpzBgmO.js",
    "revision": null
  }, {
    "url": "assets/EditOrderModal-BhBu5ygd.js",
    "revision": null
  }, {
    "url": "assets/DreamView-BNkxOIve.js",
    "revision": null
  }, {
    "url": "assets/DailyShopNotebookModal-BDcxgBvT.js",
    "revision": null
  }, {
    "url": "assets/DailySalesReportModal-COImZvKZ.js",
    "revision": null
  }, {
    "url": "assets/CustomersView-D8STCj29.js",
    "revision": null
  }, {
    "url": "assets/CustomersPeakView-CNuwfi_4.js",
    "revision": null
  }, {
    "url": "assets/CustomerDisplayView-BZByVuM0.js",
    "revision": null
  }, {
    "url": "assets/CustomerDisplayLauncherModal-C2XooGsk.js",
    "revision": null
  }, {
    "url": "assets/CpuTaxView-CS-hRk0A.js",
    "revision": null
  }, {
    "url": "assets/CheckoutModal-Cl7sbYIU.js",
    "revision": null
  }, {
    "url": "assets/BranchInventoryView-DDdRuLa2.js",
    "revision": null
  }, {
    "url": "assets/BourseHanoutView-lLZupz_E.js",
    "revision": null
  }, {
    "url": "assets/BluetoothPrinterModal-CHUi4iqs.js",
    "revision": null
  }, {
    "url": "assets/BarcodeScannerModal-DkKIPLow.js",
    "revision": null
  }, {
    "url": "assets/AnalyticsView-kc5O9-T6.js",
    "revision": null
  }, {
    "url": "assets/AllInvoicesModal-sjRDhnYE.js",
    "revision": null
  }, {
    "url": "assets/AlertsView-DNSkv-ke.js",
    "revision": null
  }, {
    "url": "assets/AiAssistantView-BATZVXFR.js",
    "revision": null
  }, {
    "url": "assets/AccountingTvaExportModal-wo87FVjB.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "446c012f395d7608fcb82e5b156cb6de"
  }, {
    "url": "favicon.ico",
    "revision": "a17093735600e999f939ad8695dc299b"
  }, {
    "url": "icon-192.png",
    "revision": "3e319af05c7eb459578d4c3f75ba0a08"
  }, {
    "url": "icon-512.png",
    "revision": "e2bd436a93ceebbf8f403e102384a79c"
  }, {
    "url": "icon.svg",
    "revision": "49a1e00cef9b9620a5901c58981e2cc8"
  }, {
    "url": "pwa-192x192.png",
    "revision": "3e319af05c7eb459578d4c3f75ba0a08"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "1647835d5c9a666236d14786ed4ae6da"
  }, {
    "url": "manifest.webmanifest",
    "revision": "c2f81d9dcfe3d5039c86dab29c27547c"
  }], {
    "ignoreURLParametersMatching": [/^utm_/, /^fbclid$/, /^_v$/]
  });
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/__\//, /^\/\.well-known\//]
  }));
  workbox.registerRoute(/\/api\/.*/i, new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/\/app-version\.json(?:\?.*)?$/i, new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
