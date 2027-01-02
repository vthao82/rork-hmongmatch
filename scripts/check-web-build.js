// Stops `firebase deploy --only hosting` if the website build is missing or incomplete.
const fs = require("fs");
const path = require("path");

const index = path.join(__dirname, "..", "expo", "dist", "index.html");
if (!fs.existsSync(index)) {
  console.error("\nWebsite build missing (expo/dist/index.html not found).");
  console.error("Run the web export first: cd expo, then node node_modules/expo/bin/cli export -p web --clear\n");
  process.exit(1);
}
console.log("Website build found: " + index);
require("./site/build.js");
