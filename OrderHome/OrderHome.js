(function() {
      'use strict';
})();

/**
 * The dark look, on estimates and invoices. The styling is the quote page's (Styles_Sales.css, from "Dark quote page" down), which Main.js keeps a copy of
 * in the browser. The Quick Edit extension puts it on before the page is drawn (darkStart.js), so this is for a computer without it.
 */
function addDarkLook() {
      const root = document.documentElement;
      if(root.classList.contains("ts-orderhome")) return;
      let styles = null;
      try {
            styles = localStorage.getItem("quoteDarkStyles"); //also in Main.js and darkStart.js
      } catch(error) {
            return;
      }
      if(!styles || !styles.includes(".ts-orderhome")) return; //no quote opened yet with a version that has this page's styling
      const element = document.createElement("style");
      element.id = "quoteDarkEarlyStyles";
      element.textContent = styles;
      root.appendChild(element);
      root.classList.add("ts-quotedark", "ts-orderhome");
}

addDarkLook();
window.addEventListener("load", () => new OrderHome());

class OrderHome {
      githubBranch = "main";
      //known static info:
      //BSB: 014-218
      //Account: 3064-70312
      //Account Name: The Trustee for Cargill Investment Trust
      //Payment Reference: <span id="quote-number">#QT-1000</span> 
      //CardSurcharge 2.5%
      //Quote or invoice number - get from span with id = 'lblOrderNumber'

      #emailTemplateContainer;
      #emailModalIsOpen = false;
      #templateBaseUrl;
      #templateDefinitions = [
            {key: "QuoteWording", label: "Quote Wording", file: "QuoteWording.txt", emailSubject: "Quote from Signarama Springwood {%InvoiceOrQuoteNumber%}"},
            {key: "QuoteFollowUp", label: "Quote Follow Up - Manual", file: "QuoteFollowUp.txt", emailSubject: "Quote Follow-up from Signarama Springwood"},
            {key: "QuoteFollowUpSecondTime", label: "Quote Follow Up 2nd - Manual", file: "QuoteFollowUpSecondTime.txt", emailSubject: "Quote Follow-up from Signarama Springwood"},
            {key: "OrderDepositRequest", label: "Deposit Request", file: "OrderDepositRequestWording.txt", emailSubject: "Deposit Request from Signarama Springwood"},
            {key: "OrderDepositPaidThanks", label: "Deposit Paid Thanks", file: "OrderDepositPaidThanks.txt", emailSubject: "Deposit Receipt from Signarama Springwood"},
            {key: "OrderLogoNotSuitable", label: "Logo Not Suitable", file: "LogoNotUsable.txt", emailSubject: "Logo Request from Signarama Springwood"},
            {key: "OrderFinalPaymentRequest", label: "Final Payment Request", file: "OrderFinalPaymentRequest.txt", emailSubject: "Balance Due - Signarama Springwood"},
            {key: "GoogleReview", label: "Google Review", file: "GoogleReview.txt", emailSubject: "Review Signarama Springwood"},
      ];
      #emailTemplates = {};
      #userInfo = null;
      #attachmentCache = new Map();
      #pendingAttachmentLoads = 0;
      #sendButtonLoader = null;
      #pdfFooter = null;
      #pdfLibraryLoading = null;
      #coverSheetOrientation = "landscape"; // Change to "portrait" if needed.
      #defaultAttachmentFiles = [
            {name: "Capabilities One Page 3D CUT LETTERS V2 (E).pdf", isDefault: false},
            {name: "Capabilities One Page 3D FABRICATED LETTERS (E).pdf", isDefault: false},
            {name: "Capabilities One Page 3D Illuminated Reception Sign (E).pdf", isDefault: false},
            {name: "Capabilities One Page 3D Illuminated Sign (E).pdf", isDefault: false},
            {name: "Capabilities One Page A Frames (E) 2.pdf", isDefault: false},
            {name: "Capabilities One Page ACM Sign (E).pdf", isDefault: false},
            {name: "Capabilities One Page Braille Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Builders Banner Mesh (E).pdf", isDefault: false},
            {name: "Capabilities One Page Bunting Flags (E).pdf", isDefault: false},
            {name: "Capabilities One Page Business Sign - Internal (E).pdf", isDefault: false},
            {name: "Capabilities One Page Business Sign -External (E).pdf", isDefault: false},
            {name: "Capabilities One Page Clear Acrylic and Glass Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Commercial Business Signage External (E).pdf", isDefault: false},
            {name: "Capabilities One Page Commercial Business Signage Internal (E).pdf", isDefault: false},
            {name: "Capabilities One Page Container Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Corflute (E).pdf", isDefault: false},
            {name: "Capabilities One Page Custom Whiteboard Graphics E.pdf", isDefault: false},
            {name: "Capabilities One Page Custom Whiteboards & Magnets (E).pdf", isDefault: false},
            {name: "Capabilities One Page CUT ACM Sign (E).pdf", isDefault: false},
            {name: "Capabilities One Page Directory Boards (E).pdf", isDefault: false},
            {name: "Capabilities One Page Door Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Fabric arch - 2 (E).pdf", isDefault: false},
            {name: "Capabilities One Page Feather Flags (E).pdf", isDefault: false},
            {name: "Capabilities One Page Fence Banner (E) V2.pdf", isDefault: false},
            {name: "Capabilities One Page Fence Banner PRINT (E) V3.pdf", isDefault: false},
            {name: "Capabilities One Page Flag Bases (E).pdf", isDefault: false},
            {name: "Capabilities One Page Flag Sizes (E).pdf", isDefault: false},
            {name: "Capabilities One Page Flags (E).pdf", isDefault: false},
            {name: "Capabilities One Page Floor Graphics (E).pdf", isDefault: false},
            {name: "Capabilities One Page LIGHTBOXES Acrylic Faces V2 (E).pdf", isDefault: false},
            {name: "Capabilities One Page LIGHTBOXES Banner faces (E).pdf", isDefault: false},
            {name: "Capabilities One Page LIGHTBOXES Fabric Faces (E).pdf", isDefault: false},
            {name: "Capabilities One Page LIGHTBOXES Push Through (E).pdf", isDefault: false},
            {name: "Capabilities One Page LIGHTBOXES Shaped (E).pdf", isDefault: false},
            {name: "Capabilities One Page Magnets (E).pdf", isDefault: false},
            {name: "Capabilities One Page Marquee (E).pdf", isDefault: false},
            {name: "Capabilities One Page Media Walls EMAIL.pdf", isDefault: false},
            {name: "Capabilities One Page Neon and Faux Neon Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Plaque (E).pdf", isDefault: false},
            {name: "Capabilities One Page Polyn Refurb (E).pdf", isDefault: false},
            {name: "Capabilities One Page POST AND PANEL SIGNS (E).pdf", isDefault: false},
            {name: "Capabilities One Page Pull Up Banners (E).pdf", isDefault: false},
            {name: "Capabilities One Page PVC Banners E.pdf", isDefault: false},
            {name: "Capabilities One Page Pylon (E).pdf", isDefault: false},
            {name: "Capabilities One Page Reception Signs - Front Lit Resin Face (E).pdf", isDefault: false},
            {name: "Capabilities One Page Reception signs - non-illuminated (E)V1.pdf", isDefault: false},
            {name: "Capabilities One Page Sailtrack Banners (E).pdf", isDefault: false},
            {name: "Capabilities One Page Schools - External (E).pdf", isDefault: false},
            {name: "Capabilities One Page Schools - Internal 3 (E).pdf", isDefault: false},
            {name: "Capabilities One Page Street and Road Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Table Throws (E).pdf", isDefault: false},
            {name: "Capabilities One Page Teardrop Flags (E).pdf", isDefault: false},
            {name: "Capabilities One Page Trade Work - CNC Router Cutting (E).pdf", isDefault: false},
            {name: "Capabilities One Page Trade Work - Laser Cutting (E).pdf", isDefault: false},
            {name: "Capabilities One Page Trade Work - Painting (E).pdf", isDefault: false},
            {name: "Capabilities One Page Trade Work - Welding (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Bus (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Cars (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Cut Vinyl E 2.pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Fleet (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Full Wrap (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Partial and Full Wrap (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Spot Graphics (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Trailer (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Truck - Cut Graphics (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Truck (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Truck Warp (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Utes (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Utes with Trays (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Utes with Trays + spot (E).pdf", isDefault: false},
            {name: "Capabilities One Page Vehicle Graphics - Vans (E).pdf", isDefault: false},
            {name: "Capabilities One Page Wall Graphics (E).pdf", isDefault: false},
            {name: "Capabilities One Page Warehouse Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page WHS Boards & Display Boards (E).pdf", isDefault: false},
            {name: "Capabilities One Page WHS Signs (E).pdf", isDefault: false},
            {name: "Capabilities One Page Window Graphics - Cut Frosting (E).pdf", isDefault: false},
            {name: "Capabilities One Page Window Graphics - Oneway (E).pdf", isDefault: false},
            {name: "Capabilities One Page Window Graphics - Plain Frosting E.pdf", isDefault: false},
            {name: "Capabilities One Page Window Graphics - Printed Frosting (E).pdf", isDefault: false},
            {name: "Capabilities One Page Window Graphics - Safety Strip (E).pdf", isDefault: false},
            {name: "Capabilities One Page Window Graphics - Vinyl PRINT-01.jpg", isDefault: false},
            {name: "Vehicle Graphics - Spot Graphics - Basic (E).pdf", isDefault: false}
      ];
      #defaultAttachmentBaseUrl = "https://raw.githubusercontent.com/Monshi10x/TamperScript/" + this.githubBranch + "/OrderHome/EmailAttachments/";

      // Quote status automation: sending an estimate email moves its items to
      // "QUOTE : Awaiting Customer Approval", which starts Corebridge's follow-up emails.
      static QUOTE_AWAITING_APPROVAL_TEXT = "QUOTE : Awaiting Customer Approval";
      // Quote statuses that are past the "sent" stage and must never be changed.
      static QUOTE_STATUSES_TO_KEEP = ["QUOTE : Awaiting Customer Approval", "QUOTE : Approved", "QUOTE : Cancelled"];
      #markAwaitingApprovalCheckbox = null;
      // Set when Send is clicked with the tick box on; acted on only once Corebridge reports the email sent.
      #quoteStatusPendingSend = false;
      #statusUpdateInProgress = false;

      // Email Estimate opens with Corebridge's own copy of the quote wording, whose green ticks show as ">" and "?".
      // It is replaced once per opening with this template, the same as clicking its button.
      static AUTO_TEMPLATE_KEY = "QuoteWording";
      static ESTIMATE_EMAIL_REASON = "CUST_ORDER_ESTIMATE";
      // Set while waiting to apply the template: {contentArea, customerFirstName, quoteNumber, originalHtml}
      #pendingAutoTemplate = null;
      #startupLoadsFinished = false;

      constructor() {
            const defaultTemplateBaseUrl = "https://raw.githubusercontent.com/Monshi10x/TamperScript/" + this.githubBranch + "/OrderHome/EmailTemplates/";
            this.#templateBaseUrl = window.ORDER_HOME_TEMPLATE_BASE_URL
                  || defaultTemplateBaseUrl;

            // Registered once. Capture phase runs before the Send button's inline onclick.
            document.addEventListener("click", (e) => this.onSendEmailClickCapture(e), true);
            this.patchSendEmailComplete();
            this.prefetchEditPage();

            this.start();
            setInterval(() => this.tick(), 100);
      }

      /**
       * Corebridge's server takes 2-9 seconds to send the edit page (longer for bigger quotes), although the page itself is nearly
       * identical for every quote: the products and prices are only fetched once it opens. So Chrome downloads it in advance
       * (speculation rules), and Edit opens it at once. Chrome decides whether to do it: in testing (Dec
       * 2026) it did about a third of the time, for reasons we couldn't pin down. When it doesn't, Edit works the normal way.
       * Corebridge's check for someone else's changes still runs when Edit is clicked.
       * Quotes download straight away. So do orders with the Quick Edit extension, which makes their page quick for the server too. Without it, orders, which are
       * mostly only looked at, download when the mouse reaches the Edit link.
       */
      prefetchEditPage() {
            try {
                  const supportsPrefetch = HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules");
                  const editLink = document.getElementById("lbEditOrder");
                  const page = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
                  const editPath = page.OrderProperties && page.OrderProperties.EditProductWithWizardNavigateUrl;
                  if(!supportsPrefetch || !editLink || !editPath || typeof page.ResolvePath !== "function") return;

                  const prefetch = () => {
                        if(editLink.classList.contains("btnDisabled2")) return;
                        //must be exactly the address Corebridge's Edit click goes to
                        const editUrl = new URL(page.ResolvePath(editPath), location.href);
                        if(editUrl.origin !== location.origin) return;
                        const rules = document.createElement("script");
                        rules.type = "speculationrules";
                        rules.textContent = JSON.stringify({prefetch: [{source: "list", urls: [editUrl.href], eagerness: "immediate"}]});
                        document.head.appendChild(rules);
                  };
                  if(page.OrderProperties.IsEstimate || editPath.includes("quickOrderId=")) prefetch();
                  else editLink.addEventListener("pointerenter", prefetch, {once: true});
            } catch(error) {
                  console.warn("OrderHome: the edit page wasn't downloaded in advance", error);
            }
      }

      async start() {
            await Promise.all([this.fetchEmailTemplates(), this.fetchCurrentUser()]);
            this.#startupLoadsFinished = true;
            this.initPaymentModal();
      }

      tick() {
            this.tickEmailModal();
            this.tickPdfFooter();
      }

      async fetchEmailTemplates() {
            await Promise.all(this.#templateDefinitions.map(async (template) => {
                  try {
                        const response = await fetch(`${this.#templateBaseUrl}${template.file}`);
                        if(!response.ok) {
                              throw new Error(`Failed to load ${template.file}`);
                        }
                        const content = await response.text();
                        this.#emailTemplates[template.key] = content;
                  } catch(error) {
                        console.error("OrderHome template load error:", error);
                        this.#emailTemplates[template.key] = "";
                  }
            }));
      }

      async fetchCurrentUser() {
            try {
                  const response = await fetch("https://sar10686.corebridge.net/Api/OrderEntryProducts/GetProductMultiQuantitiesCheck?orderProductIds=0", {
                        method: "GET",
                        credentials: "include",
                        mode: "cors",
                        headers: {
                              "accept": "*/*",
                              "accept-language": "en-US,en;q=0.9",
                              "content-type": "application/json; charset=utf-8",
                              "x-requested-with": "XMLHttpRequest"
                        },
                        referrer: "https://sar10686.corebridge.net/SalesModule/Estimates/QuickPrice.aspx"
                  });

                  if(!response.ok) {
                        throw new Error(`HTTP ${response.status} – ${response.statusText}`);
                  }

                  const data = await response.json();
                  const user = data?.RelatedProperties?.User;
                  if(user) {
                        this.#userInfo = {
                              firstName: user.FirstName || "",
                              lastName: user.LastName || "",
                              email: user.EmailAddress || "",
                              phone: user.CellPhoneNumber || user.WorkPhoneNumber || user.HomePhoneNumber || ""
                        };
                        console.log("OrderHome salesperson info:", {
                              name: `${this.#userInfo.firstName} ${this.#userInfo.lastName}`.trim(),
                              phone: this.#userInfo.phone,
                              email: this.#userInfo.email
                        });
                  }
            } catch(error) {
                  console.error("OrderHome user fetch error:", error);
                  this.#userInfo = null;
            }
      }

      tickEmailModal() {
            const overlayContainer = document.getElementById("simplemodal-container");
            const overlay = document.getElementById("simplemodal-overlay");
            //every Corebridge window opens in this container, and once the email window has been used, what it needs is on the page for all of them
            const isEmailWindow = overlayContainer?.querySelector("#clientEmailFormOneModal") != null;

            if(isEmailWindow && overlay) {
                  if(!this.#emailModalIsOpen) {
                        this.#emailModalIsOpen = true; //stays true after an error, so it isn't repeated every tick
                        if(!this.renderTemplatePanel(overlayContainer)) this.#emailModalIsOpen = false; //not filled in yet: tried again next tick
                  }
                  this.applyPendingAutoTemplate();
            } else {
                  this.#emailModalIsOpen = false;
                  this.#pendingAutoTemplate = null;
                  this.#pendingAttachmentLoads = 0;
                  this.updateSendButtonLoadingState();
                  if(this.#emailTemplateContainer) {
                        deleteElement(this.#emailTemplateContainer);
                        this.#emailTemplateContainer = null;
                        this.#markAwaitingApprovalCheckbox = null;
                  }
            }
      }

      /** Returns false if the email window isn't ready yet. */
      renderTemplatePanel(overlayContainer) {
            //only the email's own editor: the page also has one for the order's notes and one for product summaries, both before it
            const contentArea = overlayContainer.querySelector("#clientEmailFormOneModal .trumbowyg-editor");
            const customerFullNameNode = document.querySelectorAll(".eItem")?.[0]?.childNodes?.[0];
            const quoteNumber = document.querySelector("#lblOrderNumber").textContent;

            if(!contentArea || !customerFullNameNode) {
                  return false;
            }

            const customerFirstName = customerFullNameNode.nodeValue.split(" ")[0];

            if(getComputedStyle(overlayContainer).position === "static") {
                  overlayContainer.style.position = "relative";
            }

            this.#emailTemplateContainer = document.createElement("div");
            this.#emailTemplateContainer.id = "order-home-template-panel";
            this.#emailTemplateContainer.style = [
                  "position:absolute",
                  "top:0",
                  "bottom:0",
                  "right:-650px",
                  "width:624px",
                  "height:auto",
                  "background-color:#111827",
                  "color:#e5e7eb",
                  "display:flex",
                  "flex-direction:row",
                  "gap:12px",
                  "padding:12px",
                  "box-sizing:border-box",
                  "box-shadow:0 10px 30px rgba(0,0,0,0.35)",
                  "border-radius:8px",
                  "z-index:2010"
            ].join(";");

            const templateColumn = document.createElement("div");
            templateColumn.style.display = "flex";
            templateColumn.style.flexDirection = "column";
            templateColumn.style.gap = "12px";
            templateColumn.style.width = "300px";
            templateColumn.style.minWidth = "300px";
            templateColumn.style.minHeight = "0";

            const attachmentColumn = document.createElement("div");
            attachmentColumn.style.display = "flex";
            attachmentColumn.style.flexDirection = "column";
            attachmentColumn.style.width = "300px";
            attachmentColumn.style.minWidth = "300px";
            attachmentColumn.style.minHeight = "0";
            attachmentColumn.style.paddingLeft = "12px";
            attachmentColumn.style.borderLeft = "1px solid #1f2937";
            attachmentColumn.style.overflowY = "auto";

            const header = document.createElement("div");
            header.innerText = "Email Templates";
            header.style.fontWeight = "700";
            header.style.fontSize = "16px";
            header.style.letterSpacing = "0.2px";

            const buttonContainer = document.createElement("div");
            buttonContainer.style.display = "flex";
            buttonContainer.style.flexDirection = "column";
            buttonContainer.style.gap = "8px";
            buttonContainer.style.flex = "1";
            buttonContainer.style.minHeight = "0";
            buttonContainer.style.overflowY = "auto";

            this.#templateDefinitions.forEach((template) => {
                  this.createTemplateButton(template, customerFirstName, quoteNumber, contentArea, buttonContainer);
            });

            const effectsContainer = this.buildTextEffects(contentArea);
            const attachmentsContainer = this.buildAttachmentSelector();

            templateColumn.appendChild(header);
            templateColumn.appendChild(buttonContainer);
            const quoteStatusContainer = this.buildQuoteStatusOption();
            if(quoteStatusContainer) {
                  templateColumn.appendChild(quoteStatusContainer);
            }
            templateColumn.appendChild(effectsContainer);

            attachmentColumn.appendChild(attachmentsContainer);

            this.#emailTemplateContainer.appendChild(templateColumn);
            this.#emailTemplateContainer.appendChild(attachmentColumn);

            overlayContainer.appendChild(this.#emailTemplateContainer);

            this.ensureDefaultAttachments();
            this.queueAutoTemplate(contentArea, customerFirstName, quoteNumber);
            return true;
      }

      /** Only for Email Estimate - other emails (invoices, proofs...) keep Corebridge's wording. */
      queueAutoTemplate(contentArea, customerFirstName, quoteNumber) {
            const emailReason = document.querySelector("#hfClientEmailCbEmailReason")?.value;
            if(emailReason !== OrderHome.ESTIMATE_EMAIL_REASON) {
                  return;
            }

            this.#pendingAutoTemplate = {contentArea, customerFirstName, quoteNumber, originalHtml: contentArea.innerHTML};
            this.applyPendingAutoTemplate();
      }

      /** Called from the tick as well, because the window can be opened before the templates have loaded. */
      applyPendingAutoTemplate() {
            const pending = this.#pendingAutoTemplate;
            if(!pending || !this.#startupLoadsFinished) {
                  return;
            }
            this.#pendingAutoTemplate = null;

            // Already edited, or another template button was clicked, while waiting.
            if(pending.contentArea.innerHTML !== pending.originalHtml) {
                  return;
            }
            // These details are filled in by the template, so without them Corebridge's own wording is the safer email.
            if(!this.#userInfo || this.calculateAmountDue() === null) {
                  console.warn("[OrderHome] Quote Wording not applied automatically: salesperson or deposit amount not found.");
                  return;
            }

            const template = this.#templateDefinitions.find((definition) => definition.key === OrderHome.AUTO_TEMPLATE_KEY);
            this.applyTemplate(template, pending.customerFirstName, pending.quoteNumber, pending.contentArea, {focusEditor: false});
      }

      /** Puts the template in the email body and subject. Returns false if the template didn't load. */
      applyTemplate(template, customerFirstName, quoteNumber, contentArea, {focusEditor = true} = {}) {
            const templateContent = this.#emailTemplates[template.key];
            if(!templateContent) {
                  return false;
            }

            const personalizedContent = this.personalizeTemplate(templateContent, customerFirstName, quoteNumber);
            contentArea.innerHTML = personalizedContent;
            this.applyTemplateEmailSubject(template, customerFirstName, quoteNumber);

            // Trigger a synthetic keyup event because it wasn't saving
            const event = new KeyboardEvent('keyup', {
                  key: 'Enter',
                  code: 'Enter',
                  keyCode: 13,
                  which: 13,
                  bubbles: true
            });
            if(focusEditor) {
                  contentArea.focus();
            }
            contentArea.dispatchEvent(event);
            return true;
      }

      createTemplateButton(template, customerFirstName, quoteNumber, contentArea, parent) {
            createButton(template.label, "width:calc(100% - 20px);", (e) => {
                  e.preventDefault();
                  this.applyTemplate(template, customerFirstName, quoteNumber, contentArea);
            }, parent);
      }

      getPageWindow() {
            return typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      }

      /**
       * Reads the product status dropdowns. Only estimates offer the
       * "QUOTE : Awaiting Customer Approval" option, so orders return isEstimate: false.
       */
      getQuoteStatusPlan() {
            const items = [];
            document.querySelectorAll("select.selectDdOrderProductStatus").forEach((select) => {
                  const awaitingOption = Array.from(select.options).find((option) => option.text.trim() === OrderHome.QUOTE_AWAITING_APPROVAL_TEXT);
                  if(!awaitingOption) {
                        return;
                  }
                  items.push({
                        id: select.id,
                        awaitingValue: awaitingOption.value,
                        currentText: select.options[select.selectedIndex]?.text.trim() || "",
                        disabled: select.disabled
                  });
            });

            const alreadyAwaiting = items.filter((item) => item.currentText === OrderHome.QUOTE_AWAITING_APPROVAL_TEXT);
            const toChange = items.filter((item) => !item.disabled
                  && item.currentText.startsWith("QUOTE :")
                  && !OrderHome.QUOTE_STATUSES_TO_KEEP.includes(item.currentText));

            return {isEstimate: items.length > 0, alreadyAwaiting, toChange};
      }

      buildQuoteStatusOption() {
            const plan = this.getQuoteStatusPlan();
            if(!plan.isEstimate) {
                  return null;
            }

            const container = document.createElement("div");
            container.style.display = "flex";
            container.style.flexDirection = "column";
            container.style.gap = "6px";
            container.style.borderTop = "1px solid #1f2937";
            container.style.paddingTop = "10px";

            const title = document.createElement("div");
            title.innerText = "Quote Status";
            title.style.fontWeight = "600";
            title.style.fontSize = "14px";

            const row = document.createElement("label");
            row.style.display = "flex";
            row.style.alignItems = "flex-start";
            row.style.gap = "8px";
            row.style.cursor = "pointer";
            row.style.fontSize = "12px";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = plan.toChange.length > 0;
            checkbox.disabled = plan.toChange.length === 0;

            const text = document.createElement("span");
            text.innerText = "After the email is sent, set items to \"Awaiting Customer Approval\" (starts Corebridge follow-up emails)";

            const summary = document.createElement("div");
            summary.style.fontSize = "12px";
            summary.style.color = "#9ca3af";
            const summaryParts = [];
            if(plan.toChange.length > 0) {
                  summaryParts.push(`${plan.toChange.length} item${plan.toChange.length === 1 ? "" : "s"} will change`);
            }
            if(plan.alreadyAwaiting.length > 0) {
                  summaryParts.push(`${plan.alreadyAwaiting.length} already awaiting approval`);
            }
            if(summaryParts.length === 0) {
                  summaryParts.push("No quote items can be changed");
            }
            summary.innerText = summaryParts.join(", ");

            row.appendChild(checkbox);
            row.appendChild(text);
            container.appendChild(title);
            container.appendChild(row);
            container.appendChild(summary);

            this.#markAwaitingApprovalCheckbox = checkbox;
            return container;
      }

      /**
       * Send is never blocked. Clicking it only records that the statuses should change;
       * the change happens in onEmailSent, after Corebridge reports the email sent.
       */
      onSendEmailClickCapture(e) {
            const sendButton = e.target?.closest?.("#btnClientEmailFormOne");
            if(!sendButton || sendButton.disabled) {
                  return;
            }

            this.#quoteStatusPendingSend = Boolean(this.#markAwaitingApprovalCheckbox?.checked)
                  && this.getQuoteStatusPlan().toChange.length > 0;
      }

      /**
       * Wraps Corebridge's send-email success callback (looked up by name when the email is sent),
       * so the quote status only changes once the email has really gone.
       */
      patchSendEmailComplete() {
            const pageWindow = this.getPageWindow();
            const original = pageWindow.OnSendClientEmailFormEmailComplete;
            if(typeof original !== "function" || original.orderHomePatched) {
                  return;
            }

            const orderHome = this;
            const patched = function(result) {
                  const returnValue = original.apply(this, arguments);
                  try {
                        orderHome.onEmailSendComplete(result);
                  } catch(error) {
                        console.error("[OrderHome] send-complete hook error:", error);
                  }
                  return returnValue;
            };
            patched.orderHomePatched = true;
            pageWindow.OnSendClientEmailFormEmailComplete = patched;
      }

      onEmailSendComplete(result) {
            const shouldUpdate = this.#quoteStatusPendingSend;
            this.#quoteStatusPendingSend = false;
            if(!shouldUpdate || !result?.IsSuccess || this.#statusUpdateInProgress) {
                  return;
            }
            this.setQuoteStatusAfterEmailSent();
      }

      async setQuoteStatusAfterEmailSent() {
            this.#statusUpdateInProgress = true;
            const pageWindow = this.getPageWindow();
            const failedItems = [];
            let changedCount = 0;

            try {
                  // Let the email modal close and Corebridge finish its own post-send updates first.
                  await this.waitFor(() => {
                        const requestsInProcess = pageWindow.request_in_process;
                        return !document.getElementById("simplemodal-container")
                              && !(Array.isArray(requestsInProcess) && requestsInProcess.length > 0);
                  }, {initialDelay: 500, timeout: 30000});

                  // Re-read now: Corebridge may have changed statuses itself after sending.
                  const items = this.getQuoteStatusPlan().toChange;
                  for(const item of items) {
                        const succeeded = await this.setProductStatus(item.id, item.awaitingValue);
                        if(succeeded) {
                              changedCount++;
                        } else {
                              failedItems.push(item.id.replace("ddlStatus_", "#"));
                        }
                  }
            } finally {
                  this.#statusUpdateInProgress = false;
            }

            if(changedCount > 0 && typeof pageWindow.jQuery?.jGrowl === "function") {
                  pageWindow.jQuery.jGrowl(`${changedCount} item${changedCount === 1 ? "" : "s"} set to "${OrderHome.QUOTE_AWAITING_APPROVAL_TEXT}".`, {position: "managementBar"});
            }
            if(failedItems.length > 0) {
                  console.warn("[OrderHome] Could not set quote status on products:", failedItems);
                  alert(`The email was sent, but "${OrderHome.QUOTE_AWAITING_APPROVAL_TEXT}" couldn't be set on product ${failedItems.join(", ")}. Please set it manually so the follow-up emails start.`);
            }
      }

      /**
       * Sets one product's status through Corebridge's own dropdown handler
       * (the inline onchange -> UpdateOrderProductStatus), then waits for it to finish.
       */
      async setProductStatus(selectId, value) {
            const select = document.getElementById(selectId);
            if(!select) {
                  return false;
            }
            if(select.value === value) {
                  return true;
            }

            select.value = value;
            select.dispatchEvent(new Event("change", {bubbles: true}));

            const pageWindow = this.getPageWindow();
            return this.waitFor(() => {
                  const requestsInProcess = pageWindow.request_in_process;
                  if(Array.isArray(requestsInProcess) && requestsInProcess.length > 0) {
                        return false;
                  }
                  // Corebridge may re-render the row, so look the dropdown up again.
                  const currentSelect = document.getElementById(selectId);
                  return currentSelect?.options[currentSelect.selectedIndex]?.text.trim() === OrderHome.QUOTE_AWAITING_APPROVAL_TEXT;
            }, {initialDelay: 500, timeout: 30000});
      }

      async waitFor(conditionFn, {interval = 200, initialDelay = 0, timeout = 30000} = {}) {
            const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            if(initialDelay > 0) {
                  await sleepFor(initialDelay);
            }
            const endTime = Date.now() + timeout;
            while(Date.now() < endTime) {
                  try {
                        if(conditionFn()) {
                              return true;
                        }
                  } catch(error) {
                        console.warn("[OrderHome] waitFor condition error:", error);
                  }
                  await sleepFor(interval);
            }
            return false;
      }

      buildTextEffects(contentArea) {
            const effectsContainer = document.createElement("div");
            effectsContainer.style.display = "flex";
            effectsContainer.style.flexDirection = "column";
            effectsContainer.style.gap = "6px";
            effectsContainer.style.borderTop = "1px solid #1f2937";
            effectsContainer.style.paddingTop = "10px";

            const title = document.createElement("div");
            title.innerText = "Text Effects";
            title.style.fontWeight = "600";
            title.style.fontSize = "14px";
            effectsContainer.appendChild(title);

            const textColorRow = this.createEffectRow("Text Colour", (color) => {
                  this.applyStyleToSelection(contentArea, {color});
            });
            const highlightRow = this.createEffectRow("Highlight", (color) => {
                  this.applyStyleToSelection(contentArea, {backgroundColor: color});
            });

            effectsContainer.appendChild(textColorRow);
            effectsContainer.appendChild(highlightRow);

            const importantButton = document.createElement("button");
            importantButton.innerText = "Important";
            importantButton.style.backgroundColor = "#dc2626";
            importantButton.style.color = "#fef2f2";
            importantButton.style.border = "none";
            importantButton.style.padding = "8px";
            importantButton.style.borderRadius = "4px";
            importantButton.style.cursor = "pointer";
            importantButton.style.fontWeight = "700";
            importantButton.addEventListener("click", (e) => {
                  e.preventDefault();
                  this.applyStyleToSelection(contentArea, {color: "#dc2626", fontWeight: "700"});
            });
            effectsContainer.appendChild(importantButton);

            return effectsContainer;
      }

      buildAttachmentSelector() {
            const wrapper = document.createElement("div");
            wrapper.style.display = "flex";
            wrapper.style.flexDirection = "column";
            wrapper.style.gap = "6px";
            wrapper.style.minHeight = "0";

            const header = document.createElement("div");
            header.innerText = "Attachments";
            header.style.fontWeight = "600";
            header.style.fontSize = "16px";

            const helperText = document.createElement("div");
            helperText.innerText = "Tick attachments to include with the email.";
            helperText.style.fontSize = "12px";
            helperText.style.color = "#9ca3af";

            const selectContainer = document.createElement("div");
            selectContainer.style.display = "flex";
            selectContainer.style.flexDirection = "column";
            selectContainer.style.gap = "4px";
            selectContainer.style.overflowY = "auto";
            selectContainer.style.paddingRight = "4px";

            const attachmentFiles = this.getAttachmentDefinitions();
            attachmentFiles.forEach(({name, isDefault}) => {
                  const row = document.createElement("label");
                  row.style.display = "flex";
                  row.style.alignItems = "center";
                  row.style.gap = "8px";
                  row.style.cursor = "pointer";

                  const checkbox = document.createElement("input");
                  checkbox.type = "checkbox";
                  checkbox.checked = isDefault;
                  checkbox.dataset.attachmentName = name;
                  checkbox.addEventListener("change", async (e) => {
                        const shouldInclude = e.target.checked;
                        await this.toggleRemoteAttachment(name, shouldInclude);
                  });

                  const text = document.createElement("span");
                  text.innerText = this.formatAttachmentDisplayName(name);
                  text.style.fontSize = "12px";

                  row.appendChild(checkbox);
                  row.appendChild(text);
                  selectContainer.appendChild(row);
            });

            wrapper.appendChild(header);
            wrapper.appendChild(helperText);
            wrapper.appendChild(selectContainer);
            return wrapper;
      }

      formatAttachmentDisplayName(fileName) {
            return fileName
                  .replace(/^Capabilities One Page /, "")
                  .replace(/ \(E\)\.pdf$/i, "")
                  .replace(/\.jpg$/i, "");
      }

      getAttachmentDefinitions() {
            const attachmentFiles = window.ORDER_HOME_ATTACHMENT_FILES || this.#defaultAttachmentFiles;
            return attachmentFiles.map((attachment) => {
                  if(typeof attachment === "string") {
                        return {name: attachment, isDefault: true};
                  }

                  return {
                        name: attachment.name,
                        isDefault: Boolean(attachment.isDefault)
                  };
            }).filter((attachment) => typeof attachment.name === "string" && attachment.name.length > 0);
      }

      getDefaultAttachmentNames() {
            return this.getAttachmentDefinitions()
                  .filter((attachment) => attachment.isDefault)
                  .map((attachment) => attachment.name);
      }

      buildAttachmentUrl(fileName) {
            const attachmentBaseUrl = window.ORDER_HOME_ATTACHMENT_BASE_URL || this.#defaultAttachmentBaseUrl;
            return `${attachmentBaseUrl}${encodeURIComponent(fileName)}`;
      }

      getSendEmailButton() {
            return document.querySelector("#btnClientEmailFormOne");
      }

      getEmailModalLoaderTarget() {
            const targets = [
                  "#clientEmailFormOneModal",
                  "#order-home-template-panel",
                  "#simplemodal-container",
                  "#btnClientEmailFormOne"
            ];

            for(let i = 0; i < targets.length; i++) {
                  const target = document.querySelector(targets[i]);
                  if(target) {
                        return target;
                  }
            }

            return null;
      }

      updateSendButtonLoadingState() {
            const sendButton = this.getSendEmailButton();
            const loaderTarget = this.getEmailModalLoaderTarget();
            if(!sendButton) {
                  this.removeSendButtonLoader();
                  return;
            }

            if(!sendButton.dataset.orderHomeOriginalHtml) {
                  sendButton.dataset.orderHomeOriginalHtml = sendButton.innerHTML;
            }

            if(this.#pendingAttachmentLoads > 0) {
                  sendButton.disabled = true;
                  sendButton.style.opacity = "0.7";
                  sendButton.style.cursor = "wait";
                  sendButton.style.pointerEvents = "none";
                  this.ensureSendButtonLoader(loaderTarget);
                  return;
            }

            this.removeSendButtonLoader();

            sendButton.disabled = false;
            sendButton.style.opacity = "";
            sendButton.style.cursor = "";
            sendButton.style.pointerEvents = "";
      }

      ensureSendButtonLoader(loaderTarget) {
            if(this.#sendButtonLoader || typeof Loader !== "function" || !loaderTarget) {
                  return;
            }

            this.#sendButtonLoader = new Loader(loaderTarget, "z-index:2050;display:block !important;top:50%;left:50%;");
            this.#sendButtonLoader.setSize(24);
      }

      removeSendButtonLoader() {
            if(this.#sendButtonLoader) {
                  this.#sendButtonLoader.Delete();
                  this.#sendButtonLoader = null;
            }
      }

      beginAttachmentLoad() {
            this.#pendingAttachmentLoads += 1;
            this.updateSendButtonLoadingState();
      }

      endAttachmentLoad() {
            this.#pendingAttachmentLoads = Math.max(0, this.#pendingAttachmentLoads - 1);
            this.updateSendButtonLoadingState();
      }

      createEffectRow(labelText, applyCallback) {
            const row = document.createElement("div");
            row.style.display = "flex";
            row.style.alignItems = "center";
            row.style.justifyContent = "space-between";
            row.style.gap = "8px";

            const label = document.createElement("span");
            label.innerText = labelText;
            label.style.fontSize = "12px";
            label.style.flex = "1";

            const input = document.createElement("input");
            input.type = "color";
            input.value = "#fbbf24";
            input.style.flex = "0 0 40px";
            input.style.border = "1px solid #1f2937";
            input.style.backgroundColor = "#0f172a";

            const applyButton = document.createElement("button");
            applyButton.innerText = "Apply";
            applyButton.style.flex = "0 0 60px";
            applyButton.style.backgroundColor = "#2563eb";
            applyButton.style.color = "#e5e7eb";
            applyButton.style.border = "none";
            applyButton.style.padding = "6px";
            applyButton.style.borderRadius = "4px";
            applyButton.style.cursor = "pointer";
            applyButton.addEventListener("click", (e) => {
                  e.preventDefault();
                  applyCallback(input.value);
            });

            row.appendChild(label);
            row.appendChild(input);
            row.appendChild(applyButton);

            return row;
      }

      applyStyleToSelection(contentArea, styleOptions = {}) {
            const selection = window.getSelection();
            if(!selection || selection.rangeCount === 0 || selection.isCollapsed) {
                  return;
            }

            const range = selection.getRangeAt(0);
            if(!contentArea.contains(range.commonAncestorContainer)) {
                  return;
            }

            const span = document.createElement("span");
            Object.assign(span.style, styleOptions);

            const contents = range.extractContents();
            span.appendChild(contents);
            range.insertNode(span);
            selection.removeAllRanges();
            selection.selectAllChildren(span);
      }

      buildSignature(fullName, phone, email) {
            const lines = [];
            if(fullName) lines.push(fullName);
            if(phone) lines.push(`Mobile: ${phone}`);
            if(email) lines.push(`Email: ${email}`);
            return lines.join("\n");
      }

      parseCurrencyValue(raw) {
            if(raw === null || raw === undefined) {
                  return null;
            }

            const numeric = parseFloat(String(raw).replace(/[^0-9.-]+/g, ""));
            return Number.isFinite(numeric) ? Math.round(numeric * 100) / 100 : null;
      }

      getCurrencyFromSelector(selector) {
            const node = document.querySelector(selector);
            if(!node) {
                  return null;
            }

            const rawValue = (node.value ?? node.textContent ?? node.innerText ?? "").trim();
            return this.parseCurrencyValue(rawValue);
      }

      formatCurrency(amount) {
            if(typeof amount !== "number" || Number.isNaN(amount)) {
                  return "";
            }

            return new Intl.NumberFormat("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2}).format(amount);
      }

      getAmountFromSelectors(selectors, {allowZero = false} = {}) {
            for(const selector of selectors) {
                  const amount = this.getCurrencyFromSelector(selector);
                  if(amount === null) {
                        continue;
                  }

                  if(amount > 0 || (allowZero && amount === 0)) {
                        return amount;
                  }
            }

            return null;
      }

      calculateAmountDue() {
            const preferredSelectors = ["#lblAmountDue"];
            const preferredAmount = this.getAmountFromSelectors(preferredSelectors);
            if(preferredAmount !== null) {
                  return preferredAmount;
            }

            const totalPaidSelectors = ["#TotalPayedLabel", "#lblTotalPaid", "#hfTotalPaid", "#lblTotalPayments", "#lblTotalPaymentsAmount", "#lblTotalPaidAmount", "#lblTotalPaidValue", "#lblPaymentsToDate", "#tbTotalPaid", "#hfTotalPaidAmount"];
            const totalPaid = this.getAmountFromSelectors(totalPaidSelectors, {allowZero: true});

            const orderTotalSelectors = ["#lblTotalAmount", "#lblTotal", "#lblOrderTotal", "#lblTotalWithTax", "#lblEstimateTotal", "#lblGrandTotal", "#hfOrderTotal", "#hfOrderAmount"];
            const orderTotal = this.getAmountFromSelectors(orderTotalSelectors);

            if(orderTotal !== null) {
                  if(orderTotal < 600) {
                        return orderTotal;
                  }

                  if(totalPaid === 0 || totalPaid === null) {
                        const downPayment = this.getAmountFromSelectors(["#DownpaymentDueValue"]);
                        return downPayment !== null ? downPayment : orderTotal * 0.5;
                  }

                  const paidAmount = totalPaid ?? 0;
                  return Math.max(orderTotal - paidAmount, 0);
            }

            const downPaymentFallback = this.getAmountFromSelectors(["#DownpaymentDueValue", "#tbPaymentAmount", "#txtTotalPaymentAmount"]);
            if(downPaymentFallback !== null) {
                  return downPaymentFallback;
            }

            return null;
      }

      buildPaymentReference(quoteNumber) {
            if(!quoteNumber) {
                  return "";
            }

            const trimmed = quoteNumber.trim();
            return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
      }

      personalizeTemplate(templateContent, customerFirstName, quoteNumber) {
            let content = this.applyTemplateTokens(templateContent, customerFirstName, quoteNumber);

            const safeQuoteNumber = quoteNumber || "";
            const paymentReference = this.buildPaymentReference(safeQuoteNumber);
            const userName = `${this.#userInfo?.firstName || ""} ${this.#userInfo?.lastName || ""}`.trim();
            const userPhone = this.#userInfo?.phone || "";
            const userEmail = this.#userInfo?.email || "";

            // Allow swapping by tag ids in the template HTML
            const container = document.createElement("div");
            container.innerHTML = content;

            const replacements = [
                  {selector: "#quote-number", value: paymentReference || safeQuoteNumber},
                  {selector: "#customer-name", value: customerFirstName},
                  {selector: "#salesperson-name", value: userName},
                  {selector: "#salesperson-phone", value: "M: " + userPhone},
                  {selector: "#salesperson-email", value: "E: " + userEmail}
            ];

            replacements.forEach(({selector, value}) => {
                  container.querySelectorAll(selector).forEach((node) => {
                        node.textContent = value;
                  });
            });

            container.querySelectorAll("a[href]").forEach((anchor) => {
                  const href = anchor.getAttribute("href");
                  anchor.setAttribute("href", this.normalizeMailtoHref(href));
            });

            return container.innerHTML;
      }

      decodeUriComponentSafely(value) {
            if(value === null || value === undefined) {
                  return "";
            }

            try {
                  return decodeURIComponent(value);
            } catch {
                  return value;
            }
      }

      normalizeMailtoHref(href) {
            if(!href || !href.toLowerCase().startsWith("mailto:") || !href.includes("?")) {
                  return href;
            }

            const splitHref = href.split("?");
            const emailPart = splitHref.shift();
            const rawQuery = splitHref.join("?");
            const normalizedParams = rawQuery
                  .split("&")
                  .filter((pair) => pair.length > 0)
                  .map((pair) => {
                        const splitPair = pair.split("=");
                        const rawKey = splitPair.shift() || "";
                        const rawValue = splitPair.join("=");
                        const decodedKey = this.decodeUriComponentSafely(rawKey.replaceAll("+", "%20"));
                        const decodedValue = this.decodeUriComponentSafely(rawValue.replaceAll("+", "%20"));

                        return `${encodeURIComponent(decodedKey)}=${encodeURIComponent(decodedValue)}`;
                  })
                  .join("&");

            return normalizedParams.length > 0 ? `${emailPart}?${normalizedParams}` : emailPart;
      }

      applyTemplateTokens(content, customerFirstName, quoteNumber) {
            const userName = `${this.#userInfo?.firstName || ""} ${this.#userInfo?.lastName || ""}`.trim();
            const userPhone = this.#userInfo?.phone || "";
            const userEmail = this.#userInfo?.email || "";

            const safeQuoteNumber = quoteNumber || "";
            const paymentReference = this.buildPaymentReference(safeQuoteNumber);
            const amountDue = this.calculateAmountDue();
            const staticPaymentDetails = {
                  accountName: "The Trustee for Cargill Investment Trust",
                  bsb: "014-218",
                  accountNumber: "3064-70312",
                  cardSurcharge: "2.5"
            };

            let transformedContent = (content || "").replaceAll("{%CustomerName%}", customerFirstName);
            transformedContent = transformedContent.replaceAll("{%QuoteNumber%}", safeQuoteNumber);
            transformedContent = transformedContent.replaceAll("{%SalesPersonName%}", userName);
            transformedContent = transformedContent.replaceAll("{%SalesPersonPhone%}", userPhone);
            transformedContent = transformedContent.replaceAll("{%SalesPersonEmail%}", userEmail);
            transformedContent = transformedContent.replaceAll("{%InvoiceOrQuoteNumber%}", paymentReference || safeQuoteNumber);
            transformedContent = transformedContent.replaceAll("{%AmountDue%}", this.formatCurrency(amountDue));
            transformedContent = transformedContent.replaceAll("{%AccountName%}", staticPaymentDetails.accountName);
            transformedContent = transformedContent.replaceAll("{%BSB%}", staticPaymentDetails.bsb);
            transformedContent = transformedContent.replaceAll("{%AccountNumber%}", staticPaymentDetails.accountNumber);
            transformedContent = transformedContent.replaceAll("{%Reference%}", paymentReference);
            transformedContent = transformedContent.replaceAll("{%CardSurcharge%}", staticPaymentDetails.cardSurcharge);

            return transformedContent;
      }

      applyTemplateEmailSubject(template, customerFirstName, quoteNumber) {
            const subjectInput = document.querySelector("#txtClientEmailFormOneSubject");
            if(!subjectInput || template?.emailSubject === null || template?.emailSubject === undefined) {
                  return;
            }

            const personalizedSubject = this.applyTemplateTokens(template.emailSubject, customerFirstName, quoteNumber);
            if(!personalizedSubject || personalizedSubject.trim().length === 0) {
                  return;
            }

            subjectInput.value = personalizedSubject;
      }

      initPaymentModal() {
            const lastFourInput = document.querySelector("#txtOfflineCcLast4Digits");
            if(lastFourInput) {
                  lastFourInput.value = "0000";
            }
      }

      async ensureDefaultAttachments() {
            if(typeof cbEmailAttachment === "undefined") {
                  return;
            }

            this.patchAttachmentHandling();
            this.updateSendButtonLoadingState();

            const attachmentFiles = this.getDefaultAttachmentNames();
            const existingRemote = Array.isArray(cbEmailAttachment.remoteAttachments) ? cbEmailAttachment.remoteAttachments : [];
            const missingFiles = attachmentFiles.filter((fileName) => !existingRemote.some((item) => item.name === fileName));

            if(missingFiles.length > 0) {
                  await Promise.all(missingFiles.map(async (fileName, index) => {
                        this.beginAttachmentLoad();
                        try {
                              const response = await fetch(this.buildAttachmentUrl(fileName));
                              if(!response.ok) {
                                    throw new Error(`Failed to load attachment ${fileName}`);
                              }
                              const blob = await response.blob();
                              this.#attachmentCache.set(fileName, {blob, size: blob.size});
                              this.addRemoteAttachment(fileName, blob);
                        } catch(error) {
                              console.error("OrderHome attachment load error:", error);
                        } finally {
                              this.endAttachmentLoad();
                        }
                  }));
            }

            this.renderRemoteAttachments();
      }

      patchAttachmentHandling() {
            if(typeof cbEmailAttachment !== "object" || typeof cbEmailAttachment.GetAttachments !== "function") {
                  return;
            }

            const attachmentManager = cbEmailAttachment;
            if(!Array.isArray(attachmentManager.remoteAttachments)) {
                  attachmentManager.remoteAttachments = [];
            }

            if(attachmentManager._remotePatched) {
                  return;
            }

            attachmentManager._remotePatched = true;
            attachmentManager._originalGetAttachments = attachmentManager.GetAttachments.bind(attachmentManager);

            attachmentManager.GetAttachments = function() {
                  try {
                        const existing = attachmentManager._originalGetAttachments();
                        const formData = existing || new FormData();

                        attachmentManager.remoteAttachments.forEach((attachment, idx) => {
                              if(attachment?.blob && attachment?.name) {
                                    formData.append(`remote_file_${idx}`, attachment.blob, attachment.name);
                              }
                        });

                        if(existing === null && attachmentManager.remoteAttachments.length === 0) {
                              return null;
                        }

                        return formData;
                  } catch(error) {
                        console.error("OrderHome attachment pipeline error:", error);
                        return null;
                  }
            };
      }

      addRemoteAttachment(name, blob, index) {
            if(!cbEmailAttachment.remoteAttachments) {
                  cbEmailAttachment.remoteAttachments = [];
            }

            const size = blob?.size || 0;
            const existing = cbEmailAttachment.remoteAttachments.find((item) => item.name === name);
            if(!existing) {
                  cbEmailAttachment.remoteAttachments.push({name, blob, size});
                  cbEmailAttachment.attachmentSize = (cbEmailAttachment.attachmentSize || 0) + size;
            }

            this.renderRemoteAttachments();
      }

      async toggleRemoteAttachment(name, shouldInclude) {
            if(shouldInclude) {
                  const cached = this.#attachmentCache.get(name);
                  if(cached?.blob) {
                        this.addRemoteAttachment(name, cached.blob);
                        return;
                  }

                  const existing = cbEmailAttachment.remoteAttachments?.find((item) => item.name === name && item.blob);
                  if(existing?.blob) {
                        this.addRemoteAttachment(name, existing.blob);
                        return;
                  }

                  this.beginAttachmentLoad();
                  try {
                        const response = await fetch(this.buildAttachmentUrl(name));
                        if(!response.ok) {
                              throw new Error(`Failed to load attachment ${name}`);
                        }
                        const fetchedBlob = await response.blob();
                        this.#attachmentCache.set(name, {blob: fetchedBlob, size: fetchedBlob.size});
                        this.addRemoteAttachment(name, fetchedBlob);
                  } catch(error) {
                        console.error("OrderHome attachment toggle error:", error);
                  } finally {
                        this.endAttachmentLoad();
                  }
            } else {
                  this.removeRemoteAttachment(name);
            }

            this.renderRemoteAttachments();
      }

      removeRemoteAttachment(name) {
            if(!Array.isArray(cbEmailAttachment.remoteAttachments)) {
                  return;
            }

            const target = cbEmailAttachment.remoteAttachments.find((item) => item.name === name);
            if(target) {
                  cbEmailAttachment.remoteAttachments = cbEmailAttachment.remoteAttachments.filter((item) => item.name !== name);
                  cbEmailAttachment.attachmentSize = Math.max(0, (cbEmailAttachment.attachmentSize || 0) - (target.size || 0));
            }

            const attachmentsContainer = document.getElementById("divClientEmailAttachments");
            const chip = attachmentsContainer?.querySelector(`.attachName[data-remote-name=\"${name}\"]`)?.parentElement;
            if(chip) {
                  chip.remove();
            }
      }

      renderRemoteAttachments() {
            const attachmentsContainer = document.getElementById("divClientEmailAttachments");
            if(!attachmentsContainer || !Array.isArray(cbEmailAttachment.remoteAttachments)) {
                  return;
            }

            const remoteNames = cbEmailAttachment.remoteAttachments.map((a) => a.name);
            attachmentsContainer.querySelectorAll(".attachName[data-remote-name]").forEach((node) => {
                  if(!remoteNames.includes(node.dataset.remoteName)) {
                        node.parentElement?.remove();
                  }
            });

            cbEmailAttachment.remoteAttachments.forEach((attachment, idx) => {
                  const alreadyRendered = attachmentsContainer.querySelector(`.attachName[data-remote-name=\"${attachment.name}\"]`);
                  if(alreadyRendered) {
                        return;
                  }

                  const wrapper = document.createElement("div");
                  wrapper.className = "eItem";
                  wrapper.id = `docsObjId_remote_${idx}`;

                  const nameSpan = document.createElement("span");
                  nameSpan.className = "attachName";
                  nameSpan.dataset.remoteName = attachment.name;
                  nameSpan.innerText = attachment.name;

                  const removeSpan = document.createElement("span");
                  removeSpan.className = "eClose";
                  removeSpan.title = "Remove";
                  removeSpan.innerHTML = "&times;";
                  removeSpan.addEventListener("click", () => {
                        cbEmailAttachment.remoteAttachments = cbEmailAttachment.remoteAttachments.filter((item) => item.name !== attachment.name);
                        cbEmailAttachment.attachmentSize = Math.max(0, (cbEmailAttachment.attachmentSize || 0) - (attachment.size || 0));
                        wrapper.remove();
                  });

                  wrapper.appendChild(nameSpan);
                  wrapper.appendChild(removeSpan);
                  attachmentsContainer.appendChild(wrapper);
            });
      }

      tickPdfFooter() {
            if(!this.#pdfFooter) {
                  this.createPdfFooter();
            }
      }

      createPdfFooter() {
            const footer = document.createElement("div");
            footer.id = "order-home-pdf-footer";
            footer.style = ["position:fixed", "left:50%", "bottom:14px", "transform:translateX(-50%)", "display:flex", "gap:8px", "padding:8px 10px", "background:#111827", "border:1px solid #374151", "border-radius:10px", "box-shadow:0 8px 24px rgba(0,0,0,0.25)", "z-index:999999"].join(";");
            const createCoverSheetButton = document.createElement("button");
            createCoverSheetButton.textContent = "Create Cover Sheet";
            createCoverSheetButton.style = "background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 12px;cursor:pointer;font-weight:600;";
            createCoverSheetButton.addEventListener("click", () => this.createProductionCoverSheetPdf());
            footer.appendChild(createCoverSheetButton);
            document.body.appendChild(footer);
            this.#pdfFooter = footer;
      }

      async ensurePdfLibrary() {
            const existingJsPdf = this.getJsPdfConstructor();
            if(existingJsPdf) {
                  return existingJsPdf;
            }
            if(this.#pdfLibraryLoading) {
                  return this.#pdfLibraryLoading;
            }
            this.#pdfLibraryLoading = new Promise((resolve, reject) => {
                  const script = document.createElement("script");
                  script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
                  script.onload = () => {
                        const loadedJsPdf = this.getJsPdfConstructor();
                        if(loadedJsPdf) {
                              resolve(loadedJsPdf);
                              return;
                        }
                        reject(new Error("jsPDF loaded but constructor not found"));
                  };
                  script.onerror = () => reject(new Error("Failed to load jsPDF"));
                  document.head.appendChild(script);
            });
            return this.#pdfLibraryLoading;
      }

      getJsPdfConstructor() {
            const sources = [
                  window,
                  typeof unsafeWindow !== "undefined" ? unsafeWindow : null,
                  globalThis
            ].filter(Boolean);
            for(const source of sources) {
                  if(source.jspdf?.jsPDF) {
                        return source.jspdf.jsPDF;
                  }
                  if(source.jsPDF) {
                        return source.jsPDF;
                  }
            }
            return null;
      }

      getCoverSheetData() {
            const order = window.orderObj || window.InitOrdersV2Data?.OrderObj || {};
            const orderNumber = order?.InvoiceNumber || order?.EstimateNumber || document.querySelector("#lblOrderNumber")?.textContent?.trim() || "";
            const customerName = order?.CompanyName || document.querySelector("#hlCompany")?.textContent?.trim() || "";
            const orderDescription = order?.Description || document.querySelector("#lblOrderDescription")?.textContent?.trim() || "";
            const salesperson = order?.PrimarySalesPersonName || order?.SalespersonFullName || document.querySelector("#lblSalesperson1")?.textContent?.trim() || "";
            const lineItems = this.getCoverSheetLineItems({order});
            return {customerName, orderNumber, orderDescription, salesperson, lineItems};
      }

      getCoverSheetLineItems({order}) {
            if(Array.isArray(order?.OrderProducts) && order.OrderProducts.length > 0) {
                  return order.OrderProducts.map((item, index) => ({
                        lineNumber: item?.LineItemOrder ?? index + 1,
                        qty: item?.Qty ?? item?.Quantity ?? 0,
                        productName: item?.Description || item?.ProductName || item?.Name || ""
                  }));
            }

            const rows = Array.from(document.querySelectorAll("#divProductsGroup .POItem"));
            return rows.map((row, index) => {
                  const lineNumberText = row.querySelector(".poNumber")?.textContent?.trim() || String(index + 1);
                  const qtyText = row.querySelector(".QtyCell [data-bind*='Qty'], .QtyCell div")?.textContent?.trim() || "0";
                  const productName = row.querySelector(".description-ellipsis")?.textContent?.trim() || "";
                  return {
                        lineNumber: Number.parseInt(lineNumberText, 10) || index + 1,
                        qty: Number.parseFloat(qtyText) || 0,
                        productName
                  };
            }).filter((item) => item.productName);
      }

      async createProductionCoverSheetPdf() {
            try {
                  const jsPdfConstructor = await this.ensurePdfLibrary();
                  if(!jsPdfConstructor) {
                        throw new Error("jsPDF not available");
                  }
                  const data = this.getCoverSheetData();
                  const pdf = new jsPdfConstructor({unit: "pt", format: "a4", orientation: this.#coverSheetOrientation});
                  const startX = 40;
                  const pageWidth = pdf.internal.pageSize.getWidth();
                  const pageHeight = pdf.internal.pageSize.getHeight();
                  const maxTableWidth = pageWidth - (startX * 2);
                  let y = 42;
                  pdf.setFont(undefined, "bold");
                  pdf.setFontSize(32);
                  pdf.setTextColor(190, 0, 0);
                  pdf.text(data.customerName || "Customer", pageWidth / 2, y, {align: "center"});
                  pdf.setTextColor(0, 0, 0);
                  y += 42;
                  pdf.setFont(undefined, "normal");
                  pdf.setFontSize(11);
                  [["Job Number", data.orderNumber], ["Order Description", data.orderDescription], ["Salesperson", data.salesperson]].forEach((row) => {
                        pdf.text(`${row[0]}: ${row[1] || ""}`, startX, y);
                        y += 18;
                  });
                  pdf.text("Address:", startX, y);
                  const addressLineStartX = startX + 50;
                  pdf.line(addressLineStartX, y + 2, pageWidth - startX, y + 2);
                  y += 28;
                  pdf.setFontSize(12);
                  pdf.setFont(undefined, "bold");
                  pdf.text("Job Items", startX, y);
                  y += 14;
                  const productNameWidth = maxTableWidth * 0.5;
                  const widths = this.#coverSheetOrientation === "landscape"
                        ? [50, 45, 105, productNameWidth, 65, 62.85, maxTableWidth - 50 - 45 - 105 - productNameWidth - 65 - 62.85]
                        : [35, 35, 82.5, productNameWidth, 42.5, 35, maxTableWidth - 35 - 35 - 82.5 - productNameWidth - 42.5 - 35];
                  const headerHeight = 36;
                  const rowTextLineHeight = 12;
                  const drawCell = ({text, x, topY, width, height, isHeader = false, fillColor = null, align = "left"}) => {
                        if(fillColor) {
                              pdf.setFillColor(fillColor.r, fillColor.g, fillColor.b);
                              pdf.rect(x, topY, width, height, "F");
                        }
                        pdf.rect(x, topY, width, height);
                        pdf.setFont(undefined, isHeader ? "bold" : "normal");
                        const cellText = Array.isArray(text) ? text : pdf.splitTextToSize(String(text ?? ""), Math.max(1, width - 8));
                        if(align === "center") {
                              const textTop = topY + (height / 2) - ((cellText.length - 1) * rowTextLineHeight / 2) + 4;
                              pdf.text(cellText, x + (width / 2), textTop, {align: "center"});
                              return;
                        }
                        pdf.text(cellText, x + 4, topY + 14);
                  };
                  const drawHeader = (topY) => {
                        let x = startX;
                        ["Line", "Qty", "Size", "Product Name", "Time Allowance", "Actual Time", "Ready"].forEach((heading, index) => {
                              drawCell({text: heading, x, topY, width: widths[index], height: headerHeight, isHeader: true, fillColor: {r: 230, g: 230, b: 230}, align: "center"});
                              x += widths[index];
                        });
                  };
                  let tableY = y;
                  drawHeader(tableY);
                  tableY += headerHeight;
                  for(let index = 0; index < data.lineItems.length; index += 1) {
                        const item = data.lineItems[index];
                        const wrappedName = pdf.splitTextToSize(String(item.productName || ""), widths[3] - 8);
                        const textHeight = Math.max(18, wrappedName.length * rowTextLineHeight);
                        const rowHeight = Math.max(26, textHeight + 10);
                        if(tableY + rowHeight > pageHeight - 30) {
                              pdf.addPage();
                              tableY = 50;
                              drawHeader(tableY);
                              tableY += headerHeight;
                        }
                        const fillColor = index % 2 === 0 ? {r: 250, g: 250, b: 250} : {r: 240, g: 245, b: 250};
                        let x = startX;
                        drawCell({text: item.lineNumber, x, topY: tableY, width: widths[0], height: rowHeight, fillColor, align: "center"});
                        x += widths[0];
                        drawCell({text: `x${item.qty}`, x, topY: tableY, width: widths[1], height: rowHeight, fillColor, align: "center"});
                        x += widths[1];
                        drawCell({text: "", x, topY: tableY, width: widths[2], height: rowHeight, fillColor});
                        x += widths[2];
                        drawCell({text: wrappedName, x, topY: tableY, width: widths[3], height: rowHeight, fillColor});
                        x += widths[3];
                        drawCell({text: "", x, topY: tableY, width: widths[4], height: rowHeight, fillColor});
                        x += widths[4];
                        drawCell({text: "", x, topY: tableY, width: widths[5], height: rowHeight, fillColor});
                        x += widths[5];
                        drawCell({text: "", x, topY: tableY, width: widths[6], height: rowHeight, fillColor});
                        tableY += rowHeight;
                  }
                  const safeOrderNumber = (data.orderNumber || "cover-sheet").replace(/[^a-z0-9_-]+/gi, "-");
                  pdf.save(`production-cover-sheet-${safeOrderNumber}.pdf`);
            } catch(error) {
                  console.error("Failed to create production cover sheet:", error);
                  alert("Unable to create the production cover sheet PDF. Please try again.");
            }
      }

}
