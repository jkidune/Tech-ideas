const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI("YOUR_API_KEY_HERE");

async function list() {
    try {
        // This is a manual fetch to the list endpoint
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${genAI.apiKey}`);
        const data = await response.json();
        console.log("Your available models are:");
        data.models.forEach(m => console.log(`- ${m.name}`));
    } catch (e) {
        console.error("Could not list models:", e.message);
    }
}
list();