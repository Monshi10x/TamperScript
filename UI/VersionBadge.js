/**
 * Small badge in the Corebridge header (top right) showing which TamperScript build is running:
 * script version, git branch and commit, and where the files were loaded from.
 *
 * - Local install (@require file://...): reads the header's "@resource Local_GitHead" (.git/HEAD -> branch),
 *   "Local_GitLog" (.git/logs/HEAD -> current commit) and "Local_Includes" (the includes file -> @version on disk),
 *   so it also warns when the header installed in Tampermonkey is a different version from the files on disk.
 *   (GM_xmlhttpRequest can't read file:// URLs in Tampermonkey, but @resource file:// can.)
 * - GitHub install (@require .../TamperScript/raw/<branch>/...): branch comes from the URL (TamperStart.js always uses main).
 *
 * Built once at startup - nothing runs on the tick.
 */
class VersionBadge {
      #badge;
      #info = {
            version: "?",
            source: "unknown",
            branch: null,
            commit: null,
            filesVersion: null,
            repoBaseUrl: null,
            error: null
      };

      /**
       * @param {object} [options]
       * @param {HTMLElement} [options.parent] element to append to (defaults to Corebridge's header #LogInfoDiv)
       */
      constructor(options = {}) {
            this.#info.version = this.#getInstalledVersion();
            this.#createBadge(options.parent);
            this.#render();
            this.#loadBuildInfo();
      }

      get info() {return {...this.#info};}

      #getInstalledVersion() {
            try {
                  return GM_info.script.version || "?";
            } catch(error) {
                  return "?";
            }
      }

      #getScriptMetaText() {
            try {
                  return GM_info.scriptMetaStr || "";
            } catch(error) {
                  return "";
            }
      }

      #createBadge(parent) {
            this.#badge = document.createElement("div");
            this.#badge.id = "tamperScriptVersionBadge";
            this.#badge.style.cssText = "font-size:12px;line-height:20px;padding:0px 10px;border-radius:10px;color:white;font-weight:bold;white-space:nowrap;cursor:default;font-family:Arial, sans-serif;";

            let headerContainer = parent || document.getElementById("LogInfoDiv");
            if(headerContainer) {
                  //#LogInfoDiv children all float right - appending last places the badge just left of the welcome/date text
                  this.#badge.style.cssText += "float:right;margin:12px 12px 0px 0px;";
                  headerContainer.appendChild(this.#badge);
            } else {
                  this.#badge.style.cssText += "position:fixed;top:12px;right:320px;z-index:2003;";
                  document.body.appendChild(this.#badge);
            }
      }

      #loadBuildInfo() {
            let metaText = this.#getScriptMetaText();

            let gitHubMatch = metaText.match(/@require\s+https?:\/\/github\.com\/[^/]+\/TamperScript\/raw\/([^/\s]+)\//);
            if(gitHubMatch) {
                  this.#info.source = "GitHub";
                  this.#info.branch = gitHubMatch[1];
                  this.#render();
                  return;
            }

            let repoBaseUrl = this.#getLocalRepoBaseUrl(metaText);
            if(!repoBaseUrl) {
                  this.#render();
                  return;
            }
            this.#info.source = "local";
            this.#info.repoBaseUrl = repoBaseUrl;

            //Tampermonkey blocks GM_xmlhttpRequest to file:// URLs, so the git files are declared in the header as
            //"@resource Local_*" (LocalIncludes.txt / LocalIncludesHome.txt) and read here.
            let head = this.#getResourceText("Local_GitHead");
            if(head) {
                  head = head.trim();
                  let refMatch = head.match(/^ref:\s*refs\/heads\/(.+)$/);
                  if(refMatch) {
                        this.#info.branch = refMatch[1];
                  } else {
                        this.#info.branch = "detached";
                        this.#info.commit = head;
                  }
                  if(!this.#info.commit) this.#info.commit = this.#getCommitFromReflog(this.#getResourceText("Local_GitLog"));
            } else {
                  this.#info.error = "No Local_GitHead resource in the installed header (re-paste LocalIncludes into Tampermonkey)";
            }

            let includes = this.#getResourceText("Local_Includes");
            let versionMatch = includes ? includes.match(/@version\s+(\S+)/) : null;
            if(versionMatch) this.#info.filesVersion = versionMatch[1];

            this.#render();
      }

      #getResourceText(name) {
            try {
                  let text = GM_getResourceText(name);
                  return typeof text === "string" && text.length > 0 ? text : null;
            } catch(error) {
                  return null;
            }
      }

      /** .git/logs/HEAD: each line is "<oldHash> <newHash> <author> <time>\t<message>" - the last line's newHash is the current commit */
      #getCommitFromReflog(reflogText) {
            if(!reflogText) return null;
            let lines = reflogText.trim().split(/\r?\n/);
            let lastLine = lines[lines.length - 1] || "";
            let newHash = lastLine.split(" ")[1];
            return /^[0-9a-f]{40}$/.test(newHash || "") ? newHash : null;
      }

      /** Repo folder as a file:/// URL, derived from the Main.js @require line, e.g. file:\\C:\Users\x\Documents\TamperScript\Main.js */
      #getLocalRepoBaseUrl(metaText) {
            let mainRequire = metaText.match(/@require\s+file:(.*?)Main\.js\s*$/m);
            if(!mainRequire) return null;
            let path = mainRequire[1].replace(/\\/g, "/").replace(/^\/+/, "");
            return "file:///" + encodeURI(path);
      }

      #render() {
            let info = this.#info;
            let shortCommit = info.commit ? info.commit.substring(0, 7) : null;
            let headerOutOfDate = info.filesVersion && info.filesVersion !== info.version;

            let parts = ["v" + info.version];
            if(info.branch) parts.push(info.branch);
            if(shortCommit) parts.push(shortCommit);
            if(info.source === "GitHub") parts.push("GitHub");
            if(!info.branch && info.source === "local") parts.push(info.error ? "branch ?" : "local");
            if(headerOutOfDate) parts.push("⚠ files v" + info.filesVersion);
            let version = document.createElement("span");
            version.className = "versionBadgeVersion";
            version.textContent = parts.shift();
            let details = document.createElement("span");
            details.className = "versionBadgeDetails"; //only the hover tip has these when the header is short of room (Styles_Sales.css)
            details.textContent = parts.map(part => " · " + part).join("");
            this.#badge.replaceChildren(version, details);

            let colour = COLOUR.MidGrey;
            if(headerOutOfDate || info.error) colour = COLOUR.Red;
            else if(info.branch === "main") colour = COLOUR.DarkBlue;
            else if(info.branch) colour = COLOUR.Orange;
            this.#badge.style.backgroundColor = colour;
            this.#badge.style.setProperty("--badge-colour", colour);
            this.#badge.toggleAttribute("data-problem", Boolean(headerOutOfDate || info.error)); //stays a full red label

            let tooltip = [
                  "TamperScript",
                  "Installed header version: " + info.version,
                  "Branch: " + (info.branch || "unknown"),
                  "Commit: " + (info.commit || "unknown"),
                  "Loaded from: " + info.source + (info.repoBaseUrl ? " (" + decodeURI(info.repoBaseUrl) + ")" : "")
            ];
            if(info.filesVersion) tooltip.push("LocalIncludes.txt version: " + info.filesVersion);
            if(headerOutOfDate) tooltip.push("The header installed in Tampermonkey is a different version from LocalIncludes.txt - re-paste the header into Tampermonkey.");
            if(info.error) tooltip.push(info.error + ".");
            this.#badge.title = tooltip.join("\n");
      }
}
