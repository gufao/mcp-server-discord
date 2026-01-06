#!/usr/bin/env node

/**
 * Discord Bot MCP Server - Control Discord via AI assistants
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { Client, GatewayIntentBits, TextChannel, ChannelType, Message } from "discord.js";

// Configuration
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";

// Logging configuration - log to stderr
const logger = {
  info: (...args: unknown[]) => console.error("[INFO]", ...args),
  error: (...args: unknown[]) => console.error("[ERROR]", ...args),
  warn: (...args: unknown[]) => console.error("[WARN]", ...args),
};

// Discord client instance
let discordClient: Client | null = null;
let isClientReady = false;

// === UTILITY FUNCTIONS ===

/**
 * Format error message for user display
 */
function formatError(error: unknown): string {
  if (error instanceof Error) {
    return `❌ Error: ${error.message}`;
  }
  return `❌ Error: ${String(error)}`;
}

/**
 * Validate required parameter
 */
function validateRequired(value: string | undefined, name: string): string {
  if (!value || value.trim() === "") {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}

/**
 * Initialize Discord client
 */
async function initializeDiscordClient(): Promise<void> {
  if (discordClient && isClientReady) {
    return;
  }

  if (!DISCORD_BOT_TOKEN) {
    throw new Error("DISCORD_BOT_TOKEN environment variable is not set");
  }

  discordClient = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
    ],
  });

  return new Promise((resolve, reject) => {
    if (!discordClient) {
      reject(new Error("Failed to create Discord client"));
      return;
    }

    discordClient.once("ready", () => {
      isClientReady = true;
      logger.info(`Discord bot logged in as ${discordClient?.user?.tag}`);
      resolve();
    });

    discordClient.on("error", (error) => {
      logger.error("Discord client error:", error);
    });

    discordClient.login(DISCORD_BOT_TOKEN).catch(reject);
  });
}

/**
 * Ensure Discord client is ready
 */
async function ensureClientReady(): Promise<void> {
  if (!isClientReady) {
    await initializeDiscordClient();
  }
}

// === TOOL IMPLEMENTATIONS ===

/**
 * Send a message to a Discord channel
 */
async function sendMessage(channelId: string = "", content: string = ""): Promise<string> {
  logger.info(`Executing send_message to channel ${channelId}`);

  try {
    await ensureClientReady();

    const validChannelId = validateRequired(channelId, "channelId");
    const validContent = validateRequired(content, "content");

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const channel = await discordClient.channels.fetch(validChannelId);

    if (!channel || !channel.isTextBased()) {
      throw new Error("Channel not found or is not a text channel");
    }

    const sentMessage = await (channel as TextChannel).send(validContent);

    return `✅ Message sent successfully to channel <#${validChannelId}>\nMessage ID: ${sentMessage.id}\nContent: ${validContent}`;
  } catch (error) {
    logger.error("Error in send_message:", error);
    return formatError(error);
  }
}

/**
 * Get information about a Discord channel
 */
async function getChannel(channelId: string = ""): Promise<string> {
  logger.info(`Executing get_channel for ${channelId}`);

  try {
    await ensureClientReady();

    const validChannelId = validateRequired(channelId, "channelId");

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const channel = await discordClient.channels.fetch(validChannelId);

    if (!channel) {
      throw new Error("Channel not found");
    }

    const channelInfo = {
      id: channel.id,
      type: ChannelType[channel.type],
      name: "name" in channel ? channel.name : "N/A",
      createdAt: channel.createdAt?.toISOString() || "Unknown",
    };

    return `✅ Channel Information:
- ID: ${channelInfo.id}
- Name: ${channelInfo.name}
- Type: ${channelInfo.type}
- Created: ${channelInfo.createdAt}`;
  } catch (error) {
    logger.error("Error in get_channel:", error);
    return formatError(error);
  }
}

/**
 * List all channels in a guild
 */
async function listChannels(guildId: string = ""): Promise<string> {
  logger.info(`Executing list_channels for guild ${guildId}`);

  try {
    await ensureClientReady();

    const validGuildId = validateRequired(guildId, "guildId");

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const guild = await discordClient.guilds.fetch(validGuildId);
    const channels = await guild.channels.fetch();

    const channelList = channels
      .filter((channel) => channel !== null)
      .map((channel) => {
        return `- ${channel!.name} (${ChannelType[channel!.type]}) - ID: ${channel!.id}`;
      })
      .join("\n");

    return `✅ Channels in ${guild.name} (${channels.size} total):
${channelList}`;
  } catch (error) {
    logger.error("Error in list_channels:", error);
    return formatError(error);
  }
}

/**
 * Get recent messages from a channel
 */
async function getMessages(channelId: string = "", limit: string = "10"): Promise<string> {
  logger.info(`Executing get_messages from channel ${channelId}`);

  try {
    await ensureClientReady();

    const validChannelId = validateRequired(channelId, "channelId");
    const limitNum = parseInt(limit) || 10;

    if (limitNum < 1 || limitNum > 100) {
      throw new Error("Limit must be between 1 and 100");
    }

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const channel = await discordClient.channels.fetch(validChannelId);

    if (!channel || !channel.isTextBased()) {
      throw new Error("Channel not found or is not a text channel");
    }

    const messages = await (channel as TextChannel).messages.fetch({ limit: limitNum });

    const messageList = messages
      .reverse()
      .map((msg: Message) => {
        return `[${msg.createdAt.toISOString()}] ${msg.author.tag}: ${msg.content}`;
      })
      .join("\n");

    return `✅ Last ${messages.size} messages from <#${validChannelId}>:
${messageList}`;
  } catch (error) {
    logger.error("Error in get_messages:", error);
    return formatError(error);
  }
}

/**
 * Create a new channel in a guild
 */
async function createChannel(
  guildId: string = "",
  channelName: string = "",
  channelType: string = "text"
): Promise<string> {
  logger.info(`Executing create_channel in guild ${guildId}`);

  try {
    await ensureClientReady();

    const validGuildId = validateRequired(guildId, "guildId");
    const validChannelName = validateRequired(channelName, "channelName");

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const guild = await discordClient.guilds.fetch(validGuildId);

    let type = ChannelType.GuildText;
    if (channelType.toLowerCase() === "voice") {
      type = ChannelType.GuildVoice;
    } else if (channelType.toLowerCase() === "category") {
      type = ChannelType.GuildCategory;
    }

    const newChannel = await guild.channels.create({
      name: validChannelName,
      type: type,
    });

    return `✅ Channel created successfully!
- Name: ${newChannel.name}
- ID: ${newChannel.id}
- Type: ${ChannelType[newChannel.type]}
- Guild: ${guild.name}`;
  } catch (error) {
    logger.error("Error in create_channel:", error);
    return formatError(error);
  }
}

/**
 * Delete a message from a channel
 */
async function deleteMessage(channelId: string = "", messageId: string = ""): Promise<string> {
  logger.info(`Executing delete_message: ${messageId} from channel ${channelId}`);

  try {
    await ensureClientReady();

    const validChannelId = validateRequired(channelId, "channelId");
    const validMessageId = validateRequired(messageId, "messageId");

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const channel = await discordClient.channels.fetch(validChannelId);

    if (!channel || !channel.isTextBased()) {
      throw new Error("Channel not found or is not a text channel");
    }

    const message = await (channel as TextChannel).messages.fetch(validMessageId);
    await message.delete();

    return `✅ Message ${validMessageId} deleted successfully from <#${validChannelId}>`;
  } catch (error) {
    logger.error("Error in delete_message:", error);
    return formatError(error);
  }
}

/**
 * List all guilds (servers) the bot is in
 */
async function listGuilds(): Promise<string> {
  logger.info("Executing list_guilds");

  try {
    await ensureClientReady();

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const guilds = await discordClient.guilds.fetch();

    const guildList = await Promise.all(
      guilds.map(async (guild) => {
        const fullGuild = await guild.fetch();
        return `- ${fullGuild.name} (ID: ${fullGuild.id}) - ${fullGuild.memberCount} members`;
      })
    );

    return `✅ Bot is in ${guilds.size} guild(s):
${guildList.join("\n")}`;
  } catch (error) {
    logger.error("Error in list_guilds:", error);
    return formatError(error);
  }
}

/**
 * Edit a message in a channel
 */
async function editMessage(
  channelId: string = "",
  messageId: string = "",
  newContent: string = ""
): Promise<string> {
  logger.info(`Executing edit_message: ${messageId} in channel ${channelId}`);

  try {
    await ensureClientReady();

    const validChannelId = validateRequired(channelId, "channelId");
    const validMessageId = validateRequired(messageId, "messageId");
    const validContent = validateRequired(newContent, "newContent");

    if (!discordClient) {
      throw new Error("Discord client not initialized");
    }

    const channel = await discordClient.channels.fetch(validChannelId);

    if (!channel || !channel.isTextBased()) {
      throw new Error("Channel not found or is not a text channel");
    }

    const message = await (channel as TextChannel).messages.fetch(validMessageId);

    if (message.author.id !== discordClient.user?.id) {
      throw new Error("Can only edit messages sent by the bot");
    }

    await message.edit(validContent);

    return `✅ Message ${validMessageId} edited successfully in <#${validChannelId}>
New content: ${validContent}`;
  } catch (error) {
    logger.error("Error in edit_message:", error);
    return formatError(error);
  }
}

// === MCP SERVER SETUP ===

const server = new Server(
  {
    name: "discord",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define available tools
const TOOLS: Tool[] = [
  {
    name: "send_message",
    description: "Send a message to a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        channelId: {
          type: "string",
          description: "The ID of the channel to send the message to",
        },
        content: {
          type: "string",
          description: "The message content to send",
        },
      },
      required: ["channelId", "content"],
    },
  },
  {
    name: "get_channel",
    description: "Get information about a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        channelId: {
          type: "string",
          description: "The ID of the channel to get information about",
        },
      },
      required: ["channelId"],
    },
  },
  {
    name: "list_channels",
    description: "List all channels in a Discord guild/server",
    inputSchema: {
      type: "object",
      properties: {
        guildId: {
          type: "string",
          description: "The ID of the guild to list channels from",
        },
      },
      required: ["guildId"],
    },
  },
  {
    name: "get_messages",
    description: "Get recent messages from a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        channelId: {
          type: "string",
          description: "The ID of the channel to get messages from",
        },
        limit: {
          type: "string",
          description: "Number of messages to fetch (1-100, default: 10)",
        },
      },
      required: ["channelId"],
    },
  },
  {
    name: "create_channel",
    description: "Create a new channel in a Discord guild",
    inputSchema: {
      type: "object",
      properties: {
        guildId: {
          type: "string",
          description: "The ID of the guild to create the channel in",
        },
        channelName: {
          type: "string",
          description: "The name for the new channel",
        },
        channelType: {
          type: "string",
          description: "Channel type: text, voice, or category (default: text)",
        },
      },
      required: ["guildId", "channelName"],
    },
  },
  {
    name: "delete_message",
    description: "Delete a message from a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        channelId: {
          type: "string",
          description: "The ID of the channel containing the message",
        },
        messageId: {
          type: "string",
          description: "The ID of the message to delete",
        },
      },
      required: ["channelId", "messageId"],
    },
  },
  {
    name: "list_guilds",
    description: "List all guilds/servers the bot is a member of",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "edit_message",
    description: "Edit a message sent by the bot in a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        channelId: {
          type: "string",
          description: "The ID of the channel containing the message",
        },
        messageId: {
          type: "string",
          description: "The ID of the message to edit",
        },
        newContent: {
          type: "string",
          description: "The new content for the message",
        },
      },
      required: ["channelId", "messageId", "newContent"],
    },
  },
];

// Handle tool listing
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOLS };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "send_message": {
        const channelId = (args?.channelId as string) || "";
        const content = (args?.content as string) || "";
        return {
          content: [
            {
              type: "text",
              text: await sendMessage(channelId, content),
            },
          ],
        };
      }

      case "get_channel": {
        const channelId = (args?.channelId as string) || "";
        return {
          content: [
            {
              type: "text",
              text: await getChannel(channelId),
            },
          ],
        };
      }

      case "list_channels": {
        const guildId = (args?.guildId as string) || "";
        return {
          content: [
            {
              type: "text",
              text: await listChannels(guildId),
            },
          ],
        };
      }

      case "get_messages": {
        const channelId = (args?.channelId as string) || "";
        const limit = (args?.limit as string) || "10";
        return {
          content: [
            {
              type: "text",
              text: await getMessages(channelId, limit),
            },
          ],
        };
      }

      case "create_channel": {
        const guildId = (args?.guildId as string) || "";
        const channelName = (args?.channelName as string) || "";
        const channelType = (args?.channelType as string) || "text";
        return {
          content: [
            {
              type: "text",
              text: await createChannel(guildId, channelName, channelType),
            },
          ],
        };
      }

      case "delete_message": {
        const channelId = (args?.channelId as string) || "";
        const messageId = (args?.messageId as string) || "";
        return {
          content: [
            {
              type: "text",
              text: await deleteMessage(channelId, messageId),
            },
          ],
        };
      }

      case "list_guilds": {
        return {
          content: [
            {
              type: "text",
              text: await listGuilds(),
            },
          ],
        };
      }

      case "edit_message": {
        const channelId = (args?.channelId as string) || "";
        const messageId = (args?.messageId as string) || "";
        const newContent = (args?.newContent as string) || "";
        return {
          content: [
            {
              type: "text",
              text: await editMessage(channelId, messageId, newContent),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    logger.error(`Error executing tool ${name}:`, error);
    return {
      content: [
        {
          type: "text",
          text: formatError(error),
        },
      ],
      isError: true,
    };
  }
});

// === SERVER STARTUP ===

async function main() {
  logger.info("Starting Discord MCP server...");

  if (!DISCORD_BOT_TOKEN) {
    logger.warn("DISCORD_BOT_TOKEN not set - Discord client will be initialized on first use");
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info("Discord MCP server running on stdio");
}

main().catch((error) => {
  logger.error("Fatal error:", error);
  process.exit(1);
});
