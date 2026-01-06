# Discord Bot MCP Server

A Model Context Protocol (MCP) server that enables AI assistants to interact with Discord through a bot.
Built with TypeScript for type safety and modern development practices.

## Purpose

This MCP server provides a secure interface for AI assistants to control Discord via a bot, allowing them to send messages, manage channels, read chat history, and more.

## How It Works

```
AI Assistant → Docker MCP Gateway → Discord Bot Server → Discord API
                        ↓
                 Secure Token Storage
```

## Features

### Current Implementation

- **`send_message`** - Send a message to a Discord channel
- **`get_channel`** - Get information about a specific channel
- **`list_channels`** - List all channels in a guild/server
- **`get_messages`** - Retrieve recent messages from a channel
- **`create_channel`** - Create a new channel in a guild
- **`delete_message`** - Delete a message from a channel
- **`list_guilds`** - List all guilds/servers the bot is a member of
- **`edit_message`** - Edit a message sent by the bot

## Prerequisites

- Node.js 20 or higher
- Docker Desktop with MCP Toolkit enabled
- Docker MCP CLI plugin (`docker mcp` command)
- Discord Bot Token (from Discord Developer Portal)

## Discord Bot Setup

Before installing the MCP server, you need to create a Discord bot:

1. **Create a Discord Application**
   - Go to https://discord.com/developers/applications
   - Click "New Application" and give it a name
   - Click "Create"

2. **Create a Bot User**
   - In your application, go to the "Bot" section
   - Click "Add Bot" and confirm
   - Under the bot's username, click "Reset Token" to get your bot token
   - **Save this token securely** - you'll need it later

3. **Configure Bot Permissions**
   - In the "Bot" section, enable these Privileged Gateway Intents:
     - ✅ SERVER MEMBERS INTENT
     - ✅ MESSAGE CONTENT INTENT
   - Scroll down to "Bot Permissions" and select:
     - Read Messages/View Channels
     - Send Messages
     - Manage Messages
     - Read Message History
     - Manage Channels

4. **Invite Bot to Your Server**
   - Go to the "OAuth2" > "URL Generator" section
   - Select scopes:
     - ✅ `bot`
   - Select permissions (same as above):
     - Read Messages/View Channels
     - Send Messages
     - Manage Messages
     - Read Message History
     - Manage Channels
   - Copy the generated URL at the bottom
   - Open the URL in a browser and select your server
   - Click "Authorize"

## Quick Start

### 1. Install Dependencies

```bash
npm install
npm run build
```

### 2. Build Docker Image

```bash
docker build -t discord-mcp-server .
```

### 3. Configure Bot Token

```bash
docker mcp secret set DISCORD_BOT_TOKEN="your-bot-token-here"
```

### 4. Register with Docker MCP Gateway

Create `~/.docker/mcp/catalogs/custom.yaml`:

```yaml
version: 2
name: custom
displayName: Custom MCP Servers
registry:
  discord:
    description: "Discord Bot MCP Server - Control Discord via AI assistants"
    title: "Discord Bot"
    type: server
    dateAdded: "2026-01-06T00:00:00Z"
    image: discord-mcp-server:latest
    ref: ""
    readme: ""
    toolsUrl: ""
    source: ""
    upstream: ""
    icon: ""
    tools:
      - name: send_message
      - name: get_channel
      - name: list_channels
      - name: get_messages
      - name: create_channel
      - name: delete_message
      - name: list_guilds
      - name: edit_message
    secrets:
      - name: DISCORD_BOT_TOKEN
        env: DISCORD_BOT_TOKEN
        example: "your-bot-token"
    metadata:
      category: integration
      tags:
        - discord
        - bot
        - messaging
        - chat
      license: MIT
      owner: local
```

Add to `~/.docker/mcp/registry.yaml` under the `registry:` key:

```yaml
discord:
  ref: ""
```

### 5. Verify Installation

```bash
# Check if server is registered
docker mcp server list | grep discord

# Test with Claude Code or any AI tool
claude-code
# In chat: "List my Discord servers"
```

That's it! Your Discord bot is now accessible to any AI tool using Docker MCP Gateway.

## Development

### Local Development

```bash
# Install dependencies
npm install

# Run in development mode with auto-reload
npm run dev

# Type check
npm run typecheck

# Build
npm run build

# Run production build
npm start
```

### Local Testing

```bash
# Set environment variables for testing
export DISCORD_BOT_TOKEN="your-bot-token"

# Run directly
npm start
```

## Usage Examples

With any AI tool connected to Docker MCP Gateway (Claude Code, Gemini, Codex), you can ask:

- "Send a message to my Discord channel"
- "List all channels in my Discord server"
- "Get the last 20 messages from the announcements channel"
- "Create a new text channel called 'ai-experiments'"
- "Show me all the servers my bot is in"

Example with Claude Code:
```bash
claude-code
# In chat: "List all my Discord servers"
# In chat: "Send a message to channel ID 123456789 saying 'Hello from AI!'"
```

### Getting Channel and Guild IDs

To find channel and guild IDs in Discord:

1. Enable Developer Mode in Discord:
   - Settings → Advanced → Developer Mode (toggle ON)

2. Get Guild ID:
   - Right-click on your server icon
   - Click "Copy Server ID"

3. Get Channel ID:
   - Right-click on any channel
   - Click "Copy Channel ID"

4. Get Message ID:
   - Right-click on any message
   - Click "Copy Message ID"

## Architecture Details

The server runs in a Docker container and communicates with AI tools through the Docker MCP Gateway. All sensitive credentials are stored securely in Docker Desktop secrets, never in code or environment files.

## TypeScript Benefits

- **Type Safety**: Catch errors at compile time
- **Better IDE Support**: Enhanced autocomplete and refactoring
- **Modern JavaScript**: Use latest ECMAScript features
- **Maintainability**: Self-documenting code with types

## Adding New Tools

1. Define the tool function in `src/index.ts`:

```typescript
async function myNewTool(param: string): Promise<string> {
  try {
    await ensureClientReady();
    // Implementation
    return "✅ Success";
  } catch (error) {
    logger.error("Error in myNewTool:", error);
    return formatError(error);
  }
}
```

2. Add tool definition to `TOOLS` array:

```typescript
{
  name: "my_new_tool",
  description: "What it does",
  inputSchema: {
    type: "object",
    properties: {
      param: { type: "string", description: "Description" }
    },
    required: ["param"]
  }
}
```

3. Add case to tool handler:

```typescript
case "my_new_tool": {
  const param = (args?.param as string) || "";
  return {
    content: [{ type: "text", text: await myNewTool(param) }]
  };
}
```

4. Rebuild and redeploy:

```bash
npm run build
docker build -t discord-mcp-server .
```

## Troubleshooting

### Tools Not Appearing

- Verify Docker image built successfully: `docker images | grep discord`
- Check catalog file: `cat ~/.docker/mcp/catalogs/custom.yaml`
- Check registry file: `cat ~/.docker/mcp/registry.yaml`
- Verify gateway can see server: `docker mcp server list`
- Test gateway health: `docker mcp health`
- Restart your AI tool (Claude Code, Gemini, etc.)

### Build Errors

- Check TypeScript version compatibility
- Run `npm run typecheck` to see type errors
- Ensure all dependencies are installed

### Authentication Errors

- Verify bot token with `docker mcp secret list`
- Ensure the token is correct from Discord Developer Portal
- Check that the bot is invited to your server
- Verify bot has required permissions in your server

### Discord API Errors

- **"Missing Access"**: Bot doesn't have permission in that channel
- **"Unknown Channel"**: Channel ID is incorrect or bot can't see it
- **"Unknown Guild"**: Guild ID is incorrect or bot isn't in that server
- **"Cannot send messages"**: Bot lacks "Send Messages" permission

### Bot Not Responding

- Check if bot is online in Discord (should have green status)
- Verify intents are enabled in Discord Developer Portal
- Check container logs: `docker logs [container_id]`
- Ensure DISCORD_BOT_TOKEN secret is set correctly

## Security Considerations

- Bot token stored securely in Docker Desktop secrets
- Never hardcode credentials
- Running as non-root user in Docker
- Sensitive data never logged
- Input validation on all parameters
- Timeout protection on external calls
- Bot can only edit/delete its own messages

## Rate Limits

Discord has rate limits on API calls:
- Message creation: 5 requests per 5 seconds per channel
- Channel creation: Limited to 50 channels per guild
- Message fetching: 50 requests per second

The bot will automatically handle rate limits and retry when necessary.

## License

MIT License

## Sources

- [Discord.js Documentation](https://discord.js.org/)
- [Discord Developer Portal API Reference](https://discord.com/developers/docs/reference)
- [Discord.js Guide - Frequently Asked Questions](https://discordjs.guide/popular-topics/faq)
