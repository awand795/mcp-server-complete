import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { confirm, input, select } from "@inquirer/prompts";
import { CreateMessageRequestSchema, Prompt, PromptMessage, SamplingMessage, Tool } from "@modelcontextprotocol/sdk/types.js";
import { generateText, jsonSchema, ToolSet } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import 'dotenv/config'

const mcp = new Client({
    name: "My MCP Client",
    version: "1.0.0",
}, {
    capabilities: {
        sampling: {}
    }
})

const transport = new StdioClientTransport({
    command: "node",
    args: ["build/server.js"],
    stderr: "ignore",
});

const google = createGoogleGenerativeAI({
    apiKey : process.env.GEMINI_API_KEY
})

async function main() {
    mcp.setRequestHandler(CreateMessageRequestSchema, async request => {
        const texts: string[] = []
        for (const message of request.params.messages) {
            const text = await handleServerMessagePrompt(message)
            if (text != null) texts.push(text)
        }
        return {
            role: "user",
            model: "gemini-2.5-flash",
            stopReason: "endTurn",
            content: {
                type: "text",
                text: texts.join("\n")
            }
        }
    })

    await mcp.connect(transport)
    const [{ tools }, { prompts }, { resources }, { resourceTemplates }] = await Promise.all([
        mcp.listTools(),
        mcp.listPrompts(),
        mcp.listResources(),
        mcp.listResourceTemplates(),
    ])

    console.log("You are connected to the MCP server!")
    while (true) {
        const option = await select({
            message: "What would you like to do?",
            choices: [
                "Query",
                "Tools",
                "Prompts",
                "Resources",
            ]
        })

        switch (option) {
            case "Tools": {
                const toolName = await select({
                    message: "Select a tool to execute",
                    choices: tools.map(tool => ({
                        name: tool.annotations?.title || tool.name,
                        value: tool.name,
                        description: tool.description
                    }))
                })
                const tool = tools.find(t => t.name === toolName)
                if (tool == null) {
                    console.error("Tool not found")
                } else {
                    await handleTool(tool)
                }
                break;
            }

            case "Resources": {
                const resourceUri = await select({
                    message: "Select a resource to view",
                    choices: [
                        ...resources.map(resource => ({
                            name: resource.name,
                            value: resource.uri,
                            description: resource.description
                        })),
                        ...resourceTemplates.map(template => ({
                            name: template.name,
                            value: template.uriTemplate,
                            description: template.description
                        }))
                    ]
                })
                const uri =
                    resources.find(r => r.uri === resourceUri)?.uri ||
                    resourceTemplates.find(t => t.uriTemplate === resourceUri)?.uriTemplate
                if (uri == null) {
                    console.error("Resource not found")
                } else {
                    await handleResource(uri)
                }
                break;
            }

            case "Prompts": {
                const promptName = await select({
                    message: "Select a prompt to execute",
                    choices: prompts.map(prompt => ({
                        name: prompt.name,
                        value: prompt.name,
                        description: prompt.description
                    }))
                })
                const prompt = prompts.find(p => p.name === promptName)
                if (prompt == null) {
                    console.error("Prompt not found")
                } else {
                    await handlePrompt(prompt)
                }
                break;
            }

            case "Query": {
                await handleQuery(tools);
                break;
            }
        }
    }
}

async function handleTool(tool: Tool){
    const args : Record<string, string> = {}
    for (const [key, value] of Object.entries(tool.inputSchema.properties ?? {})) {
        args[key] = await input({
            message: `Enter value for ${key} (${(value as {type: string}).type}):`
        })
    }
    const res = await mcp.callTool({
        name: tool.name,
        arguments: args
    })

    console.log((res.content as [{text: string}])[0].text)

}

async function handleResource(uri: string){
    let finalUri = uri
    const paramMatches = uri.match(/{(.*?)}/g)

    if (paramMatches != null){

        for (const paramMatch of paramMatches ?? []) {
            const paramName = paramMatch.replace("{", "").replace("}", "")
            const paramsValue = await input({
                message: `Enter value for ${paramName}:`
            })

            finalUri = finalUri.replace(paramMatch, paramsValue)
        }
    }

    const res = await mcp.readResource({
        uri: finalUri
    })

    const content = res.contents[0] as { text: string }
    console.log(JSON.stringify(JSON.parse(content.text), null, 2))
}

async function handlePrompt(prompt : Prompt){
    const args : Record<string, string> = {}
    for(const arg of prompt.arguments ?? []){
        args[arg.name] = await input({
            message: `Enter value for ${arg.name}:`
        })
    }

    const res = await mcp.getPrompt({
        name: prompt.name,
        arguments: args
    })

    for(const message of res.messages){
        await handleServerMessagePrompt(message)
    }
}

async function handleServerMessagePrompt(message: PromptMessage | SamplingMessage){
    const content = message.content
    if(Array.isArray(content) || !('text' in content) || content.type !== "text") return

    console.log(content.text)
    const run = await confirm({
        message: "Do you want to continue?",
        default: true
    })

    if(!run) return

    const {text} = await generateText({
        model: google('gemini-2.5-flash'),
        prompt: content.text
    })

    console.log(text)
    return text
}

async function handleQuery(tools: Tool[]){
    const query = await input({
        message: "Enter your query:"
    })

    const { text, toolResults } = await generateText({
        model: google('gemini-2.5-flash'),
        prompt: query,
        tools: tools.reduce((obj, tool) => ({
            ...obj,
            [tool.name]: {
                description: tool.description,
                inputSchema: jsonSchema(tool.inputSchema),
                execute: async (args: Record<string, any>) => {
                    return await mcp.callTool({
                        name: tool.name,
                        arguments: args
                    })
                }
            }
        }), {} as ToolSet)
    })

    console.log(text)
    console.log(toolResults[0]?.output)
}

main()


