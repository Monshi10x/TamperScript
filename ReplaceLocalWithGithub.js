const fs = require('fs');
const path = require('path');

// Command-line argument: 'work' or 'home'
const mode = process.argv[2]; // e.g. node replaceLocalWithGitHub.js work

if(!mode || !['work', 'home'].includes(mode)) {
      console.error("❌ Please specify 'work' or 'home' as an argument.");
      process.exit(1);
}

// File paths
const inputFile = 'LocalIncludes.txt';
const outputFile = 'TamperStart.js';

const baseGitHubUrl = 'https://github.com/Monshi10x/TamperScript/raw/main/';
const baseLocalPath_Work = 'file://C:\\Users\\Tristan PC\\Documents\\TamperScript\\';
const baseLocalPath_Home = 'file://C:\\Users\\monsh\\Documents\\TamperScript\\';

const baseLocalPath = mode === 'work' ? baseLocalPath_Work : baseLocalPath_Home;

// Read the input
const content = fs.readFileSync(inputFile, 'utf8');

// Replace local paths with GitHub URLs, and convert backslashes to forward slashes.
// LocalIncludes.txt may write the prefix as "file://" or "file:\\" - accept either.
const escapedPathAfterProtocol = baseLocalPath.replace(/^file:\/\//, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const localPathPattern = new RegExp('file:[\\\\/]{2}' + escapedPathAfterProtocol, 'g');
const replacementCount = (content.match(localPathPattern) || []).length;

const replaced = content.replace(localPathPattern, baseGitHubUrl).replace(/\\/g, '/');

// Refuse to write a TamperStart.js that still points at local files (e.g. wrong work/home mode)
const leftoverLocalPaths = (replaced.match(/file:\/\//g) || []).length;
if(replacementCount === 0 || leftoverLocalPaths > 0) {
      console.error(`❌ ${replacementCount} local paths replaced, ${leftoverLocalPaths} file:// paths left. Is '${mode}' the right mode for the paths in ${inputFile}? ${outputFile} was NOT written.`);
      process.exit(1);
}

// Save output
fs.writeFileSync(outputFile, replaced, 'utf8');

console.log(`✅ ${replacementCount} local paths for ${mode.toUpperCase()} converted to GitHub URLs. Output saved to: ${outputFile}`);
