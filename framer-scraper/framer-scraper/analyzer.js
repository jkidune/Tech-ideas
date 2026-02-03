const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs-extra");
const path = require("path");

// 1. CONFIGURATION
const API_KEY = "AIzaSyBZtWxNQ4cFl3KguCyD1WKe7Rag85qmgT0"; 
const DATA_FILE = path.join(__dirname, 'marketplace_data.json');

// Initialize the SDK
const genAI = new GoogleGenerativeAI(API_KEY);

async function runAnalysis() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            console.error("❌ No marketplace_data.json found. Run the scraper first!");
            return;
        }
        
        const rawData = await fs.readJson(DATA_FILE);
        const topTemplates = rawData.templates.slice(0, 10); // Start with 10 to be safe
        
        console.log(`🤖 Analyzing ${topTemplates.length} templates...`);

        /**
         * We use 'gemini-1.5-flash' which is the standard identifier.
         * If this fails, the error catch will tell us exactly why.
         */
        const model = genAI.getGenerativeModel({ 
            model: "gemini-2.0-flash", // Updated to available model
        });

        const prompt = `
            Act as a Market Analyst. Analyze these Framer templates:
            ${JSON.stringify(topTemplates.map(t => t.title))}

            Return a JSON array of objects with:
            "name", "niche", "persona", "insight". 
            Keep insights under 15 words.
        `;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        let text = response.text();

        // Clean up markdown if Gemini returns it (e.g., ```json ... ```)
        text = text.replace(/```json/g, "").replace(/```/g, "").trim();
        
        const analysis = JSON.parse(text);

        console.log("\n📊 MARKET ANALYSIS REPORT");
        console.table(analysis);

        await fs.writeJson('market_analysis.json', analysis, { spaces: 2 });
        console.log("\n✅ Saved to market_analysis.json");

    } catch (error) {
        console.error("❌ Analysis failed.");
        console.error("Error Detail:", error.message);
        
        if (error.message.includes("not found")) {
            console.log("\n💡 TIP: Try changing 'gemini-1.5-flash' to 'gemini-pro' in analyze.js");
        }
    }
}

runAnalysis();