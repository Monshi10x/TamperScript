// ==UserScript==
// @name         Design Board v2
// @namespace    http://tampermonkey.net/
// @version      2.7021
// @description  try to take over the world!
// @author       You
// @match        https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx
// @icon         https://www.google.com/s2/favicons?sz=64&domain=corebridge.net
// @grant        unsafeWindow
// @grant        GM_download
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_setClipboard
// @grant        GM_info
// @grant        GM_xmlhttpRequest
// @grant        GM_getResourceText
// @grant        GM_getResourceURL
// @grant        GM_addElement
// @grant        unsafeWindow
// @grant        window.close
// @grant        window.focus
// @grant        window.onurlchange
// Feature-branch launcher: restore production URLs to raw/main when promoting to main.
// @updateURL    https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/TamperStartDesign.js
// @downloadURL  https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/TamperStartDesign.js
// @resource     BoardPoppins400 https://fonts.gstatic.com/s/poppins/v24/pxiEyp8kv8JHgFVrJJfecg.woff2
// @resource     BoardPoppins500 https://fonts.gstatic.com/s/poppins/v24/pxiByp8kv8JHgFVrLGT9Z1xlFQ.woff2
// @resource     BoardPoppins600 https://fonts.gstatic.com/s/poppins/v24/pxiByp8kv8JHgFVrLEj6Z1xlFQ.woff2
// @resource     BoardPoppins700 https://fonts.gstatic.com/s/poppins/v24/pxiByp8kv8JHgFVrLCz7Z1xlFQ.woff2
// @resource     IMPORTED_CSS https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Styles/Styles_DesignBoard.css
// @resource     GoogleScript https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/GoogleMap/GoogleMap.js
// @resource     Icon_AdobeIllustrator https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Images/IllustratorIcon.png
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Vendor/BoardPdf/pdf-worker.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Vendor/BoardPdf/pdf.js
// @require      https://cdn.plot.ly/plotly-latest.min.js
// @require      http://code.jquery.com/jquery-3.4.1.min.js
// @require      https://code.createjs.com/1.0.0/createjs.min.js
// @require      https://raw.githack.com/SortableJS/Sortable/master/Sortable.js
// @require      https://cdn.jsdelivr.net/gh/davidshimjs/qrcodejs/qrcode.min.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Charts/Chart.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Async_Functions/Async_Functions_Design.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Async_Functions/WebWorker_load.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/UI/UI.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/UI/UIContainerType3.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/UI/UIContainer_Design.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/UI/UIContainer_Design2.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Loaders/Loader.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Common/Common.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Common/ObjectArray.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Console/Console.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/FileIO/FileIO.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Tables/Table.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Styles/Styles.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Styles/Images.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Styles/Colour.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/UI/Toast.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/DragAndDrop/DragAndDrop.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Mouse/ContextMenu.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/Modal.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalSingleInput.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalProductPopOut.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalSetOrder.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalSingleInputText.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalSingleInputCheckbox.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalSingleInputWithCalcResult.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalWidthHeightWithCalcResult.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalToggleTokens.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/Modal/ModalWidthHeight.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/SVG_Common/SVG_Common.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/SVG_Common/DragZoomCanvas.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/DesignBoard/JobBoard.js
// @require      https://github.com/Monshi10x/TamperScript/raw/refs/heads/features-21/12/26/DesignBoard/DesignBoard2.js
// ==/UserScript==
