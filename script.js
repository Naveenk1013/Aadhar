// Switch Tabs
document.getElementById("uploadTab").addEventListener("click", () => {
  document.getElementById("uploadSection").classList.add("active");
  document.getElementById("scannerSection").classList.remove("active");
  document.getElementById("uploadTab").classList.add("active");
  document.getElementById("scannerTab").classList.remove("active");
});

document.getElementById("scannerTab").addEventListener("click", () => {
  document.getElementById("scannerSection").classList.add("active");
  document.getElementById("uploadSection").classList.remove("active");
  document.getElementById("scannerTab").classList.add("active");
  document.getElementById("uploadTab").classList.remove("active");
});

// Parse Aadhaar Data (as before)
function parseAadhaarData(xmlText) {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, "application/xml");
    const data = xmlDoc.getElementsByTagName("PrintLetterBarcodeData")[0];
    if (!data) return null;

    return {
      Aadhaar: data.getAttribute("uid"),
      Name: data.getAttribute("name"),
      Gender: data.getAttribute("gender"),
      DOB: data.getAttribute("dob") || data.getAttribute("yob"),
      CareOf: data.getAttribute("co"),
      House: data.getAttribute("house"),
      Village: data.getAttribute("vtc"),
      District: data.getAttribute("dist"),
      State: data.getAttribute("state"),
      Pincode: data.getAttribute("pc")
    };
  } catch {
    return null;
  }
}

// Display Aadhaar Details with Copy/Download
function displayAadhaarDetails(details) {
  const result = document.getElementById("result");

  if (!details) {
    result.innerHTML = `<div class="error-card">❌ Invalid Aadhaar QR format.</div>`;
    return;
  }

  let table = `
    <div class="card">
      <h3>✅ Aadhaar QR Verified</h3>
      <table>
        <tbody>
          ${Object.keys(details).map(key => details[key] ? `
            <tr>
              <td>${key}</td>
              <td>${details[key]}</td>
            </tr>` : "").join("")}
        </tbody>
      </table>
      <div class="actions">
        <button onclick="copyDetails()">Copy</button>
        <button onclick="downloadDetails()">Download</button>
      </div>
    </div>
  `;

  result.innerHTML = table;
  window.latestDetails = details;
}

// Copy & Download
function copyDetails() {
  if (window.latestDetails) {
    navigator.clipboard.writeText(JSON.stringify(window.latestDetails, null, 2));
    alert("Copied to clipboard!");
  }
}

function downloadDetails() {
  if (window.latestDetails) {
    const blob = new Blob([JSON.stringify(window.latestDetails, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "aadhaar-details.json";
    link.click();
  }
}

// QR File Upload (same as before)
document.getElementById("qrFile").addEventListener("change", function(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function() {
    const img = new Image();
    img.onload = function() {
      const canvas = document.getElementById("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, canvas.width, canvas.height);
      if (code) displayAadhaarDetails(parseAadhaarData(code.data));
      else document.getElementById("result").innerHTML =
        `<div class="error-card">❌ No QR code found in the image.</div>`;
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

// Live Scanner (same as before)
let html5QrCode;
document.getElementById("startScanner").addEventListener("click", () => {
  const readerDiv = document.getElementById("reader");

  if (readerDiv.style.display === "block") {
    html5QrCode.stop().then(() => {
      readerDiv.style.display = "none";
      document.getElementById("startScanner").textContent = "📷 Start Live QR Scanner";
    });
    return;
  }

  readerDiv.style.display = "block";
  document.getElementById("startScanner").textContent = "⏹ Stop Scanner";

  html5QrCode = new Html5Qrcode("reader");
  html5QrCode.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: { width: 250, height: 250 } },
    (decodedText) => {
      displayAadhaarDetails(parseAadhaarData(decodedText));
      html5QrCode.stop().then(() => {
        readerDiv.style.display = "none";
        document.getElementById("startScanner").textContent = "📷 Start Live QR Scanner";
      });
    }
  ).catch(err => {
    alert("Camera access denied or not available!");
    console.error(err);
  });
});

// -----------------------------
// Verhoeff Algorithm for Aadhaar Validation (drop-in)
// -----------------------------
const d = [
  [0,1,2,3,4,5,6,7,8,9],
  [1,2,3,4,0,6,7,8,9,5],
  [2,3,4,0,1,7,8,9,5,6],
  [3,4,0,1,2,8,9,5,6,7],
  [4,0,1,2,3,9,5,6,7,8],
  [5,9,8,7,6,0,4,3,2,1],
  [6,5,9,8,7,1,0,4,3,2],
  [7,6,5,9,8,2,1,0,4,3],
  [8,7,6,5,9,3,2,1,0,4],
  [9,8,7,6,5,4,3,2,1,0]
];
const p = [
  [0,1,2,3,4,5,6,7,8,9],
  [1,5,7,6,2,8,3,0,9,4],
  [5,8,0,3,7,9,6,1,4,2],
  [8,9,1,6,0,4,3,5,2,7],
  [9,4,5,3,1,2,6,8,7,0],
  [4,2,8,6,5,7,9,3,0,1],
  [2,7,9,3,8,0,6,4,1,5],
  [7,0,4,6,9,1,3,2,5,8]
];
const inv = [0,4,3,2,1,5,6,7,8,9];

function isValidVerhoeff(aadhaar) {
  // Returns true if aadhaar passes Verhoeff checksum and length is 12
  if (!/^\d{12}$/.test(aadhaar)) return false;
  let c = 0;
  const arr = aadhaar.split("").reverse().map(x => parseInt(x, 10));
  for (let i = 0; i < arr.length; i++) {
    c = d[c][ p[i % 8][ arr[i] ] ];
  }
  return c === 0;
}

// Handler for manual validation button
document.getElementById("validateBtn").addEventListener("click", () => {
const input = document.getElementById("aadhaarInput").value.replace(/\s/g, ""); // remove spaces

    const statusEl = document.getElementById("aadhaarValidationResult");

  if (!/^\d{12}$/.test(input)) {
    statusEl.textContent = "❌ Please enter exactly 12 digits.";
    statusEl.style.color = "#ff5252";
    return;
  }

  const ok = isValidVerhoeff(input);
  if (ok) {
    statusEl.textContent = "✅ Aadhaar number looks valid (Verhoeff check passed).";
    statusEl.style.color = "lightgreen";

    // Show result card (reuse displayResult)
    const details = {
      Aadhaar: input,
      "Verification": "Verhoeff checksum passed"
    };
    // store for copy/download like QR flow
    window.latestDetails = details;
    displayResult(details);

  } else {
    statusEl.textContent = "❌ Invalid Aadhaar number (Verhoeff check failed).";
    statusEl.style.color = "#ff5252";

    // Optionally display a small card indicating failure
    const details = {
      Aadhaar: input,
      "Verification": "Verhoeff checksum failed"
    };
    window.latestDetails = details;
    displayResult(details);
  }
});

const aadhaarInput = document.getElementById("aadhaarInput");

aadhaarInput.addEventListener("input", (e) => {
  let value = e.target.value.replace(/\D/g, ""); // remove non-digits
  if (value.length > 12) value = value.slice(0, 12); // max 12 digits

  // Insert spaces every 4 digits
  let formatted = "";
  for (let i = 0; i < value.length; i++) {
    if (i > 0 && i % 4 === 0) formatted += " ";
    formatted += value[i];
  }
  e.target.value = formatted;
});
