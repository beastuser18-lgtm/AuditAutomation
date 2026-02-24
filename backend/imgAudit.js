const { chromium } = require('playwright');
const fs = require('fs');

const WEBSITE = "https://www.bajajfinserv.in/personal-loan";
const REPORT_FILE = "image-audit-report.json";

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  let brokenImages = new Set();

  // Capture broken network images
  page.on("response", response => {
    if (response.request().resourceType() === "image") {
      if (!response.ok()) {
        brokenImages.add(response.url());
      }
    }
  });

  console.log("Opening page...");
  await page.goto(WEBSITE, { waitUntil: "load", timeout: 60000 });

  // -----------------------------
  // Add your click actions here
  // -----------------------------

  console.log("Stabilizing page...");
  await page.waitForTimeout(5000);

  // Scroll entire page (lazy load support)
console.log("Triggering lazy load images...");

await page.evaluate(() => {
  const imgs = document.querySelectorAll("img");

  imgs.forEach(img => {
    img.loading = "eager";

    const dataSrc =
      img.getAttribute("data-src") ||
      img.getAttribute("data-lazy-src") ||
      img.getAttribute("data-original");

    if (dataSrc) {
      img.setAttribute("src", dataSrc);
    }

    img.scrollIntoView();
  });

  window.scrollTo(0, document.body.scrollHeight);
});

await page.waitForTimeout(6000);

  console.log("Starting image audit...");

  const images = page.locator("img");
  const count = await images.count();

  let results = [];

  let summary = {
    total: count,
    pass: 0,
    warning: 0,
    fail: 0,
    critical: 0,
    accessibilityIssues: 0
  };

  for (let i = 0; i < count; i++) {
    const img = images.nth(i);

    const src =
      (await img.getAttribute("src")) ||
      (await img.getAttribute("data-src")) ||
      (await img.getAttribute("data-lazy-src"));

    const alt = await img.getAttribute("alt");
    const isVisible = await img.isVisible();

    const loadStatus = await img.evaluate((el) => ({
      complete: el.complete,
      naturalWidth: el.naturalWidth,
      naturalHeight: el.naturalHeight
    }));

    const isLoaded = loadStatus.complete && loadStatus.naturalWidth > 0;
    const isBrokenNetwork = brokenImages.has(src);

    let status = "PASS";
    let severity = "None";
    let issues = [];

    // Critical checks
    if (isBrokenNetwork) {
      status = "FAIL";
      severity = "Critical";
      issues.push("Broken image (network error)");
      summary.fail++;
      summary.critical++;
    }

    else if (!isLoaded) {
      status = "FAIL";
      severity = "High";
      issues.push("Image not loaded or naturalWidth = 0");
      summary.fail++;
    }

    // Accessibility
    else if (!alt || alt.trim() === "") {
      status = "WARNING";
      severity = "Medium";
      issues.push("Missing alt attribute");
      summary.warning++;
      summary.accessibilityIssues++;
    }

    // Visibility (non-critical)
    else if (!isVisible) {
      status = "WARNING";
      severity = "Low";
      issues.push("Image hidden / offscreen");
      summary.warning++;
    }

    else {
      summary.pass++;
    }

    results.push({
      index: i + 1,
      src,
      alt,
      visible: isVisible,
      loaded: isLoaded,
      brokenFromNetwork: isBrokenNetwork,
      naturalWidth: loadStatus.naturalWidth,
      naturalHeight: loadStatus.naturalHeight,
      status,
      severity,
      issues
    });
  }

  const finalReport = {
    website: WEBSITE,
    auditType: "Enterprise Image Audit",
    timestamp: new Date().toISOString(),
    summary,
    images: results
  };

  fs.writeFileSync(REPORT_FILE, JSON.stringify(finalReport, null, 2));

  // -----------------------
  // Console Summary Output
  // -----------------------

  console.log("\n========= IMAGE AUDIT SUMMARY =========");
  console.log(`Website: ${WEBSITE}`);
  console.log(`Total Images: ${summary.total}`);
  console.log(`PASS: ${summary.pass}`);
  console.log(`WARNING: ${summary.warning}`);
  console.log(`FAIL: ${summary.fail}`);
  console.log(`Critical Issues: ${summary.critical}`);
  console.log(`Accessibility Issues (alt missing): ${summary.accessibilityIssues}`);
  console.log(`Report saved as: ${REPORT_FILE}`);
  console.log("========================================\n");

  await browser.close();
})();