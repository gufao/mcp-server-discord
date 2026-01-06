# Use Node.js LTS image
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./
COPY tsconfig.json ./

# Install ALL dependencies (including devDependencies for build)
RUN npm ci

# Copy TypeScript source
COPY src/ ./src/

# Build TypeScript
RUN npm run build

# Remove devDependencies to reduce image size
RUN npm prune --production

# Set Node environment
ENV NODE_ENV=production

# The node:20-slim image already has a 'node' user, use it
RUN chown -R node:node /app

# Switch to non-root user
USER node

# Run the server
CMD ["node", "dist/index.js"]
