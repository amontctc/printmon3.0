/** ==========================================================================
   🏛️ THE APEX LOGISTICS MOTOR INTERFACE SPECIFICATION
   ==========================================================================
   Project:     PrintMon 2 (Enterprise Label Engine)
   Release:     2026.1.4 (Local Standalone Standard - 8-Digit Auth Standard)
   Engineering: Modernized Async Pipeline / Localized Auth Guard Vector
   ========================================================================== */

(() => {
	"use strict";

	// --- Core Engine Configuration State ---
	const CONFIG = {
		PORT: 5965,
		BASE_URL: "http://localhost",
		FCLM_LOOKUP_URL: "https://fclm-portal.amazon.com/ajax/partialEmployeeSearch?term="
	};

	let runtimeState = {
		// Recover ID locally from session storage if page was refreshed
		employeeId: sessionStorage.getItem("printmon_employee_id") || "",
		firstRun: true
	};

	// --- Atomic Core Utilities ---
	const genSequenceId = () => Array.from({ length: 10 }, () => Math.floor(Math.random() * 9)).join("");
	
	const convertToAsciiHex = (str) => 
		Array.from(str).map(char => char.charCodeAt(0).toString(16)).join("");

	const getSafeElementValue = (id, fallback = "") => {
		const el = document.getElementById(id);
		return el ? el.value : fallback;
	};

	const setPreviewHTML = (id, htmlContent) => {
		const el = document.getElementById(id);
		if (el) el.innerHTML = htmlContent;
	};

	// --- Modern Network Transport Isolation Layers ---
	const fetchPrinterStatus = async (url) => {
		try {
			const controller = new AbortController();
			const timeoutId = setTimeout(() => controller.abort(), 2500); // 2.5s Edge Failover

			const response = await fetch(url, { signal: controller.signal });
			clearTimeout(timeoutId);

			if (!response.ok) return false;
			const text = await response.text();
			return text.trim() === "valid";
		} catch (error) {
			console.error("Hardware Print Diagnostics Exception:", error);
			return false;
		}
	};

	// --- Enforced Auth Guard & Label Append Logic ---
	const dispatchPrintPayload = async (printString, customText = null) => {
		// Enforce Strict Identity Lock Rule
		if (!runtimeState.employeeId) {
			alert("CRITICAL ERROR: Authorization Required!\nYou must scan your badge before processing fulfillment print runs.");
			window.updateAlert();
			return;
		}

		let barcode = printString;
		let displayLabel = customText !== null ? customText : printString;

		// White-space elimination toggle check
		const clearSpaceEl = document.getElementById("nowhitespace");
		if (clearSpaceEl && clearSpaceEl.checked) {
			barcode = barcode.trim();
			displayLabel = displayLabel.trim();
		}

		const quantity = getSafeElementValue("quantity", "1");
		
		// Setup printing params; &badgeid sends user string straight to Zebra hardware template processing arrays
		const queryParams = new URLSearchParams({
			action: "print",
			type: "barcode",
			data: convertToAsciiHex(barcode),
			text: convertToAsciiHex(displayLabel),
			quantity: quantity,
			badgeid: runtimeState.employeeId, 
			seq: genSequenceId()
		});

		const printTargetUrl = `${CONFIG.BASE_URL}:${CONFIG.PORT}/printer?${queryParams.toString()}`;
		const isSuccess = await fetchPrinterStatus(printTargetUrl);

		if (!isSuccess) {
			console.warn(`Hardware Print Dispatched Failure State: [String: ${printString}]`);
			alert("Failed to print the barcode!\nPlease check to see if your printer is plugged in and turned on.");
		}
	};

	// --- Interactive Workspace Controllers ---
	window.printlabel = () => {
		const barcodeData = getSafeElementValue("barcodedata");
		const displayText = getSafeElementValue("displaytext");
		
		dispatchPrintPayload(barcodeData, displayText);

		const barcodeInput = document.getElementById("barcodedata");
		if (barcodeInput) barcodeInput.select();
	};

	window.printSticker = (printString) => {
		dispatchPrintPayload(printString);
	};

	const focusAndClearElement = (id) => {
		const el = document.getElementById(id);
		if (el) {
			el.value = "";
			el.focus();
		}
	};

	window.KeyCheck = (e) => {
		if (e.key !== "Enter" && e.keyCode !== 13) return;

		const activeElement = document.activeElement;
		const barcodeInput = document.getElementById("barcodedata");
		const quantityInput = document.getElementById("quantity");
		const isJumpToQChecked = document.getElementById("jumptoq")?.checked;
		const isPrintAfterChecked = document.getElementById("printafter")?.checked;

		if (activeElement === barcodeInput) {
			if (isJumpToQChecked) {
				setTimeout(() => focusAndClearElement("quantity"), 10);
			} else if (isPrintAfterChecked) {
				window.printlabel();
			} else {
				barcodeInput.select();
			}
		} else if (activeElement === quantityInput && isJumpToQChecked && isPrintAfterChecked) {
			window.printlabel();
			setTimeout(() => focusAndClearElement("barcodedata"), 10);
		}
	};

	window.printQuantitySticker = () => {
		const val = getSafeElementValue("quantitySticker");
		if (!val || isNaN(val)) {
			alert("Please choose a valid number.");
			return;
		}
		window.printSticker(`Quantity ${val}`);
	};

	// --- Real-time Rendering Logic (ID STAMP STRIPPED OUT COMPLETELY) ---
	window.dropzonePreview = () => {
		const day = getSafeElementValue("dropzoneDay");
		const shift = getSafeElementValue("dropzoneShift");

		if (day === "default" || shift === "default") {
			setPreviewHTML("dropzonePreview", `<span class="warning">Please choose both a Day and Pallet Number.</span>`);
		} else {
			setPreviewHTML("dropzonePreview", `dz-S-T-ProbRec${day}${shift}`);
		}
	};

	window.issShelfPreview = () => {
		const shelfLetter = document.getElementById("issShelfLetter");
		const shelfNumber = document.getElementById("issShelfNumber");
		if (!shelfLetter || !shelfNumber) return;

		let optionLen = shelfNumber.options.length;

		if (shelfLetter.value === "default") {
			setPreviewHTML("issShelfPreview", `<span class="warning">Please choose both a Shelf and Number.</span>`);
		} else if (shelfLetter.value === "Y" || shelfLetter.value === "Z") {
			setPreviewHTML("issShelfPreview", `<span class="danger-badge">**HAZMAT**</span> ISS-${shelfLetter.value}-${shelfNumber.value} <span class="danger-badge">**HAZMAT**</span>`);
			
			if (optionLen > 13) {
				while (shelfNumber.options.length > 13) {
					shelfNumber.options.remove(shelfNumber.options.length - 1);
				}
			}
		} else {
			setPreviewHTML("issShelfPreview", `ISS-${shelfLetter.value}-${shelfNumber.value}`);
			if (optionLen <= 13) {
				for (let i = 0; i < 3; i++) {
					const opt = document.createElement("option");
					const nextVal = (13 + i).toString();
					opt.appendChild(document.createTextNode(nextVal));
					opt.value = nextVal;
					shelfNumber.appendChild(opt);
				}
			}
		}
	};

	window.printDropzoneSticker = () => {
		const day = getSafeElementValue("dropzoneDay");
		const shift = getSafeElementValue("dropzoneShift");

		if (day === "default" || shift === "default") {
			alert("Please choose both a Day and Pallet Number.");
			return;
		}
		window.printSticker(`dz-S-T-ProbRec${day}${shift}`);
	};

	window.printissShelfSticker = () => {
		const letter = getSafeElementValue("issShelfLetter");
		const number = getSafeElementValue("issShelfNumber");

		if (letter === "default" || number === "default") {
			alert("Please choose both a Shelf and Number.");
			return;
		}
		window.printSticker(`ISS-${letter}-${number}`);
	};

	window.printTicketPalletSticker = () => {
		const val = parseInt(getSafeElementValue("issPallet"), 10);
		if (isNaN(val)) {
			alert("Please choose a number.");
		} else if (val <= 0 || val > 12) {
			alert("Please choose a pallet between 1 and 12.");
		} else {
			window.printSticker(`ISS-Pallet-${val}`);
		}
	};

	window.printHazmatPalletSticker = () => {
		const val = parseInt(getSafeElementValue("hazmatPallet"), 10);
		if (isNaN(val)) {
			alert("Please choose a number.");
			return;
		}

		if ((val >= 1 && val <= 5) || (val >= 7 && val <= 10)) {
			window.printSticker(`ISS-HazmatPallet-${val}`);
		} else {
			alert("Please choose a pallet between 1 and 10.\nPallet 10 is for Totes only.\nPallet 6 has been removed.");
		}
	};

	window.printBulk = () => {
		const textArea = document.getElementById("textAreaID");
		if (!textArea) return;

		const asins = textArea.value.split("\n").map(asin => asin.trim()).filter(Boolean);
		// Clean bulk loops without generating tracking text artifacts on label media
		asins.forEach(asin => window.printSticker(`${asin}`));
		textArea.value = "";
	};

	// --- FCLM Management Bridge Vector ---
	window.openInFCLM = () => {
		if (!runtimeState.employeeId) {
			alert("No active operator token found. Please sign in first.");
			return;
		}
		const targetUrl = `${CONFIG.FCLM_LOOKUP_URL}${encodeURIComponent(runtimeState.employeeId)}`;
		window.open(targetUrl, "_blank");
	};

	// --- Localized Authentication Guard (Completely Serverless) ---
	window.updateAlert = async () => {
		let badgeBarcode = prompt("Please scan or enter your 8-digit badge number.", "");
		
		if (!badgeBarcode) {
			if (!runtimeState.employeeId) renderLockoutUI();
			return;
		}

		badgeBarcode = badgeBarcode.trim();

		// Enforce strict 8-digit formatting validation boundary
		const isEightDigits = /^\d{8}$/.test(badgeBarcode);
		if (!isEightDigits) {
			alert(`INVALID FORMAT: Scanned entry contains ${badgeBarcode.length} digits. It must be exactly 8 digits (numbers only).`);
			if (!runtimeState.employeeId) renderLockoutUI();
			return;
		}

		// Save scanned badge straight to state locally
		runtimeState.employeeId = badgeBarcode;
		sessionStorage.setItem("printmon_employee_id", runtimeState.employeeId);
		
		const structuralSplash = document.getElementById("lockoutOverlay");
		if (structuralSplash) structuralSplash.remove();

		window.dropzonePreview();
		window.issShelfPreview();
		
		const dynamicIndicator = document.getElementById("userSessionIndicator");
		if (dynamicIndicator) {
			dynamicIndicator.textContent = runtimeState.employeeId;
			dynamicIndicator.style.display = "inline-block";
		}
	};

	// Overlay UI block management
	const renderLockoutUI = () => {
		if (document.getElementById("lockoutOverlay")) return;

		const overlay = document.createElement("div");
		overlay.id = "lockoutOverlay";
		overlay.style = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: #fff; z-index: 999999; display: flex; align-items: center; justify-content: center;";
		overlay.innerHTML = `
			<div class="page-shell" style="text-align: center;">
				<div class="grid-container-top" style="grid-template-columns: 1fr; text-align: center;">
					<h1 style="color: var(--alert-danger, #d9534f); font-size: 28px;">Verification Gateway Enforced Lockout</h1>
					<p style="margin-top: 16px; font-size: 14px;">You must input a verified 8-digit operational enterprise login token array to deploy engineering runs.</p>
					<button type="button" class="apmbutton" style="max-width: 240px; margin: 24px auto 0 auto; display: block;" id="retryScanBtn">Scan Badge Sequence</button>
				</div>
			</div>`;
		
		document.body.appendChild(overlay);
		document.getElementById("retryScanBtn").addEventListener("click", window.updateAlert);
	};

	// --- Initialization Vectors ---
	document.addEventListener("DOMContentLoaded", () => {
		document.addEventListener("keydown", window.KeyCheck);
		
		if (runtimeState.employeeId) {
			const dynamicIndicator = document.getElementById("userSessionIndicator");
			if (dynamicIndicator) {
				dynamicIndicator.textContent = runtimeState.employeeId;
				dynamicIndicator.style.display = "inline-block";
			}
			window.dropzonePreview();
			window.issShelfPreview();
		} else {
			window.updateAlert();
		}
	});
})();