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
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "e6239cc4df5b3c44baf14e7939fe3da6"
  }, {
    "url": "pwa-512x512.png",
    "revision": "b854b4b8d4ae3c0602baf9ae776aeff2"
  }, {
    "url": "pwa-192x192.png",
    "revision": "efedf3ee5bdd6aba9f57c6ffc3c0b1c5"
  }, {
    "url": "index.html",
    "revision": "1f1b2cba6b3c8f94f192f419de1374fb"
  }, {
    "url": "icon.svg",
    "revision": "2c48c1eb7ab052aa8a5d59de6d9d4b55"
  }, {
    "url": "favicon.png",
    "revision": "efedf3ee5bdd6aba9f57c6ffc3c0b1c5"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "8189884085999c2a341f0a237e4400ac"
  }, {
    "url": "src/assets/logo_sinerco.png",
    "revision": "3eca4082eb4f403a08c6f010facae4dc"
  }, {
    "url": "assets/purify.es-BQJV6A36.js",
    "revision": null
  }, {
    "url": "assets/logo_sinerco-ie8YbCbb.png",
    "revision": null
  }, {
    "url": "assets/index.es-Vms28Xov.js",
    "revision": null
  }, {
    "url": "assets/index-xMlrNLiT.js",
    "revision": null
  }, {
    "url": "assets/index-DLz-XqLH.css",
    "revision": null
  }, {
    "url": "assets/html2canvas-C0rs8iJX.js",
    "revision": null
  }, {
    "url": "assets/aistudio/logo_sinerco_-_Copy_c7115020.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "8189884085999c2a341f0a237e4400ac"
  }, {
    "url": "favicon.png",
    "revision": "efedf3ee5bdd6aba9f57c6ffc3c0b1c5"
  }, {
    "url": "pwa-192x192.png",
    "revision": "efedf3ee5bdd6aba9f57c6ffc3c0b1c5"
  }, {
    "url": "pwa-512x512.png",
    "revision": "b854b4b8d4ae3c0602baf9ae776aeff2"
  }, {
    "url": "manifest.webmanifest",
    "revision": "6830fae73aae756c2b2c658ddb1d37ab"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/__\/auth\//, /^\/__\/firebase\//, /^\/api\//]
  }));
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
