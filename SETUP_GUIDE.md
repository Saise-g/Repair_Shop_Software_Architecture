# Guida Setup e Testing

## 🚀 Setup Rapido con Docker

### 1. Avvia tutto con Docker Compose

```bash
# Dalla root del progetto
docker-compose up --build
```

Questo avvierà:
- **PostgreSQL** sulla porta 5432
- **Backend API** sulla porta 4000
- **Frontend** sulla porta 3000

### 2. Inizializza il Database

In un altro terminale:

```bash
# Entra nel container del backend
docker-compose exec backend sh

# Esegui le migrazioni
npx prisma migrate dev --name init

# Inserisci i dati di test (utenti + categorie)
npm run prisma:seed

# Esci
exit
```

### 3. Accedi al sistema

Apri il browser su **http://localhost:3000**

**Credenziali di test:**
| Ruolo | Username | Password | Barcode |
|-------|----------|----------|---------|
| Admin | admin | admin123 | ADMIN001 |
| Receptionist | receptionist | reception123 | REC001 |
| Technician | technician | tech123 | TECH001 |

---

## 🛠️ Setup per Sviluppo Locale (senza Docker)

### Prerequisiti
- Node.js 20+
- PostgreSQL 15+ (installato localmente)
- npm

### 1. Avvia PostgreSQL

```bash
# Crea il database
createdb repair_shop

# Oppure usa psql
psql -U postgres
CREATE DATABASE repair_shop;
```

### 2. Configura Backend

```bash
cd server

# Installa dipendenze
npm install

# Configura variabili d'ambiente
cp .env.example .env
# Modifica .env con i tuoi settings locali

# Esegui migrazioni
npx prisma migrate dev --name init

# Inserisci dati di test
npm run prisma:seed

# Avvia il server
npm run dev
```

### 3. Configura Frontend

```bash
# Dalla root del progetto
npm install
npm run dev
```

---

## 🧪 Testing Manuale

### Test 1: Login
1. Vai su http://localhost:3000
2. Prova il login con username/password (admin / admin123)
3. Prova il login con barcode (digita ADMIN001 nel campo barcode)
4. Verifica che il redirect alla dashboard funzioni

### Test 2: Check-in
1. Login come receptionist
2. Clicca "Nuovo Check-in"
3. Crea un nuovo cliente (es: Mario Verdi, 3331234567, mario@email.com)
4. Seleziona categoria "Smartphone"
5. Inserisci descrizione dispositivo: "iPhone 13, nero, 128GB"
6. Inserisci problema: "Schermo rotto, non risponde al touch"
7. Crea il ticket
8. Verifica che il numero ticket sia generato (formato: AAAAMMGG-001)

### Test 3: Lab - Gestione Ticket
1. Login come technician
2. Dalla dashboard, clicca sul ticket appena creato
3. Cambia stato a "In Lavorazione"
4. Aggiungi una nota interna: "Display originale necessario, ordinare dal fornitore"
5. Aggiungi una nota per il cliente: "Tempi di riparazione: 3-5 giorni lavorativi"
6. Cambia stato a "Attesa Pezzi"
7. Verifica che lo storico sia tracciato

### Test 4: Completamento
1. Come technician, cambia stato a "Completato"
2. Aggiungi nota: "Display sostituito, testato e funzionante"
3. Cambia stato a "Attesa Approvazione"
4. Stampa il documento (Ctrl+P) - verifica che appaia correttamente

### Test 5: Ricerca Cliente
1. Torna alla pagina Check-in
2. Inizia a digitare "Verdi" nella ricerca
3. Verifica che il cliente creato appaia nei risultati
4. Selezionalo per riutilizzarlo

---

## 📊 Prisma Studio (Gestione Database Visuale)

Per gestire i dati direttamente nel database:

```bash
cd server
npx prisma studio
```

Si aprirà un'interfaccia web su http://localhost:5555 dove puoi:
- Vedere tutte le tabelle
- Modificare i dati
- Creare nuovi record
- Esplorare le relazioni

---

## 🔍 Verifica API

Puoi testare le API direttamente:

```bash
# Health check
curl http://localhost:4000/health

# Test database
curl http://localhost:4000/db-test

# Login (riceverai un token JWT)
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Usa il token per le richieste
curl http://localhost:4000/api/customers \
  -H "Authorization: Bearer IL_TUO_TOKEN_QUI"
```

---

## 📋 Struttura Progetto

```
repair-shop/
├── docker-compose.yml          # Orchestratore Docker
├── Dockerfile                  # Dockerfile frontend
├── package.json                # Dipendenze frontend
├── src/                        # Frontend React
│   ├── App.tsx                 # Router e layout
│   ├── pages/
│   │   ├── LoginPage.tsx       # Login
│   │   ├── DashboardPage.tsx   # Dashboard
│   │   ├── CheckinPage.tsx     # Check-in dispositivo
│   │   └── LabPage.tsx         # Gestione laboratorio
│   ├── services/
│   │   └── api.ts              # Chiamate API
│   └── types/
│       └── index.ts            # Tipi TypeScript
├── server/                     # Backend Express
│   ├── prisma/
│   │   ├── schema.prisma       # Schema database
│   │   └── seed.ts             # Dati iniziali
│   └── src/
│       ├── index.ts            # Entry point
│       ├── middleware/
│       │   └── auth.ts         # Autenticazione JWT
│       └── routes/
│           ├── auth.ts         # Login/logout
│           ├── customers.ts    # Gestione clienti
│           ├── categories.ts   # Categorie dispositivo
│           ├── tickets.ts      # Ticket riparazioni
│           └── users.ts        # Gestione utenti
└── README.md
```

---

## 🐛 Troubleshooting

### Il database non si connette
```bash
# Verifica che PostgreSQL sia in esecuzione
docker-compose ps

# Riavvia il database
docker-compose restart postgres

# Verifica i log
docker-compose logs postgres
```

### Il backend non parte
```bash
# Verifica che le migrazioni siano state fatte
docker-compose exec backend npx prisma migrate status

# Se necessario, resetta il database
docker-compose exec backend npx prisma migrate reset
```

### Il frontend non si connette al backend
- Verifica che il file `.env` contenga `VITE_API_URL=http://localhost:4000`
- Verifica che il backend sia in esecuzione sulla porta 4000
- Controlla la console del browser per errori CORS

---

## 🔒 Sicurezza (per produzione)

Prima di andare in produzione:
1. Cambia `JWT_SECRET` in una stringa casuale lunga
2. Cambia le password di default
3. Configura HTTPS
4. Imposta `NODE_ENV=production`
5. Configura backup automatici del database
