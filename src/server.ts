import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from 'node:fs/promises'
import { CreateMessageResultSchema } from "@modelcontextprotocol/sdk/types.js";

const server = new McpServer({
    name: "My MCP Server",
    version: "1.0.0",
});

server.resource(
    "users",
    "users://all",
    {
        description: "Get all users from the database",
        mimeType: "application/json",
    },
    async (uri) => {
        const users = await import('./data/users.json', {
            with: { type: 'json' }
        }).then(m => m.default)
        return {
            contents: [
                { uri: uri.href, text: JSON.stringify(users), mimeType: "application/json" },
            ]
        }
    }
)

server.resource(
    "user-details",
    new ResourceTemplate("users://{userId}/profile", { list: undefined }),
    {
        description: "Get user details by user ID",
        mimeType: "application/json",
        title: "User Details",
    },
    async (uri, { userId }) => {
        const users = await import('./data/users.json', {
            with: { type: 'json' }
        }).then(m => m.default)
        const user = users.find(u => u.id === parseInt(String(userId)))

        if (user == null) {
            return {
                contents: [
                    {
                        uri: uri.href,
                        text: JSON.stringify({ error: "User not found" }),
                        mimeType: "application/json"
                    }
                ]
            }
        }

        return {
            contents: [
                {
                    uri: uri.href,
                    text: JSON.stringify(user),
                    mimeType: "application/json"
                }
            ]
        }
    }
)

server.tool("create-user","Create a new user in the databases", {
    name : z.string(),
    email : z.string(),
    address: z.string(),
    phone: z.string()
},{
    title: "Create User",
    readOnlyHint : false,
    destructiveHint : false,
    idempotentHint : false,
    openWorldHint : true,
}, async (params) => {
    try{
        const id = await createUser(params)
        return{
            content : [
                {type:"text", text:`User ${id} created succesfully`}
            ]
        }
    } catch{
        return{
            content:[
                {type:"text", text:"Failed to save user to database"}
            ]
        }
    }
})

server.tool(
    "create-random-user",
    "Create a random user in the database",
    {},
    {
        readOnlyHint : false,
        destructiveHint : false,
        idempotentHint : false,
        openWorldHint : true,
    },
    async () => {
        const res = await server.server.request({
            method: "sampling/createMessage",
            params: {
                messages:[
                    {
                        role:'user',
                        content:{
                            type:'text',
                            text:"Create a random user with random name, email, address and phone number. Save the user to the database using the create-user tool."
                    }}
                ],
                maxTokens:1024
            }
        }, CreateMessageResultSchema)

        if(res.content.type !== 'text'){
            return{
                content:[
                    {type:"text", text:"Failed to create random user"}
                ]
            }
        }

        try{
            const fakeUser = JSON.parse(res.content.text.trim().replace(/```json/g, '').replace(/```/g, '').trim())
            const id = await createUser(fakeUser)
            return{
                content : [
                    {type:"text", text:`User ${id} created successfully`}
                ]
            }
        } catch(e){
            return{
                content:[
                    {type:"text", text:"Failed to parse or save random user"}
                ]
            }
        }
    }
)

server.prompt(
    'generate-fake-user',
    "Generate a fake user based on given name",
    {
        name: z.string(),
    },
    ({ name }) => {
        return {
            messages:[
                {
                    role:"user" as const,
                    content:{
                        type:"text" as const,
                        text:`Generate a fake user with the name ${name}. The user should have an email, address and phone number.`
                    }
                }
            ]
        }
    }
)

async function createUser(user:{
    name: string,
    email: string,
    address: string,
    phone: string
}) {
    const users = await import('./data/users.json',{
        with: {type: 'json'}
    }).then(m => m.default)

    const id = users.length +1
    users.push({id, ...user})

    await fs.writeFile("./src/data/users.json", JSON.stringify(users, null, 2))

    return id
}

async function main(){
    const transport = new StdioServerTransport();
    await server.connect(transport);    
}
main();