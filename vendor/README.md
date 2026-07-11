# Vendored libraries

Locally vendored so the app has no runtime dependency on `unpkg.com` or any
other CDN — important if this is hosted on a restricted or firewalled
internal network.

| File | Package | Version |
|---|---|---|
| `react.production.min.js` | `react` (UMD build) | 18.3.1 |
| `react-dom.production.min.js` | `react-dom` (UMD build) | 18.3.1 |
| `babel.min.js` | `@babel/standalone` | 7.29.0 |

To update: download the matching UMD/standalone build for a new version and
replace the file in place — `index.html` references these by filename only.
