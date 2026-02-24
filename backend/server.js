const express = require('express');
const cors = require('cors');
const { chromium } = require('playwright');
const { runClickAudit, collectClickableElements, auditElements, calculateSummary } = require('./auditClicks');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Audit API is running' });
});

// Main click audit endpoint
app.post('/api/click-audit', async (req, res) => {
  try {
    const { url } = req.body;

    // Validate URL
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    // Validate URL format
    try {
      new URL(url);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    console.log(`Starting click audit for: ${url}`);

    // Run audit (headless mode for API)
    const { summary, results } = await runClickAudit(url, false);
    
    res.json({
      url,
      timestamp: new Date().toISOString(),
      summary,
      results
    });
  } catch (error) {
    console.error('Audit error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

// Image audit endpoint
app.post('/api/img-audit', async (req, res) => {
  try {
    const { url } = req.body;

    // Validate URL
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    // Validate URL format
    try {
      new URL(url);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    console.log(`Starting image audit for: ${url}`);

    // Run image audit
    const { summary, images } = await runImgAudit(url);
    
    res.json({
      website: url,
      timestamp: new Date().toISOString(),
      summary,
      images
    });
  } catch (error) {
    console.error('Image audit error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * Image Audit Function
 */
async function runImgAudit(website) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  let brokenImages = new Set();

  // Capture broken network images BEFORE navigation
  page.on("response", response => {
    try {
      if (response.request().resourceType() === "image") {
        if (!response.ok()) {
          brokenImages.add(response.url());
        }
      }
    } catch (err) {
      // Ignore response handler errors
    }
  });

  try {
    console.log("Opening page...");
    await page.goto(website, { waitUntil: "networkidle", timeout: 60000 }).catch(err => {
      console.warn("Page load warning:", err.message);
    });

    console.log("Triggering lazy load images...");
    try {
      await page.evaluate(() => {
        const imgs = document.querySelectorAll("img");
        imgs.forEach(img => {
          img.loading = "eager";
          const dataSrc =
            img.getAttribute("data-src") ||
            img.getAttribute("data-lazy-src") ||
            img.getAttribute("data-original");
          if (dataSrc) {
            img.src = dataSrc;
          }
          try {
            img.scrollIntoView();
          } catch (e) {
            // Skip scroll errors
          }
        });
        window.scrollTo(0, document.body.scrollHeight);
      });
    } catch (err) {
      console.warn("Lazy load script error:", err.message);
    }

    await page.waitForTimeout(3000);

    console.log("Starting image audit...");
    const images = page.locator("img");
    let count = 0;
    try {
      count = await images.count();
    } catch (err) {
      console.error("Failed to count images:", err);
      count = 0;
    }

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
      try {
        const img = images.nth(i);

        const src = 
          (await img.getAttribute("src")) ||
          (await img.getAttribute("data-src")) ||
          (await img.getAttribute("data-lazy-src")) ||
          null;

        const alt = await img.getAttribute("alt");
        let isVisible = false;
        try {
          isVisible = await img.isVisible();
        } catch (err) {
          isVisible = false;
        }

        let loadStatus = { complete: false, naturalWidth: 0, naturalHeight: 0 };
        try {
          loadStatus = await img.evaluate((el) => ({
            complete: el.complete,
            naturalWidth: el.naturalWidth,
            naturalHeight: el.naturalHeight
          }));
        } catch (err) {
          console.warn(`Failed to evaluate image ${i}:`, err.message);
        }

        const isLoaded = loadStatus.complete && loadStatus.naturalWidth > 0;
        const isBrokenNetwork = src ? brokenImages.has(src) : false;

        let status = "PASS";
        let severity = "None";
        let issues = [];

        // Critical checks
        if (!src) {
          status = "FAIL";
          severity = "Critical";
          issues.push("Missing image source");
          summary.fail++;
          summary.critical++;
        } else if (isBrokenNetwork) {
          status = "FAIL";
          severity = "Critical";
          issues.push("Broken image (network error)");
          summary.fail++;
          summary.critical++;
        } else if (!isLoaded) {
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
          src: src || "no-src",
          alt: alt || null,
          visible: isVisible,
          loaded: isLoaded,
          brokenFromNetwork: isBrokenNetwork,
          naturalWidth: loadStatus.naturalWidth,
          naturalHeight: loadStatus.naturalHeight,
          status,
          severity,
          issues
        });
      } catch (err) {
        console.warn(`Error processing image ${i}:`, err.message);
        results.push({
          index: i + 1,
          src: "error",
          alt: null,
          visible: false,
          loaded: false,
          brokenFromNetwork: false,
          naturalWidth: 0,
          naturalHeight: 0,
          status: "FAIL",
          severity: "High",
          issues: ["Error processing image"]
        });
        summary.fail++;
      }
    }

    console.log(`Image audit complete. Total: ${summary.total}, Pass: ${summary.pass}, Warning: ${summary.warning}, Fail: ${summary.fail}`);
    
    return {
      summary,
      images: results
    };
  } catch (err) {
    console.error("Critical error in runImgAudit:", err);
    throw err;
  } finally {
    await browser.close().catch(err => console.warn("Browser close error:", err));
  }
}

/**
 * Helper function to get unique selector (for direct page usage)
 */
function getUniqueSelector(el) {
  if (!el) return null;
  if (el.id) return `#${el.id}`;
  let path = [];
  while (el && el.nodeType === 1 && el.tagName !== 'HTML') {
    let selector = el.tagName;
    if (el.className) selector += '.' + Array.from(el.classList).join('.');
    let sib = el, idx = 1;
    while ((sib = sib.previousElementSibling))
      if (sib.tagName === el.tagName) idx++;
    selector += `:nth-of-type(${idx})`;
    path.unshift(selector);
    el = el.parentElement;
  }
  return path.length ? path.join(' > ') : null;
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`✓ Audit API Server running on http://localhost:${PORT}`);
  console.log(`✓ POST http://localhost:${PORT}/api/click-audit to start click audit`);
  console.log(`✓ POST http://localhost:${PORT}/api/img-audit to start image audit`);
  console.log(`✓ GET http://localhost:${PORT}/health to check status`);
});
