FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
RUN apk add --no-cache \
  font-noto \
  font-noto-devanagari \
  font-noto-tamil \
  font-noto-kannada \
  font-noto-telugu \
  font-noto-bengali \
  font-noto-malayalam \
  font-noto-gujarati \
  font-noto-gurmukhi \
  font-noto-oriya \
  font-noto-arabic || true
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
COPY server.js ./
COPY src/utils/letterGrounding.js src/utils/pdfGenerator.js ./src/utils/
EXPOSE 3000
USER node
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
