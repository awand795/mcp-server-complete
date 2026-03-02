import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { select } from "@inquirer/prompts";
const mcp = new Client({
    name: "My MCP Client",
    version: "1.0.0",
});
const transport = new StdioClientTransport({
    command: "node",
    args: ["build/server.js"],
    stderr: "ignore",
});
async function main() {
    await mcp.connect(transport);
    const [{ tools }, { prompts }, { resources }, { resourceTemplates }] = await Promise.all([
        mcp.listTools(),
        mcp.listPrompts(),
        mcp.listResources(),
        mcp.listResourceTemplates(),
    ]);
    console.log("You are connected to the MCP server!");
    while (true) {
        const option = await select({
            message: "What would you like to do?",
            choices: [
                "Query",
                "Tools",
                "Prompts",
                "Resources",
            ]
        });
        switch (option) {
            case "Tools":
                const toolName = await select({
                    message: "Select a tool to execute",
                    choices: tools.map(tool => ({
                        name: tool.annotations?.title || tool.name,
                        value: tool.name,
                        description: tool.description
                    }))
                });
                console.log(toolName);
        }
    }
}
main();
