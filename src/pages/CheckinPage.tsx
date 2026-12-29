import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { customersApi, categoriesApi, ticketsApi, settingsApi } from '../services/api';
import TechnicianSelect from '../components/TechnicianSelect';
import { euro } from '../constants/money';
import type { Customer, Category, PriceItem } from '../types';

export default function CheckinPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);

  // Form cliente
  const [customerName, setCustomerName] = useState('');
  const [customerSurname, setCustomerSurname] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');

  // Form dispositivo
  const [selectedCategory, setSelectedCategory] = useState('');
  const [deviceDescription, setDeviceDescription] = useState('');
  const [issueDescription, setIssueDescription] = useState('');

  // Preventivo iniziale
  const [priceList, setPriceList] = useState<PriceItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [quote, setQuote] = useState('');
  const quoteCents = Math.round(Number(quote) * 100);
  // Riparazioni concluse dello stesso cliente, da collegare
  const [history, setHistory] = useState<any[]>([]);
  const [previousId, setPreviousId] = useState('');
  // Collegamento scelto inserendo il numero del ticket
  const returning = useRef('');
  const [returnNumber, setReturnNumber] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  useEffect(() => {
    setPreviousId(returning.current);
    setHistory([]);
    if (!selectedCustomer) return;
    let stale = false;
    customersApi.getById(selectedCustomer.id).then((c: any) => {
      if (!stale) setHistory((c.tickets ?? []).filter((t: any) => t.id === returning.current || t.deliveredAt || ['COMPLETED', 'CANCELLED'].includes(t.status)));
    }).catch(() => {});
    return () => { stale = true; };
  }, [selectedCustomer]);

  const [urgent, setUrgent] = useState(false);
  const [pickupDate, setPickupDate] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const diagnosisCents = Math.round(Number(diagnosis) * 100);
  const quoteValid = quote !== '' && quoteCents >= 0 && diagnosisCents >= 0;

  // Selezionando le voci il totale si aggiorna; resta modificabile a mano
  const toggleItem = (id: string) => {
    const next = selectedItems.includes(id) ? selectedItems.filter((x) => x !== id) : [...selectedItems, id];
    setSelectedItems(next);
    setQuote((priceList.filter((p) => next.includes(p.id)).reduce((sum, p) => sum + p.cents, 0) / 100).toFixed(2));
  };

  useEffect(() => {
    settingsApi.get().then((s) => setPriceList(s.priceList ?? [])).catch(() => {});
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [customersData, categoriesData] = await Promise.all([
        customersApi.getAll(),
        categoriesApi.getAll(),
      ]);
      setCustomers(customersData);
      setCategories(categoriesData);
    } catch (error) {
      console.error('Errore caricamento dati:', error);
    }
  };

  const filteredCustomers = customers.filter(c =>
    `${c.name} ${c.surname} ${c.phone} ${c.email || ''}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  const handleCreateCustomer = async () => {
    setLoading(true);
    try {
      const newCustomer = await customersApi.create({
        name: customerName,
        surname: customerSurname,
        phone: customerPhone,
        email: customerEmail || null,
      });
      returning.current = '';
      setSelectedCustomer(newCustomer);
      setStep(2);
    } catch (error) {
      console.error('Errore creazione cliente:', error);
      alert('Errore durante la creazione del cliente');
    } finally {
      setLoading(false);
    }
  };

  // Rientro: cliente, categoria e dispositivo arrivano dal ticket precedente
  const handleReturn = async () => {
    const number = returnNumber.trim().replace("'", '-');
    if (!number) return;
    try {
      const old = await ticketsApi.byNumber(number);
      if (!old.deliveredAt && !['COMPLETED', 'CANCELLED'].includes(old.status)
        && !window.confirm('Questo ticket risulta ancora aperto. Crearne comunque uno nuovo?')) return;
      returning.current = old.id;
      setSelectedCategory(old.categoryId);
      setDeviceDescription(old.deviceDescription);
      setSelectedCustomer(old.customer);
      setStep(2);
    } catch (error: any) {
      alert(error.response?.status === 404 ? 'Nessun ticket con questo numero' : 'Ricerca non riuscita');
    }
  };

  const handleSelectCustomer = (customer: Customer) => {
    returning.current = '';
    setSelectedCustomer(customer);
    setStep(2);
  };

  const handleSubmitTicket = async () => {
    if (!selectedCustomer || !selectedCategory || !deviceDescription || !issueDescription || !quoteValid) {
      alert('Compila tutti i campi obbligatori');
      return;
    }

    setLoading(true);
    try {
      const ticket = await ticketsApi.create({
        customerId: selectedCustomer.id,
        categoryId: selectedCategory,
        deviceDescription,
        issueDescription,
        previousTicketId: previousId || undefined,
        assignedToId: technicianId || undefined,
        urgent,
        pickupDate: pickupDate || undefined,
        quoteCents,
        diagnosisCents: diagnosisCents || null,
        quoteItemIds: selectedItems,
      });
      
      alert(`Ticket creato con successo!\nNumero: ${ticket.ticketNumber}`);
      navigate(`/lab/${ticket.id}`, { state: { print: true } });
    } catch (error) {
      console.error('Errore creazione ticket:', error);
      alert('Errore durante la creazione del ticket');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Check-in Dispositivo</h1>
        <p className="text-gray-600 mt-1">Registra un nuovo ticket di riparazione</p>
      </div>

      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-center">
          <div className={`flex items-center ${step >= 1 ? 'text-blue-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              step >= 1 ? 'bg-blue-600 text-white' : 'bg-gray-200'
            }`}>
              1
            </div>
            <span className="ml-2 font-medium">Cliente</span>
          </div>
          <div className="w-16 h-0.5 bg-gray-300 mx-4"></div>
          <div className={`flex items-center ${step >= 2 ? 'text-blue-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              step >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-200'
            }`}>
              2
            </div>
            <span className="ml-2 font-medium">Dispositivo</span>
          </div>
        </div>
      </div>

      {/* Step 1: Cliente */}
      {step === 1 && (
        <div className="bg-white rounded-lg shadow p-6 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4 xl:col-span-2">Seleziona o Registra Cliente</h2>
          
          {/* Rientro di una riparazione */}
          <div className="mb-6 rounded-md border border-amber-200 bg-amber-50 p-4 xl:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">Rientro di una riparazione: inserisci o scansiona il numero del ticket</label>
            <div className="flex gap-2">
              <input value={returnNumber} onChange={(e) => setReturnNumber(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleReturn(); }}
                placeholder="20260101-001" className="w-64 rounded-md border border-gray-300 bg-white px-3 py-2" />
              <button type="button" onClick={() => void handleReturn()} className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700">Apri rientro</button>
            </div>
          </div>

          {/* Ricerca cliente esistente */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Cerca cliente esistente
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nome, cognome, telefono o email..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            
            {searchQuery && (
              <div className="mt-2 max-h-48 overflow-y-auto border border-gray-200 rounded-md">
                {filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    onClick={() => handleSelectCustomer(customer)}
                    className="p-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                  >
                    <div className="font-medium text-gray-900">
                      {customer.name} {customer.surname}
                    </div>
                    <div className="text-sm text-gray-500">
                      {customer.phone} {customer.email && `• ${customer.email}`}
                    </div>
                  </div>
                ))}
                {filteredCustomers.length === 0 && (
                  <div className="p-3 text-gray-500 text-center">
                    Nessun cliente trovato
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-gray-200 pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Oppure registra nuovo cliente</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome *
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cognome *
                </label>
                <input
                  type="text"
                  value={customerSurname}
                  onChange={(e) => setCustomerSurname(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Telefono *
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <button
              onClick={handleCreateCustomer}
              disabled={loading || !customerName || !customerSurname || !customerPhone}
              className="mt-6 w-full py-2 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Creazione...' : 'Continua'}
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Dispositivo */}
      {step === 2 && selectedCustomer && (
        <div className="bg-white rounded-lg shadow p-6">
          <div className="mb-4 p-4 bg-blue-50 rounded-md">
            <div className="text-sm text-blue-800">
              <strong>Cliente:</strong> {selectedCustomer.name} {selectedCustomer.surname}
            </div>
            <div className="text-sm text-blue-600">
              {selectedCustomer.phone} {selectedCustomer.email && `• ${selectedCustomer.email}`}
            </div>
          </div>

          <h2 className="text-xl font-semibold text-gray-900 mb-4">Dati Dispositivo</h2>
          
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
            <div className="xl:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Categoria *
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Seleziona categoria...</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descrizione Dispositivo *
              </label>
              <textarea
                value={deviceDescription}
                onChange={(e) => setDeviceDescription(e.target.value)}
                rows={3}
                placeholder="Marca, modello, colore, specifiche..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descrizione Problema *
              </label>
              <textarea
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                rows={4}
                placeholder="Descrivi il problema segnalato dal cliente..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            {history.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Stesso dispositivo di una riparazione precedente?</label>
                <select value={previousId} onChange={(e) => setPreviousId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md">
                  <option value="">No, nessun collegamento</option>
                  {history.map((t) => <option key={t.id} value={t.id}>#{t.ticketNumber} · {t.deviceDescription}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Data di ritiro prevista (facoltativa)</label>
              <input type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md" />
              <label className="mt-2 flex items-center gap-2 text-sm font-semibold text-red-700">
                <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
                Lavorazione urgente
              </label>
            </div>

            <label className="block text-sm font-medium text-gray-700">
              Tecnico assegnato
              <TechnicianSelect value={technicianId} onChange={setTechnicianId} />
            </label>

            <fieldset>
              <legend className="block text-sm font-medium text-gray-700 mb-1">Prezziario</legend>
              {priceList.length === 0 && <p className="text-sm text-gray-500">Nessuna voce: l'amministratore può aggiungerle in Impostazioni.</p>}
              {priceList.map((p) => (
                <label key={p.id} className="flex items-center gap-2 py-1 text-sm">
                  <input type="checkbox" checked={selectedItems.includes(p.id)} onChange={() => toggleItem(p.id)} />
                  <span className="flex-1">{p.name}</span>
                  <span className="tabular-nums">{euro(p.cents)}</span>
                </label>
              ))}
            </fieldset>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Preventivo iniziale (EUR) *</label>
              <input type="number" min={0} step="0.01" value={quote} onChange={(e) => setQuote(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <p className="mt-1 text-xs text-gray-500">Importo indicativo: può variare.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Costo di diagnosi (EUR, facoltativo)</label>
              <input type="number" min={0} step="0.01" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <p className="mt-1 text-xs text-gray-500">Se inserito, il cliente si impegna a pagarlo anche se non procede con la riparazione.</p>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setStep(1)}
              className="flex-1 py-2 px-4 bg-gray-200 text-gray-700 font-medium rounded-md hover:bg-gray-300 transition-colors"
            >
              Indietro
            </button>
            <button
              onClick={handleSubmitTicket}
              disabled={loading || !selectedCategory || !deviceDescription || !issueDescription || !quoteValid}
              className="flex-1 py-2 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Creazione...' : 'Crea Ticket'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
