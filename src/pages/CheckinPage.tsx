import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { customersApi, categoriesApi, ticketsApi } from '../services/api';
import type { Customer, Category } from '../types';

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

  useEffect(() => {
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
      setSelectedCustomer(newCustomer);
      setStep(2);
    } catch (error) {
      console.error('Errore creazione cliente:', error);
      alert('Errore durante la creazione del cliente');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setStep(2);
  };

  const handleSubmitTicket = async () => {
    if (!selectedCustomer || !selectedCategory || !deviceDescription || !issueDescription) {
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
      });
      
      alert(`Ticket creato con successo!\nNumero: ${ticket.ticketNumber}`);
      navigate(`/lab/${ticket.id}`);
    } catch (error) {
      console.error('Errore creazione ticket:', error);
      alert('Errore durante la creazione del ticket');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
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
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Seleziona o Registra Cliente</h2>
          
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

          <div className="border-t border-gray-200 pt-6">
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
          
          <div className="space-y-4">
            <div>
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
              disabled={loading || !selectedCategory || !deviceDescription || !issueDescription}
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
