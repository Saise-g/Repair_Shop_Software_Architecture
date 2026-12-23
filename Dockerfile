FROM node:20-alpine

WORKDIR /app

# Copia package files
COPY package*.json ./

# Installa dipendenze
RUN npm install

# Copia il resto del codice
COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
