# Sistema Gestionale Riparazioni

Sistema web per la gestione di un centro riparazioni (PC, smartphone, console, ecc.)

## 🏗️ Architettura

- **Frontend**: React + TypeScript + Vite + Tailwind CSS
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Deployment**: Docker Compose

## 📋 Funzionalità

### Modulo Check-in
- Registrazione nuovo cliente o selezione da lista
- Inserimento dati dispositivo (categoria, descrizione, problema)
- Generazione numero ticket univoco
- Stampa modulo firma cliente + informativa GDPR

### Modulo Lab
- Tracking stato riparazione (coda, in lavorazione, sospeso, attesa pezzi, completato, attesa approvazione)
- Note interne (visibili solo ai tecnici)
- Note per cliente (visibili al cliente)
- Stampa modulo check-out con firma

### Autenticazione
- Login con username/password
- Login con scansione barcode
- Ruoli: Admin, Receptionist, Technician
- Sessioni con timeout automatico

### Gestione
- Gestione categorie dispositivo
- Gestione utenti/operatori
- Lista clienti
- Storico ticket

## 🚀 Setup e Avvio

### Prerequisiti
- Docker e Docker Compose installati
- Node.js 20+ (per sviluppo locale senza Docker)

### Avvio con Docker (Consigliato)

```bash
# Build e avvio di tutti i servizi
docker-compose up --build

# Il sistema sarà disponibile a:
# - Frontend: http://localhost:3000
# - Backend API: http://localhost:4000
# - Database: localhost:5432
```

### Sviluppo Locale (senza Docker)

```bash
# 1. Avvia PostgreSQL (docker-compose solo per il db)
docker-compose up -d postgres

# 2. Backend
cd server
npm install
npx prisma migrate dev
npm run dev

# 3. Frontend (in un altro terminale)
npm install
npm run dev
```

### Primo Setup Database

```bash
cd server

# Crea le tabelle nel database
npx prisma migrate dev --name init

# (Opzionale) Apri Prisma Studio per vedere i dati
npx prisma studio
```

## 📊 Struttura Database

### Tabelle Principali

- **users**: Operatori (admin, receptionist, technician)
- **customers**: Clienti
- **categories**: Categorie dispositivo
- **tickets**: Ticket di riparazione
- **ticket_notes**: Note (interne e per cliente)
- **ticket_status_changes**: Storico cambiamenti stato

### Stati Ticket

- `QUEUE`: In coda
- `IN_PROGRESS`: In lavorazione
- `SUSPENDED`: Sospeso
- `WAITING_PARTS`: In attesa di pezzi di ricambio
- `COMPLETED`: Completato
- `WAITING_APPROVAL`: In attesa di approvazione cliente
- `DELIVERED`: Consegnato al cliente

## 🔐 Sicurezza

- Password hash con bcrypt
- JWT per autenticazione
- Sessioni con timeout
- Barcode univoci per ogni operatore
- CORS configurato per il frontend

## 📝 Note di Sviluppo

- Interfaccia completamente in italiano
- UI pulita e minimale
- Stampa documenti con CSS @media print
- Barcode generati con JsBarcode
- Nessuna dipendenza da servizi esterni

## 🧪 Testing

```bash
# Test connessione database
curl http://localhost:4000/health
curl http://localhost:4000/db-test

# Apri Prisma Studio per gestire i dati
cd server && npx prisma studio
```

## 📦 Comandi Utili

```bash
# Docker
docker-compose up -d          # Avvia in background
docker-compose down           # Ferma tutto
docker-compose logs -f        # Vedi log in tempo reale
docker-compose restart        # Riavvia i servizi

# Database
npx prisma studio             # UI per gestire i dati
npx prisma migrate dev        # Applica modifiche schema
npx prisma db seed            # Inserisci dati di test

# Backend
npm run dev                   # Avvia server in development
npm run build                 # Build per produzione

# Frontend
npm run dev                   # Avvia frontend in development
npm run build                 # Build per produzione
```

## 👥 Utenti di Default

Dopo il setup iniziale, crea il primo utente admin tramite Prisma Studio o API.

## 📄 Licenza

Proprietario - Centro Riparazioni
