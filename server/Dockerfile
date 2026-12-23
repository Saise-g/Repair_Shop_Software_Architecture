FROM node:20-alpine
RUN apk add --no-cache openssl

WORKDIR /app

# Copia package files
COPY package*.json ./
COPY prisma ./prisma/

# Installa dipendenze
RUN npm install

# Genera Prisma Client
RUN npx prisma generate

# Copia il resto del codice
COPY . .

# Build TypeScript
RUN npm run build

EXPOSE 4000

CMD ["npm", "run", "dev"]
