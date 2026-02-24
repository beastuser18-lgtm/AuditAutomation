const { chromium } = require('playwright');

const WEBSITE = "https://www.bajajfinserv.in/personal-loan";

(async () => {
    const browser = await chromium.launch({ headless: false, slowMo: 50 });
    const page = await browser.newPage();
    console.log("Opening page...");

    await page.goto(WEBSITE, { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(5000);

    // Scroll to bottom to trigger lazy loading/dynamic elements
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

    // Try to open modals/popups by clicking elements with data-toggle/modal/aria-haspopup
    const modalOpeners = await page.$$('button[data-toggle="modal"], [data-toggle="modal"], [aria-haspopup="dialog"], [aria-haspopup="true"], [data-bs-toggle="modal"]');
    for (const opener of modalOpeners) {
        try {
            await opener.click({ force: true });
            await page.waitForTimeout(1000);
        } catch {}
    }

    // Find all clickable elements (buttons, inputs, links, role=button/link, cursor:pointer, ng-click, data-test, etc.)
    const clickableCount = await page.evaluate(() => {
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
        return Array.from(document.querySelectorAll("*"))
            .filter(isClickable).length;
    });

    console.log(`Total clickable elements on the page: ${clickableCount}`);
    await browser.close();
})();
