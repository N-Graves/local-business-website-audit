FROM apify/actor-node:22
COPY package*.json ./
RUN npm ci --omit=dev --omit=optional && rm -rf ~/.npm
COPY . ./
CMD ["node", "src/main.js"]
