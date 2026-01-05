const fs = require('fs');
const path = require('path');

const workerPath = path.join(__dirname, '../.open-next/worker.js');
const outputPath = path.join(__dirname, '../.open-next/pages-output/_worker.js');

let originalWorker = fs.readFileSync(workerPath, 'utf-8');

// Static file extensions to serve directly from ASSETS
const staticExtensions = [
  '.js', '.css', '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp',
  '.json', '.xml', '.txt', '.map', '.mjs', '.md'
];

// Code to check if request is for static asset
const staticAssetCheck = `
            // Static asset handling - serve from ASSETS binding
            const STATIC_EXTENSIONS = ${JSON.stringify(staticExtensions)};
            function isStaticAsset(pathname) {
              const ext = pathname.substring(pathname.lastIndexOf('.'));
              if (STATIC_EXTENSIONS.includes(ext.toLowerCase())) {
                return true;
              }
              if (pathname.startsWith('/_next/static/')) {
                return true;
              }
              return false;
            }

            // Try to serve static assets from ASSETS binding first
            if (isStaticAsset(url.pathname) && env.ASSETS) {
              try {
                const assetResponse = await env.ASSETS.fetch(request);
                if (assetResponse.status !== 404) {
                  return assetResponse;
                }
              } catch (e) {
                // Fall through to Next.js handler
              }
            }
`;

// Find the position after "const url = new URL(request.url);" and inject static asset handling
const urlDeclaration = 'const url = new URL(request.url);';
const insertPosition = originalWorker.indexOf(urlDeclaration);

if (insertPosition === -1) {
  console.error('Could not find URL declaration in worker.js');
  process.exit(1);
}

// Insert the static asset check right after the URL declaration
const endOfUrlLine = originalWorker.indexOf('\n', insertPosition);
const wrappedWorker =
  originalWorker.slice(0, endOfUrlLine + 1) +
  staticAssetCheck +
  originalWorker.slice(endOfUrlLine + 1);

fs.writeFileSync(outputPath, wrappedWorker);
console.log('Worker wrapper created successfully at:', outputPath);
