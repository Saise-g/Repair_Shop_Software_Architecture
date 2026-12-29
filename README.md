# Sistema Gestionale Riparazioni

Gestionale web per un centro riparazioni (PC, smartphone, console, ecc.): check-in dei dispositivi, lavorazione in laboratorio e stampa dei documenti.

**Tecnologie:** React, Vite e Tailwind CSS (frontend) · Node.js, Express e Prisma (backend) · PostgreSQL (database)

## Setup con Docker (consigliato)

Serve solo [Docker](https://docs.docker.com/get-docker/) con Docker Compose, oltre a Git.

**1. Scarica il progetto**

```bash
git clone https://github.com/Saise-g/Repair_Shop_Software_Architecture.git
cd Repair_Shop_Software_Architecture
```

**2. Avvia i servizi**

```bash
docker compose up -d --build
```

**3. Prepara il database** (solo la prima volta)

```bash
docker compose exec backend npx prisma db push
docker compose exec backend npm run prisma:seed
```

**4. Apri** http://localhost:3000 e accedi come `admin` con la password stampata dal comando precedente.

## Setup senza Docker (sviluppo locale)

Servono Git, Node.js 20+ e PostgreSQL 15+.

**1. Scarica il progetto** (vedi il passo 1 qui sopra).

**2. Crea utente e database** da `psql`, come amministratore di PostgreSQL:

```sql
CREATE USER repair_user WITH PASSWORD 'repair_password';
CREATE DATABASE repair_shop OWNER repair_user;
```

In alternativa, se hai Docker solo per il database: `docker compose up -d postgres`.

**3. Avvia il backend**

```bash
cd server
npm install
cp .env.example .env
npx prisma db push
npm run prisma:seed
npm run dev
```

**4. Avvia il frontend** in un secondo terminale, dalla cartella principale:

```bash
npm install
npm run dev
```

**5. Apri** http://localhost:3000.

## Accesso da un altro computer della rete

La configurazione iniziale funziona solo con `localhost`. Se apri il sito tramite l'IP della macchina che lo ospita (es. `http://192.168.1.50:3000`) compare «Credenziali non valide», anche se sono corrette.

Nella cartella principale crea un file `.env` (o aggiungi la riga a quello esistente) con l'IP della macchina che ospita il sito:

```
HOST_IP=<IP_DELLA_MACCHINA>
```

Poi applica la modifica con `docker compose up -d` e ricarica la pagina con Ctrl+F5. Il file `.env` è ignorato da Git, quindi l'IP non viene pubblicato. Senza `HOST_IP` il sistema usa `localhost`.

- Da questo momento usa sempre l'indirizzo con l'IP, anche sulla macchina stessa.
- Prenota l'IP nel router, così non cambia.
- Controlla che nessun account usi password deboli: il sito è accessibile a tutta la rete.

## Account, badge e password

Su un database vuoto il seed crea solo l'account `admin` e **stampa una password casuale, una volta sola**. Gli altri account si creano dalla pagina **Account**.

- **Badge:** si stampa dal dettaglio dell'account. Il codice è casuale e il server ne conserva solo l'impronta: ristampando, il badge precedente smette di funzionare. Un badge smarrito si revoca dalla stessa scheda.
- **Password persa:** `docker compose exec backend npm run reset-password -- admin`
- Dopo 10 accessi falliti, i tentativi da quell'indirizzo sono bloccati per 5 minuti.

## Indirizzi

| Servizio | Indirizzo |
|---|---|
| Frontend | http://localhost:3000 |
| Backend (controllo) | http://localhost:4000/health |
| Database (controllo) | http://localhost:4000/db-test |
| PostgreSQL | `localhost:5432` |

## Postazioni e notifiche

Al primo accesso ogni browser chiede dove si trova: **Laboratorio**, **Front desk** o nessuna postazione. La scelta si può cambiare dal menu in alto e viene registrata nello storico dei ticket.

- Il laboratorio riceve un avviso per ogni nuovo check-in.
- Il front desk riceve un avviso quando un ticket diventa **Completato**.

Gli avvisi compaiono nella pagina entro circa 10 secondi, se il sito è aperto con l'accesso effettuato. Le notifiche di sistema del browser richiedono HTTPS o `localhost`: con `http://<IP>` si vedono solo gli avvisi nella pagina.

Dopo aver aggiornato un'installazione esistente, esegui `docker compose exec backend npx prisma db push`.

## Preventivi e prezziario

L'amministratore inserisce le voci in **Impostazioni → Prezziario**. Al check-in si scelgono le voci (o si scrive l'importo a mano) e il preventivo iniziale compare sul modulo da firmare. Il preventivo è indicativo. Se si inserisce un costo di diagnosi, il modulo aggiunge la clausola che obbliga il cliente a pagare solo quello, con una firma dedicata.

### Disconnessione automatica

In Laboratorio e Front desk la sessione si chiude dopo 30 secondi di inattività; gli avvisi continuano ad arrivare nella schermata di accesso. Con «Nessuna postazione» l'accesso resta memorizzato per 30 giorni, a partire dal primo login successivo alla scelta.

## Flusso di lavoro

- **Dashboard:** dispositivi ancora in negozio, dal più vecchio; le urgenze in cima.
- **Consegna:** è separata dallo stato. I ticket consegnati passano nella pagina **Storico**.
- **Rientro:** nel check-in si inserisce il numero del vecchio ticket e se ne apre uno nuovo collegato.

## Cancellazione automatica dei dati

Ogni notte alle 3:00 (ora del server; in Docker di norma UTC) il backend **elimina definitivamente i ticket creati da più di due anni**, in qualsiasi stato, con note, storico e file allegati. I clienti restano. Se ti serve conservare lo storico, fai un backup.

## Comandi utili

```bash
docker compose logs -f backend   # log del backend
docker compose down              # ferma tutto (i dati restano)
docker compose down -v           # ferma tutto e CANCELLA il database
```

Per esplorare i dati: `cd server && npx prisma studio` (richiede il setup locale).

## Problemi comuni

- **Porta già in uso (3000, 4000 o 5432):** chiudi il programma che la occupa. Spesso sulla 5432 c'è un PostgreSQL già installato.
- **Errore `migrate` su database vuoto:** usa `npx prisma db push`. Le migrazioni presenti nella repo non includono quella iniziale.
- **Il login non funziona:** controlla di aver eseguito il seed (passo del database).

## Prima di andare in produzione

La configurazione attuale è pensata per lo sviluppo. Usa HTTPS (senza, password e badge viaggiano in chiaro sulla rete), cambia la password del database e configura i backup di database e `server/uploads`.

## Licenza

GNU GPL v3, vedi [LICENSE](LICENSE).
