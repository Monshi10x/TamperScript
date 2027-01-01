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

// "@resource Local_*" lines (e.g. .git/HEAD for the version badge) only exist on the local disk - GitHub has no .git folder,
// and Tampermonkey won't install a script whose resource 404s, so they are left out of TamperStart.js.
const localOnlyResourcePattern = /^\/\/\s*@resource\s+Local_\S+\s.*$/;
const contentForGitHub = content.split('\n').filter(line => !localOnlyResourcePattern.test(line.replace(/\r$/, ''))).join('\n');
const replacementCount = (contentForGitHub.match(localPathPattern) || []).length;

const replaced = contentForGitHub.replace(localPathPattern, baseGitHubUrl).replace(/\\/g, '/');

// Refuse to write a TamperStart.js that still points at local files (e.g. wrong work/home mode)
const leftoverLocalPaths = (replaced.match(/file:\/\//g) || []).length;
if(replacementCount === 0 || leftoverLocalPaths > 0) {
      console.error(`❌ ${replacementCount} local paths replaced, ${leftoverLocalPaths} file:// paths left. Is '${mode}' the right mode for the paths in ${inputFile}? ${outputFile} was NOT written.`);
      process.exit(1);
}

// Save output
fs.writeFileSync(outputFile, replaced, 'utf8');

console.log(`✅ ${replacementCount} local paths for ${mode.toUpperCase()} converted to GitHub URLs. Output saved to: ${outputFile}`);

writeExtensionStyles();

// Work mode: also regenerate the home PC copy of LocalIncludes.txt so the two never drift (same content/version, home paths).
// Home paths use the form: file://C:\Users\monsh\Documents\TamperScript\Common\Toggle.js
if(mode === 'work') {
      const homeIncludesFile = 'LocalIncludesHome.txt';
      const homeLinePattern = new RegExp('file:[\\\\/]{2}' + escapedPathAfterProtocol + '(.*)$');
      const homeContent = content.split('\n').map(line => {
            const hasCarriageReturn = line.endsWith('\r');
            const body = hasCarriageReturn ? line.slice(0, -1) : line;
            //@require: all backslashes (file://C:\Users\monsh\...\Common\Toggle.js).
            //@resource: keep forward slashes after the repo folder (...\TamperScript\Images/Icon-Find.svg) like LocalIncludes.txt -
            //with an all-backslash path Tampermonkey can't work out the file type, so GM_getResourceURL returns "data:application;base64"
            //and the browser won't render the icons/images.
            const isResource = /@resource\s/.test(body);
            let converted = body.replace(homeLinePattern, (match, relativePath) => baseLocalPath_Home + (isResource ? relativePath.replace(/\\/g, '/') : relativePath.replace(/\//g, '\\')));
            //the version badge compares the installed header with the includes file on disk - at home that's this file
            if(/@resource\s+Local_Includes\s/.test(converted)) converted = converted.replace(/LocalIncludes\.txt$/, homeIncludesFile);
            return converted + (hasCarriageReturn ? '\r' : '');
      }).join('\n');

      fs.writeFileSync(homeIncludesFile, homeContent, 'utf8');
      console.log(`✅ Home PC includes saved to: ${homeIncludesFile}`);
}

/**
 * The Chrome extension (QuickEdit/extension) can only read files in its own folder, so it gets a copy of the dark section of Styles_Sales.css.
 * Both are stamped with the time the section last changed: darkStart.js uses this copy or the one Main.js saved in the browser, whichever is newer.
 */
function writeExtensionStyles() {
      const cssFile = 'Styles/Styles_Sales.css';
      const extensionFile = 'QuickEdit/extension/darkStyles.js';
      const sectionStart = '/* ===== Dark quote page';
      const stampPattern = /^\/\* dark styles of \S+ \*\/\n/m;

      const css = fs.readFileSync(cssFile, 'utf8').replace(/\r\n/g, '\n');
      const start = css.indexOf(sectionStart);
      if(start < 0) {
            console.error(`❌ "${sectionStart}" isn't in ${cssFile}. ${extensionFile} was NOT written.`);
            process.exitCode = 1;
            return;
      }
      const section = css.slice(start);
      const unstamped = section.replace(stampPattern, '').trimEnd() + '\n';

      const existing = fs.existsSync(extensionFile) ? fs.readFileSync(extensionFile, 'utf8').replace(/\r\n/g, '\n') : '';
      const oldStamp = (section.match(stampPattern) || [])[0];
      if(oldStamp && existing === toExtensionFile(addStamp(unstamped, oldStamp))) {
            console.log(`✅ ${extensionFile} is already up to date`);
            return;
      }

      const stamped = addStamp(unstamped, `/* dark styles of ${new Date().toISOString().slice(0, 19)}Z */\n`);
      fs.writeFileSync(cssFile, css.slice(0, start) + stamped, 'utf8');
      fs.writeFileSync(extensionFile, toExtensionFile(stamped), 'utf8');
      console.log(`✅ The extension's copy of the dark styles saved to: ${extensionFile}`);

      //after the section's opening comment, so that it still starts with its heading
      function addStamp(text, stamp) {
            const end = text.indexOf('*/') + 3;
            return text.slice(0, end) + stamp + text.slice(end);
      }

      //one line of CSS per line, so a change is easy to see in Git
      function toExtensionFile(text) {
            return '//Generated from Styles/Styles_Sales.css by: node ReplaceLocalWithGithub.js work. Never edit it here\n'
                  + 'globalThis.tsDarkStyles = [\n' + text.split('\n').map(line => '\t' + JSON.stringify(line)).join(',\n') + '\n].join("\\n");\n';
      }
}
