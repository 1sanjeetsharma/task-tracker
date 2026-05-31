# Step 1: Start from the official Node.js image
FROM node:20-alpine

# Step 2: Set the working directory inside the container
WORKDIR /app

# Step 3: Copy package files first (so Docker caches this layer)
COPY package*.json ./

# Step 4: Install dependencies
RUN npm install

# Step 5: Copy the rest of your code
COPY . .

# Step 6: Expose the port your app runs on
EXPOSE 3000

# Step 7: Command to start the app
CMD ["node", "src/index.js"]