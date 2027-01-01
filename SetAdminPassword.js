// ---------------------------------------------------------------------------------------------------------------
// Sets the Admin window's password. Only a salted hash of it is saved (ADMIN_PASSWORD in Menus/LHS_Menu/Admin.js),
// because this repo is public. Run it on your own PC, in the repo's folder:
//
//    node SetAdminPassword.js
//
// The password is typed in twice and isn't shown or saved. Then commit Admin.js. Other PCs only get it with a new
// @version, like any other change.
// ---------------------------------------------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const adminFile = path.join(__dirname, 'Menus', 'LHS_Menu', 'Admin.js');
const MIN_LENGTH = 12;
const ITERATIONS = 600000;
const passwordPattern = /const ADMIN_PASSWORD = \{.*?\};/;

/** Reads one line without showing it. */
function askHidden(question) {
      return new Promise(resolve => {
            let typed = '';
            process.stdout.write(question);
            process.stdin.setRawMode(true);
            process.stdin.setEncoding('utf8');
            process.stdin.resume();
            const onData = text => {
                  for(const character of text) {
                        if(character === '\u0003') {process.stdout.write('\nCancelled. Nothing was changed.\n'); process.exit(1);}
                        if(character === '\r' || character === '\n') {
                              process.stdin.off('data', onData);
                              process.stdin.setRawMode(false);
                              process.stdin.pause();
                              process.stdout.write('\n');
                              resolve(typed);
                              return;
                        }
                        if(character === '\u007f' || character === '\b') typed = typed.slice(0, -1);
                        else if(character >= ' ') typed += character;
                  }
            };
            process.stdin.on('data', onData);
      });
}

function stop(message) {
      console.error(`❌ ${message} Nothing was changed.`);
      process.exit(1);
}

(async () => {
      if(!process.stdin.isTTY) stop('Run this in a normal terminal window, so the password can be typed without being shown.');

      const content = fs.readFileSync(adminFile, 'utf8');
      if(!passwordPattern.test(content)) stop(`ADMIN_PASSWORD wasn't found in ${adminFile}.`);

      const password = await askHidden(`New Admin password (at least ${MIN_LENGTH} characters, typing isn't shown): `);
      if(password.length < MIN_LENGTH) stop(`That's shorter than ${MIN_LENGTH} characters.`);
      if(await askHidden('The same again: ') !== password) stop("The two don't match.");

      const salt = crypto.randomBytes(16);
      const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
      const line = `const ADMIN_PASSWORD = {salt: "${salt.toString('hex')}", iterations: ${ITERATIONS}, hash: "${hash.toString('hex')}"};`;
      fs.writeFileSync(adminFile, content.replace(passwordPattern, () => line), 'utf8');

      console.log('✅ New Admin password set. Commit Menus/LHS_Menu/Admin.js to use it.');
})();
