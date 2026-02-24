const { chromium } = require('playwright');
const fs = require('fs');

const WEBSITE = "https://www.bajajfinserv.in/personal-loan";
const OUTPUT = "ClickAuditReport.json";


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
 * UPDATED: Collect clickable elements including Shadow DOM
 */
async function collectClickableElements(page) {

    // FIX: include shadow buttons
    const buttonHandles = await page.locator(`
        button,
        input[type="button"],
        input[type="submit"],
        >>> button,
        >>> input[type="button"],
        >>> input[type="submit"]
    `).all();

    const buttonSelectors = [];

    for (const handle of buttonHandles) {

        const selector = await handle.evaluate(el => {

            function getSelector(node){

                if(!node) return null;

                if(node.id) return `#${node.id}`;

                let path=[];

                while(node && node.nodeType===1){

                    let sel=node.tagName;

                    if(node.className)
                        sel+="."+Array.from(node.classList).join('.');

                    let sib=node,idx=1;
                    while((sib=sib.previousElementSibling))
                        if(sib.tagName===node.tagName) idx++;

                    sel+=`:nth-of-type(${idx})`;

                    path.unshift(sel);

                    node=node.parentNode;

                    if(node instanceof ShadowRoot){

                        path.unshift('>>>');

                        node=node.host;

                    }

                    if(node.tagName==='HTML') break;
                }

                return path.join(' > ');
            }

            return getSelector(el);

        });

        if(selector)
            buttonSelectors.push(selector);

    }



    const selectors = await page.evaluate(() => {

        function isClickable(el){

            const style=getComputedStyle(el);

            if(style.display==="none"||style.visibility==="hidden")
                return false;

            return (
                style.cursor==="pointer" ||
                el.onclick!=null ||
                el.getAttribute("role")==="button" ||
                ["BUTTON","A","INPUT"].includes(el.tagName)
            );

        }


        function getSelector(node){

            if(!node) return null;

            if(node.id) return `#${node.id}`;

            let path=[];

            while(node && node.nodeType===1){

                let sel=node.tagName;

                if(node.className)
                    sel+="."+Array.from(node.classList).join('.');

                let sib=node,idx=1;
                while((sib=sib.previousElementSibling))
                    if(sib.tagName===node.tagName) idx++;

                sel+=`:nth-of-type(${idx})`;

                path.unshift(sel);

                node=node.parentNode;

                if(node instanceof ShadowRoot){

                    path.unshift('>>>');

                    node=node.host;

                }

                if(node.tagName==='HTML') break;
            }

            return path.join(' > ');
        }



        function walk(root,found){

            root.querySelectorAll('*').forEach(el=>{

                if(isClickable(el)){

                    const sel=getSelector(el);

                    if(sel) found.add(sel);

                }

                if(el.shadowRoot)
                    walk(el.shadowRoot,found);

            });

        }


        const found=new Set();

        walk(document,found);

        return Array.from(found);

    });



    return [...new Set([...buttonSelectors,...selectors])];

}




/* YOUR EXISTING auditElements(), checkSuccessConditions(), runClickAudit()
   REMAIN SAME — NOT MODIFIED
*/



async function auditElements(page, allSelectors) {

    console.log(`Total clickable elements: ${allSelectors.length}`);

    const results=[];

    for(let selector of allSelectors){

        try{

            const el=await page.$(selector);

            if(!el) continue;

            const info=await el.evaluate(e=>({

                text:e.innerText?.trim(),
                tag:e.tagName,
                class:e.className,
                id:e.id,
                url:location.href

            }));

            info.selector=selector;

            const visible=await el.isVisible();

            if(!visible) continue;

            console.log("Clicking:",info.text);

            const urlBefore=await page.url();

            const domBefore=await page.content();

            await el.click({force:true});

            await page.waitForTimeout(500);

            const domAfter=await page.content();

            const status=(domBefore!==domAfter)?"SUCCESS":"FAILURE";

            results.push({element:info,status});

        }
        catch(err){

            results.push({

                element:{selector},

                status:"ERROR",
                error:err.message

            });

        }

    }

    return results;

}



async function runClickAudit(url){

    const browser=await chromium.launch({headless:false});

    const page=await browser.newPage();

    await page.goto(url);

    await page.waitForTimeout(5000);

    await preventNavigation(page);

    const selectors=await collectClickableElements(page);

    const results=await auditElements(page,selectors);

    fs.writeFileSync(OUTPUT,JSON.stringify(results,null,2));

    await browser.close();

}



runClickAudit(WEBSITE);