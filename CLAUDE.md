# Discord Bot MCP Server - Implementation Guide

## Overview

This is a Model Context Protocol (MCP) server that enables AI assistants to interact with Discord through a bot. It's built with TypeScript and Discord.js, providing type-safe access to Discord's API.

## Architecture

### Components

1. **MCP Server (`@modelcontextprotocol/sdk`)** - Handles communication with AI tools
2. **Discord.js Client** - Manages connection to Discord API
3. **Tool Implementations** - Individual functions for Discord operations
4. **Docker Container** - Isolated runtime environment
5. **Docker Secrets** - Secure storage for bot token

### Data Flow

```
AI Assistant → MCP Protocol → Discord MCP Server → Discord.js → Discord API
                                        ↓
                                 Bot Token (Secret)
```

## Implementation Details

### Discord Client Initialization

The Discord client is initialized lazily on first use:

```typescript
async function initializeDiscordClient(): Promise<void> {
  discordClient = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
    ],
  });

  await discordClient.login(DISCORD_BOT_TOKEN);
}
```

**Why Lazy Initialization?**
- Server starts faster
- Token validation only happens when needed
- Graceful handling if token is missing

### Gateway Intents

The bot uses these intents:
- `Guilds` - Access to server/guild information
- `GuildMessages` - Access to message operations
- `MessageContent` - Read message content (privileged)
- `GuildMembers` - Access to member information (privileged)

**Important**: Privileged intents must be enabled in Discord Developer Portal.

### Tool Implementation Pattern

All tools follow this pattern:

```typescript
async function toolName(param: string = ""): Promise<string> {
  logger.info(`Executing tool_name with ${param}`);

  try {
    // 1. Ensure Discord client is ready
    await ensureClientReady();

    // 2. Validate inputs
    const validParam = validateRequired(param, "param");

    // 3. Execute Discord operation
    const result = await discordClient.doSomething(validParam);

    // 4. Return formatted success message
    return `✅ Success: ${result}`;
  } catch (error) {
    // 5. Log and return formatted error
    logger.error("Error in tool_name:", error);
    return formatError(error);
  }
}
```

### Error Handling

Three layers of error handling:

1. **Tool Level** - Try/catch in each tool function
2. **MCP Handler Level** - Catch-all in CallToolRequestSchema handler
3. **Process Level** - Fatal error handler in main()

### Type Safety

TypeScript strict mode is enabled with:
- `strict: true` - All strict checks
- `noUnusedLocals: true` - Catch unused variables
- `noUnusedParameters: true` - Catch unused parameters
- `noImplicitReturns: true` - Require explicit returns
- `noFallthroughCasesInSwitch: true` - Prevent switch fallthrough

### Logging

All logs go to stderr to avoid interfering with stdio transport:

```typescript
const logger = {
  info: (...args: unknown[]) => console.error("[INFO]", ...args),
  error: (...args: unknown[]) => console.error("[ERROR]", ...args),
  warn: (...args: unknown[]) => console.error("[WARN]", ...args),
};
```

## Available Tools

### 1. send_message

Sends a message to a Discord channel.

**Parameters:**
- `channelId` (required) - Discord channel ID
- `content` (required) - Message content

**Example Usage:**
```
"Send a message to channel 123456789 saying 'Hello World!'"
```

**Implementation Notes:**
- Validates channel exists and is text-based
- Returns message ID for reference
- Respects Discord rate limits

### 2. get_channel

Gets information about a Discord channel.

**Parameters:**
- `channelId` (required) - Discord channel ID

**Example Usage:**
```
"Get information about channel 123456789"
```

**Returns:**
- Channel ID
- Channel name
- Channel type (text, voice, etc.)
- Creation date

### 3. list_channels

Lists all channels in a guild/server.

**Parameters:**
- `guildId` (required) - Discord guild/server ID

**Example Usage:**
```
"List all channels in server 987654321"
```

**Returns:**
- Channel names
- Channel types
- Channel IDs

### 4. get_messages

Retrieves recent messages from a channel.

**Parameters:**
- `channelId` (required) - Discord channel ID
- `limit` (optional) - Number of messages (1-100, default: 10)

**Example Usage:**
```
"Get the last 20 messages from channel 123456789"
```

**Returns:**
- Message timestamps
- Author names
- Message content

**Security Note:** Requires MESSAGE_CONTENT intent for message content.

### 5. create_channel

Creates a new channel in a guild.

**Parameters:**
- `guildId` (required) - Discord guild/server ID
- `channelName` (required) - Name for the new channel
- `channelType` (optional) - "text", "voice", or "category" (default: "text")

**Example Usage:**
```
"Create a text channel called 'ai-experiments' in server 987654321"
```

**Permissions Required:**
- MANAGE_CHANNELS

### 6. delete_message

Deletes a message from a channel.

**Parameters:**
- `channelId` (required) - Discord channel ID
- `messageId` (required) - Message ID to delete

**Example Usage:**
```
"Delete message 111222333 from channel 123456789"
```

**Permissions Required:**
- MANAGE_MESSAGES (for other users' messages)
- No special permission needed for bot's own messages

### 7. list_guilds

Lists all guilds/servers the bot is a member of.

**Parameters:** None

**Example Usage:**
```
"List all Discord servers the bot is in"
```

**Returns:**
- Guild names
- Guild IDs
- Member counts

### 8. edit_message

Edits a message sent by the bot.

**Parameters:**
- `channelId` (required) - Discord channel ID
- `messageId` (required) - Message ID to edit
- `newContent` (required) - New message content

**Example Usage:**
```
"Edit message 111222333 in channel 123456789 to say 'Updated message'"
```

**Limitation:** Can only edit messages sent by the bot itself.

## Security Considerations

### Token Storage

- Bot token stored in Docker Desktop secrets
- Never logged or exposed in error messages
- Accessed via environment variable `DISCORD_BOT_TOKEN`

### Input Validation

All user inputs are validated:
```typescript
function validateRequired(value: string | undefined, name: string): string {
  if (!value || value.trim() === "") {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}
```

### Permissions

Bot should follow principle of least privilege:
- Only request necessary intents
- Only grant necessary permissions in Discord
- Validate bot has permission before operations

### Rate Limiting

Discord.js handles rate limiting automatically:
- Queues requests when rate limited
- Retries with exponential backoff
- Throws error if rate limit exceeded

## Common Issues and Solutions

### Issue: "Missing Access" Error

**Cause:** Bot doesn't have permission to access the channel/guild.

**Solution:**
1. Check bot role permissions in Discord
2. Verify bot is in the correct guild
3. Ensure channel permissions allow bot access

### Issue: "Unknown Channel/Guild" Error

**Cause:** Invalid ID or bot can't see the resource.

**Solution:**
1. Verify ID is correct (right-click → Copy ID in Discord)
2. Ensure bot is in the guild
3. Check channel isn't deleted

### Issue: Bot Offline

**Cause:** Discord client not initialized or login failed.

**Solution:**
1. Check DISCORD_BOT_TOKEN is set correctly
2. Verify token in Discord Developer Portal
3. Check container logs for connection errors

### Issue: "Cannot send messages" Error

**Cause:** Bot lacks Send Messages permission.

**Solution:**
1. Check bot role has "Send Messages" permission
2. Check channel-specific permissions
3. Verify bot isn't timed out/restricted

## Discord.js Version

This implementation uses Discord.js v14, which:
- Uses Gateway Intent system
- Requires Node.js 20+
- Has improved TypeScript support
- Uses slash commands architecture (not implemented here)

## Future Enhancements

Potential additions:

1. **Reaction Management**
   - Add reactions to messages
   - Remove reactions
   - Get reaction users

2. **Role Management**
   - Assign roles to members
   - Remove roles
   - Create/delete roles

3. **Voice Channel Support**
   - Join voice channels
   - Play audio
   - Leave voice channels

4. **Webhook Integration**
   - Create webhooks
   - Send webhook messages
   - Delete webhooks

5. **Moderation Tools**
   - Ban/unban members
   - Kick members
   - Timeout members

6. **Slash Commands**
   - Register slash commands
   - Handle interactions
   - Create command menus

7. **Embeds and Rich Content**
   - Send embed messages
   - Add attachments
   - Create buttons/menus

## Development Workflow

### Testing Locally

1. Set bot token:
   ```bash
   export DISCORD_BOT_TOKEN="your-token"
   ```

2. Run dev mode:
   ```bash
   npm run dev
   ```

3. Test with MCP inspector or directly

### Building for Production

1. Build TypeScript:
   ```bash
   npm run build
   ```

2. Build Docker image:
   ```bash
   docker build -t discord-mcp-server .
   ```

3. Test Docker image:
   ```bash
   docker run -e DISCORD_BOT_TOKEN="your-token" discord-mcp-server
   ```

### Type Checking

Run type checker without compiling:
```bash
npm run typecheck
```

## Best Practices

### 1. Always Validate Inputs

```typescript
const validId = validateRequired(channelId, "channelId");
```

### 2. Use Type Guards

```typescript
if (!channel.isTextBased()) {
  throw new Error("Channel is not text-based");
}
```

### 3. Handle All Error Cases

```typescript
try {
  // Operation
} catch (error) {
  logger.error("Context:", error);
  return formatError(error);
}
```

### 4. Log Important Operations

```typescript
logger.info(`Executing operation with ${param}`);
```

### 5. Return User-Friendly Messages

```typescript
return `✅ Success: Created channel ${channel.name}`;
```

## Contributing

When adding new tools:

1. Follow the tool implementation pattern
2. Add proper TypeScript types
3. Validate all inputs
4. Handle errors gracefully
5. Add tool to TOOLS array
6. Add case to tool handler
7. Update README.md
8. Test thoroughly

## Resources

- [Discord.js Documentation](https://discord.js.org/)
- [Discord Developer Portal](https://discord.com/developers/docs)
- [MCP Documentation](https://modelcontextprotocol.io)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

## License

MIT License - See LICENSE file for details
