const puppeteer = require('puppeteer');
const fs = require('fs-extra');
const path = require('path');

const TARGET_URL = 'https://www.framer.com/marketplace/templates';
const DATA_FILE = path.join(__dirname, 'marketplace_data.json');

async function scrapeFramer() {
    console.log('🚀 Starting Scraper...');
    
    const browser = await puppeteer.launch({ 
        headless: "new", 
        args: ['--no-sandbox', '--disable-setuid-sandbox'] 
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });

    try {
        console.log(`🔗 Navigating to ${TARGET_URL}...`);
        
        // Go to the page and wait for the basic structure
        await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });

        // 1. Handle Cookie Banner (The "Okay" button from your screenshot)
        console.log('🍪 Checking for cookie banner...');
        try {
            const cookieButton = await page.waitForSelector('button ::-p-text(Okay)', { timeout: 5000 });
            if (cookieButton) {
                await cookieButton.click();
                console.log('✅ Cookie banner dismissed.');
            }
        } catch (e) {
            console.log('ℹ️ No cookie banner found or already dismissed.');
        }

        // 2. Wait for the page content to appear 
        // We'll wait for any H3 (usually template titles) or the "Categories" text
        console.log('⏳ Waiting for templates to appear...');
        await page.waitForFunction(
            () => document.querySelectorAll('a[href*="/templates/"]').length > 5,
            { timeout: 30000 }
        );

        console.log('📜 Items detected. Starting scroll...');
        await autoScroll(page);

        console.log('📊 Extracting data...');
        const templates = await page.evaluate(() => {
            // This targets the specific link structure of Framer templates
            const items = Array.from(document.querySelectorAll('a[href*="/marketplace/templates/"]'));
            
            // We use a Map to ensure unique templates (Framer sometimes repeats items in different categories)
            const uniqueData = new Map();

            items.forEach((el) => {
                const url = el.href;
                if (uniqueData.has(url)) return;

                const titleEl = el.querySelector('h3') || el.querySelector('p');
                const priceText = el.innerText.match(/(\$\d+|Free)/gi);
                const imageEl = el.querySelector('img');
                
                // Rank is determined by current order in the DOM
                if (titleEl && titleEl.innerText.length > 1) {
                    uniqueData.set(url, {
                        title: titleEl.innerText.trim(),
                        priceStr: priceText ? priceText[0] : 'Paid',
                        url: url,
                        imageUrl: imageEl ? imageEl.src : null
                    });
                }
            });

            return Array.from(uniqueData.values()).map((item, index) => ({
                rank: index + 1,
                ...item
            }));
        });

        // 3. Trend Logic & Save
        const processedData = processTrends(templates);
        const output = {
            lastUpdated: new Date().toISOString(),
            totalItems: processedData.length,
            templates: processedData
        };

        await fs.writeJson(DATA_FILE, output, { spaces: 2 });
        console.log(`✅ Success! Scraped ${processedData.length} templates.`);

    } catch (error) {
        console.error('❌ Scrape failed:', error.message);
        await page.screenshot({ path: 'debug_screenshot.png' });
        console.log('📸 Screenshot saved to debug_screenshot.png');
    } finally {
        await browser.close();
    }
}

async function autoScroll(page) {
    await page.evaluate(async () => {
        await new Promise((resolve) => {
            let totalHeight = 0;
            let distance = 500;
            let timer = setInterval(() => {
                let scrollHeight = document.body.scrollHeight;
                window.scrollBy(0, distance);
                totalHeight += distance;
                if (totalHeight >= scrollHeight || totalHeight > 20000) { // Safety cap
                    clearInterval(timer);
                    resolve();
                }
            }, 200);
        });
    });
    await new Promise(r => setTimeout(r, 2000));
}

function processTrends(currentItems) {
    if (!fs.existsSync(DATA_FILE)) return currentItems;
    try {
        const previousData = fs.readJsonSync(DATA_FILE);
        const prevMap = new Map(previousData.templates.map(i => [i.url, i]));

        return currentItems.map(item => {
            const prevItem = prevMap.get(item.url);
            return {
                ...item,
                velocity: prevItem ? (prevItem.rank - item.rank) : 0,
                isNewEntrant: !prevItem && item.rank <= 50
            };
        });
    } catch (e) {
        return currentItems;
    }
}

scrapeFramer();