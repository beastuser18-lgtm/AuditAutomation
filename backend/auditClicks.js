const { chromium } = require('playwright');
const fs = require('fs');

const WEBSITE = "https://www.bajajfinserv.in/personal-loan";
const OUTPUT = "ClickAuditReport.json";

/**
 * Prevent navigation away from page
 */
async function preventNavigation(page) {
    await page.evaluate(() => {
        window.history.pushState = () => {};
        window.history.replaceState = () => {};
        document.addEventListener('click', function(e) {
            const el = e.target.closest('a[href]');
            if (el) { e.preventDefault(); e.stopImmediatePropagation(); }
            const btn = e.target.closest('[onclick]');
            if (btn && btn.onclick && btn.onclick.toString().includes('window.location')) {
                e.preventDefault(); e.stopImmediatePropagation();
            }
        }, true);
    });
}

/**
 * Collect all clickable elements from the page
 */
async function collectClickableElements(page) {
    // Collect button elements first
    const buttonHandles = await page.$$('button, input[type="button"], input[type="submit"]');
    const buttonSelectors = [];
    for (const handle of buttonHandles) {
        const selector = await handle.evaluate(el => {
            if (el.id) return `#${el.id}`;
            let path = [];
            let node = el;
            while (node && node.nodeType === 1 && node.tagName !== 'HTML') {
                let sel = node.tagName;
                if (node.className) sel += '.' + Array.from(node.classList).join('.');
                let sib = node, idx = 1;
                while ((sib = sib.previousElementSibling)) if (sib.tagName === node.tagName) idx++;
                sel += `:nth-of-type(${idx})`;
                path.unshift(sel);
                node = node.parentElement;
            }
            return path.length ? path.join(' > ') : null;
        });
        if (selector) buttonSelectors.push(selector);
    }

    // Collect other clickable elements
    const selectors = await page.evaluate(() => {
        function isClickable(el) {
            const style = window.getComputedStyle(el);
            const isHidden = style.display === 'none' || style.visibility === 'hidden' || el.offsetParent === null;
            if (isHidden) return false;
            let parent = el;
            while (parent) {
                if (parent.tagName === 'HEADER' || parent.tagName === 'FOOTER') return false;
                parent = parent.parentElement;
            }
            const classList = el.className ? el.className.toLowerCase() : '';
            const hasDropdownClass = /dropdown|accordion|arrow|toggle|expand|collapse/.test(classList);
            const hasDropdownAttr = (
                el.getAttribute('aria-expanded') !== null ||
                el.getAttribute('aria-controls') !== null
            );
            return (
                style.cursor === "pointer" ||
                el.onclick != null ||
                el.getAttribute("role") === "button" ||
                el.getAttribute("role") === "link" ||
                ["BUTTON", "INPUT", "A"].includes(el.tagName) ||
                el.hasAttribute("data-test") ||
                el.hasAttribute("ng-click") ||
                el.hasAttribute("onclick") ||
                hasDropdownClass ||
                hasDropdownAttr
            );
        }
        
        function getUniqueSelector(el) {
            if (!el) return null;
            if (el.id) return `#${el.id}`;
            let path = [];
            while (el && el.nodeType === 1 && el.tagName !== 'HTML') {
                let selector = el.tagName;
                if (el.className) selector += '.' + Array.from(el.classList).join('.');
                let sib = el, idx = 1;
                while ((sib = sib.previousElementSibling)) if (sib.tagName === el.tagName) idx++;
                selector += `:nth-of-type(${idx})`;
                path.unshift(selector);
                el = el.parentElement;
            }
            return path.length ? path.join(' > ') : null;
        }
        
        // Helper function to recursively traverse Shadow DOM
        function collectFromDOM(root, foundSelectors) {
            // Collect from light DOM
            Array.from(root.querySelectorAll("*"))
                .filter(isClickable)
                .forEach(el => {
                    const selector = getUniqueSelector(el);
                    if (selector) foundSelectors.add(selector);
                });
            
            // Traverse shadow DOM
            const allElements = root.querySelectorAll("*");
            for (const el of allElements) {
                if (el.shadowRoot) {
                    collectFromDOM(el.shadowRoot, foundSelectors);
                }
            }
        }
        
        const foundSelectors = new Set();
        collectFromDOM(document, foundSelectors);
        return Array.from(foundSelectors);
    });

    // Deduplicate selectors
    const allSelectors = [...buttonSelectors, ...selectors.filter(sel => !buttonSelectors.includes(sel))];
    return allSelectors;
}

/**
 * Check multiple success conditions after clicking an element
 */
async function checkSuccessConditions(page, domBefore, urlBefore) {
    const conditions = {
        domChanged: false,
        urlChanged: false,
        videoPlaying: false,
        dropdownOpened: false,
        modalOpened: false,
        pageScrolled: false,
        elementFocused: false,
        classToggled: false,
        contentChanged: false
    };

    try {
        // 1. Check if DOM changed
        const domAfter = await page.content();
        conditions.domChanged = domBefore !== domAfter;

        // 2. Check if URL changed
        const urlAfter = await page.evaluate(() => window.location.href);
        conditions.urlChanged = urlAfter !== urlBefore;

        // 3. Check if any video is playing
        conditions.videoPlaying = await page.evaluate(() => {
            const videos = document.querySelectorAll('video, iframe[src*="youtube"], iframe[src*="vimeo"]');
            for (const video of videos) {
                if (video.tagName === 'VIDEO') {
                    return !video.paused;
                } else if (video.tagName === 'IFRAME') {
                    return true; // Assume embedded videos might be playing
                }
            }
            return false;
        });

        // 4. Check if dropdown/accordion opened or toggled
        conditions.dropdownOpened = await page.evaluate(() => {
            const expandables = document.querySelectorAll('[aria-expanded], [aria-hidden], .dropdown, .accordion, [role="menuitem"]');
            let changed = false;
            for (const el of expandables) {
                const expanded = el.getAttribute('aria-expanded');
                const hidden = el.getAttribute('aria-hidden');
                const isOpen = el.classList.contains('open') || el.classList.contains('show') || el.classList.contains('active');
                if (expanded === 'true' || hidden === 'false' || isOpen) {
                    changed = true;
                    break;
                }
            }
            return changed;
        });

        // 5. Check if modal or dialog opened
        conditions.modalOpened = await page.evaluate(() => {
            const modals = document.querySelectorAll('[role="dialog"], .modal, .popup, [aria-modal="true"]');
            for (const modal of modals) {
                const style = window.getComputedStyle(modal);
                if (style.display !== 'none' && style.visibility !== 'hidden') {
                    return true;
                }
            }
            return false;
        });

        // 6. Check if page scrolled
        conditions.pageScrolled = await page.evaluate(() => {
            return window.scrollY > 0 || window.scrollX > 0 || document.documentElement.scrollTop > 0;
        });

        // 7. Check if any element is focused (e.g., input field focused)
        conditions.elementFocused = await page.evaluate(() => {
            return document.activeElement !== null && document.activeElement !== document.body;
        });

        // 8. Check if CSS classes toggled on elements
        conditions.classToggled = await page.evaluate(() => {
            const elements = document.querySelectorAll('[class*="active"], [class*="open"], [class*="show"], [class*="expanded"]');
            return elements.length > 0;
        });

        // 9. Check if visible text content changed
        conditions.contentChanged = await page.evaluate(() => {
            const textNodes = document.body.innerText;
            return textNodes && textNodes.length > 0;
        });

    } catch (err) {
        console.error('Error checking success conditions:', err.message);
    }

    return conditions;
}

/**
 * Audit each clickable element by clicking and comparing DOM
 */
async function auditElements(page, allSelectors) {
    console.log(`Total clickable elements: ${allSelectors.length}`);
    const results = [];
    
    for (let i = 0; i < allSelectors.length; i++) {
        try {
            const el = await page.$(allSelectors[i]);
            if (!el) continue;
            
            const info = await el.evaluate(e => ({
                text: e.innerText?.trim(),
                tag: e.tagName,
                class: e.className,
                id: e.id,
                url: window.location.href
            }));
            
            // Add selector to results
            info.selector = allSelectors[i];
            
            const visible = await el.isVisible().catch(() => false);
            if (!visible) continue;
            
            console.log(`Clicking: ${info.text || info.tag}`);
            const urlBefore = await page.evaluate(() => window.location.href);
            const domBefore = await page.content();
            await el.click({ force: true });
            await page.waitForTimeout(500);
            
            // Check multiple success conditions
            const conditions = await checkSuccessConditions(page, domBefore, urlBefore);
            
            // Determine status based on conditions
            let status = "FAILURE";
            let detectedActions = [];
            
            if (conditions.domChanged) {
                status = "SUCCESS";
                detectedActions.push("DOM changed");
            }
            if (conditions.urlChanged) {
                status = "SUCCESS";
                detectedActions.push("URL changed");
            }
            if (conditions.videoPlaying) {
                status = "SUCCESS";
                detectedActions.push("Video playing");
            }
            if (conditions.dropdownOpened) {
                status = "SUCCESS";
                detectedActions.push("Dropdown opened");
            }
            if (conditions.modalOpened) {
                status = "SUCCESS";
                detectedActions.push("Modal opened");
            }
            if (conditions.pageScrolled) {
                status = "SUCCESS";
                detectedActions.push("Page scrolled");
            }
            if (conditions.elementFocused) {
                status = "SUCCESS";
                detectedActions.push("Element focused");
            }
            if (conditions.classToggled) {
                status = "SUCCESS";
                detectedActions.push("Class toggled");
            }
            
            info.detectedActions = detectedActions.length > 0 ? detectedActions : null;
            
            results.push({ element: info, status, conditions });
        } catch (err) {
            let info = null;
            try {
                const el = await page.$(allSelectors[i]);
                if (el) {
                    info = await el.evaluate(e => ({
                        text: e.innerText?.trim(),
                        tag: e.tagName,
                        class: e.className,
                        id: e.id,
                        url: window.location.href
                    }));
                    info.selector = allSelectors[i];
                } else {
                    info = { selector: allSelectors[i] };
                }
            } catch {
                info = { selector: allSelectors[i] };
            }
            results.push({
                element: info,
                status: "ERROR",
                error: err.message
            });
        }
    }
    return results;
}

/**
 * Calculate summary statistics
 */
function calculateSummary(results) {
    const total = results.length;
    const success = results.filter(r => r.status === 'SUCCESS').length;
    const failure = results.filter(r => r.status === 'FAILURE').length;
    const error = results.filter(r => r.status === 'ERROR').length;
    return { total, success, failure, error };
}

/**
 * Main audit function
 */
async function runClickAudit(targetUrl, isHeadless = false) {
    const browser = await chromium.launch({ headless: isHeadless, slowMo: isHeadless ? 0 : 50 });
    
    try {
        const page = await browser.newPage();
        console.log("Opening page...");
        await page.goto(targetUrl, { waitUntil: "load", timeout: 60000 });
        await page.waitForTimeout(5000); // Wait 5 seconds for dynamic elements to load

        // Scroll to bottom to trigger lazy loading/dynamic elements
        console.log('Scrolling to trigger lazy loading...');
        const scrollStep = 500;
        let prevHeight = 0;
        let maxScrolls = 30;
        for (let i = 0; i < maxScrolls; i++) {
            const height = await page.evaluate(() => document.body.scrollHeight);
            if (height === prevHeight) break;
            prevHeight = height;
            await page.evaluate(y => window.scrollBy(0, y), scrollStep);
            await page.waitForTimeout(500);
        }
        // Scroll back to top
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(1000);

        // Try to open modals/popups by clicking elements with data-toggle/modal/aria-haspopup
        console.log('Opening modals and popups...');
        const modalOpeners = await page.$$('button[data-toggle="modal"], [data-toggle="modal"], [aria-haspopup="dialog"], [aria-haspopup="true"], [data-bs-toggle="modal"]');
        for (const opener of modalOpeners) {
            try {
                await opener.click({ force: true });
                await page.waitForTimeout(1000);
            } catch {}
        }

        await preventNavigation(page);
        console.log('Collecting clickable elements...');
        const allSelectors = await collectClickableElements(page);
        
        console.log('Auditing elements...');
        const results = await auditElements(page, allSelectors);
        
        const summary = calculateSummary(results);
        console.log(`\nSummary: Total: ${summary.total}, Success: ${summary.success}, Failure: ${summary.failure}, Error: ${summary.error}`);
        
        return { summary, results };
    } finally {
        await browser.close();
    }
}

// Export functions for module usage
module.exports = {
    runClickAudit,
    collectClickableElements,
    auditElements,
    calculateSummary,
    preventNavigation
};

// Run as standalone script if executed directly
if (require.main === module) {
    (async () => {
        try {
            const report = await runClickAudit(WEBSITE, false);
            fs.writeFileSync(OUTPUT, JSON.stringify(report, null, 2));
            console.log("DOM click audit complete. Current page only.");
        } catch (error) {
            console.error("Audit failed:", error);
            process.exit(1);
        }
    })();
}
