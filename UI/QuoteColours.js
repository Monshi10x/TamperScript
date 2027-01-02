
/**
 * The page colours that were picked on this computer in the Colours panel, which had a colour picker for each main part of the dark page (v10.822 to v10.898; taken off in
 * v10.899 at the user's request, and in the git history). They're the --q-... variables at the top of the "Dark quote page" section of Styles_Sales.css, set on <html>,
 * where they win over the stylesheet.
 */
class QuoteColours {
      static #COLOURS_KEY = "quoteColours_changed";

      #changed = {};

      constructor() {
            let saved = {};
            try {
                  saved = JSON.parse(GM_getValue(QuoteColours.#COLOURS_KEY, "{}")) || {};
            } catch(error) {
                  console.warn("[TamperScript] The saved quote colours couldn't be read, so the standard ones are used", error);
            }
            for(let [name, colour] of Object.entries(saved)) {
                  if(!/^--q-[\w-]+$/.test(name) || !/^#[0-9a-f]{6}$/.test(colour)) continue;
                  this.#changed[name] = colour;
                  document.documentElement.style.setProperty(name, colour);
            }
      }

      /** The picked colours as CSS, for the page's first paint on the next load (keepDarkStylesForNextLoad in Main.js) */
      get savedStyles() {
            let names = Object.keys(this.#changed);
            if(names.length === 0) return "";
            return "\n.ts-quotedark { " + names.map(name => name + ": " + this.#changed[name] + ";").join(" ") + " }\n";
      }
}
