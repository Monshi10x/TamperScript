const fs = require('fs');

// e.g. node ReplaceGithubwithLocal.js work
// Command-line argument: 'work' or 'home'
// Writes that PC's local-disk copy of each board header (GitHub URLs -> local file paths).
// 'work' writes the _Work files, 'home' the _Home file. Neither touches the other's.
const mode = process.argv[2];

if(!mode || !['work', 'home'].includes(mode)) {
      console.error("❌ Please specify 'work' or 'home' as an argument.");
      process.exit(1);
}

// [input (GitHub URLs), output (local paths)]
const headers = {
      work: [
            ['TamperStartDesign.js', 'TamperStartDesign_Work.js'],
            ['TamperStartProduction.js', 'TamperStartProduction_Work.js'],
      ],
      home: [
            ['TamperStartDesign.js', 'TamperStartDesign_Home.js'],
      ],
}[mode];

const baseGitHubUrl = 'https://github.com/Monshi10x/TamperScript/raw/main/';
const baseLocalPath_Work = 'file://C:\\Users\\Tristan PC\\Documents\\TamperScript\\';
const baseLocalPath_Home = 'file://C:\\Users\\monsh\\Documents\\TamperScript\\';

const baseLocalPath = mode === 'work' ? baseLocalPath_Work : baseLocalPath_Home;
const gitHubUrlPattern = new RegExp(baseGitHubUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\S+)', 'g');

for(const [inputFile, outputFile] of headers) {
      const content = fs.readFileSync(inputFile, 'utf8');

      // Each GitHub URL becomes a local path with backslashes throughout. Done per URL, because the work path
      // contains a space ("Tristan PC"), so a later "file://\S+" pass would stop there and leave forward slashes.
      let count = 0;
      const replaced = content.replace(gitHubUrlPattern, (match, rest) => {
            count++;
            // The update links must name the local copy itself, or Tampermonkey updates it to the GitHub version.
            const file = rest === inputFile ? outputFile : rest;
            const path = baseLocalPath + file.replace(/\//g, '\\');
            return mode === 'work' ? path.replace(/\//g, '\\') : path; // the home files keep file://
      });

      if(count === 0) {
            console.error(`❌ No GitHub URLs found in ${inputFile}; ${outputFile} not written.`);
            process.exitCode = 1;
            continue;
      }

      fs.writeFileSync(outputFile, replaced, 'utf8');
      console.log(`✅ ${count} links replaced using ${mode.toUpperCase()} path. Output saved to: ${outputFile}`);
}
