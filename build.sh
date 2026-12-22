# Rebuild assets/js/world.js after editing src/. Needs: npm i three esbuild (anywhere on NODE_PATH).
npx esbuild src/world.js --bundle --minify --format=iife --global-name=World --target=es2021 --outfile=assets/js/world.js
