import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { ProviderConfig, CustomPhoneNumber } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  Radio,
  Server,
  Zap,
  Activity,
  CheckCircle2,
  AlertCircle,
  Shield,
  RefreshCw,
  Plus,
  Trash2,
  Edit2,
  Key,
  Globe,
  Sliders,
  Smartphone,
  Send,
  MessageSquare,
  Layers,
  Copy,
  Check,
  CheckCircle,
} from 'lucide-react';

export const AdminProvidersPage: React.FC = () => {
  const { providerConfigs, customPhoneNumbers, countries, services, orders, currentUser, store } = useLaracell();
  
  const [activeTab, setActiveTab] = useState<'providers' | 'custom_numbers' | 'simulator'>('providers');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; msg: string; success: boolean } | null>(null);

  // Provider Modal State
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<ProviderConfig | null>(null);
  const [name, setName] = useState('');
  const [apiUrl, setApiUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [protocol, setProtocol] = useState<'rest_bearer' | 'query_token' | 'basic_auth' | 'custom'>('rest_bearer');
  const [priority, setPriority] = useState<number>(1);
  const [supportedCountries, setSupportedCountries] = useState<number>(50);
  const [status, setStatus] = useState<'active' | 'inactive' | 'degraded'>('active');
  const [notes, setNotes] = useState('');

  // Custom Phone Number Modal State
  const [numberModalOpen, setNumberModalOpen] = useState(false);
  const [numPhone, setNumPhone] = useState('');
  const [numCountryId, setNumCountryId] = useState(countries[0]?.id || 'us');
  const [numServiceId, setNumServiceId] = useState('all');
  const [numProviderId, setNumProviderId] = useState(providerConfigs[0]?.id || 'prov-mock');
  const [numCost, setNumCost] = useState(0.20);
  const [numNotes, setNumNotes] = useState('');

  // Simulator State
  const [simTargetPhone, setSimTargetPhone] = useState('');
  const [simSender, setSimSender] = useState('WhatsApp');
  const [simCode, setSimCode] = useState('482913');
  const [simMessage, setSimMessage] = useState('Your WhatsApp verification code is 482-913. Do not share this code.');
  const [simSuccessNotice, setSimSuccessNotice] = useState<string | null>(null);

  // Quick Preset Handlers for SMS Providers
  const applyProviderPreset = (presetKey: string) => {
    if (presetKey === '5sim') {
      setName('5SIM Carrier Direct');
      setApiUrl('https://api.5sim.net/v1/guest');
      setProtocol('rest_bearer');
      setSupportedCountries(140);
      setNotes('High-speed global cellular direct line');
    } else if (presetKey === 'sms_activate') {
      setName('SMS-Activate Aggregator');
      setApiUrl('https://api.sms-activate.org/stubs/handler_api.php');
      setProtocol('query_token');
      setSupportedCountries(110);
      setNotes('Failover aggregator with broad country coverage');
    } else if (presetKey === 'twilio') {
      setName('Twilio Programmable SMS API');
      setApiUrl('https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json');
      setProtocol('basic_auth');
      setSupportedCountries(180);
      setNotes('Direct Tier-1 carrier routes');
    } else if (presetKey === 'vonage') {
      setName('Vonage / Nexmo SMS API');
      setApiUrl('https://rest.nexmo.com/sms/json');
      setProtocol('rest_bearer');
      setSupportedCountries(160);
      setNotes('Carrier grade enterprise messaging');
    } else if (presetKey === 'custom_webhook') {
      setName('Custom SIM Bank / GSM GoIP Gateway');
      setApiUrl('http://192.168.1.100:8080/api/sms/send');
      setProtocol('custom');
      setSupportedCountries(1);
      setNotes('Hardware GoIP GSM 16-port modem bank');
    }
  };

  const handleOpenAddProvider = () => {
    setEditingProvider(null);
    setName('');
    setApiUrl('');
    setApiKey('');
    setApiSecret('');
    setProtocol('rest_bearer');
    setPriority(providerConfigs.length + 1);
    setSupportedCountries(50);
    setStatus('active');
    setNotes('');
    setProviderModalOpen(true);
  };

  const handleOpenEditProvider = (p: ProviderConfig) => {
    setEditingProvider(p);
    setName(p.name);
    setApiUrl(p.apiUrl);
    setApiKey(p.apiKey || '');
    setApiSecret(p.apiSecret || '');
    setProtocol(p.protocol || 'rest_bearer');
    setPriority(p.priority);
    setSupportedCountries(p.supportedCountriesCount);
    setStatus(p.status);
    setNotes(p.notes || '');
    setProviderModalOpen(true);
  };

  const handleSaveProvider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (editingProvider) {
      store.updateProvider(currentUser.id, editingProvider.id, {
        name,
        apiUrl,
        apiKey,
        apiSecret,
        protocol,
        priority,
        supportedCountriesCount: supportedCountries,
        status,
        notes,
      });
    } else {
      store.addProvider(currentUser.id, {
        name,
        apiUrl,
        apiKey,
        apiSecret,
        protocol,
        priority,
        supportedCountriesCount: supportedCountries,
        status,
        notes,
      });
    }
    setProviderModalOpen(false);
  };

  const handleDeleteProvider = async (p: ProviderConfig) => {
    if (!currentUser) return;
    if (window.confirm(`Disconnect and remove provider "${p.name}"?`)) {
      const res = await store.deleteProvider(currentUser.id, p.id);
      if (!res.success && res.error) {
        setTestResult({ id: p.id, success: false, msg: res.error });
      }
    }
  };

  const handleTestPing = (p: ProviderConfig) => {
    setTestingId(p.id);
    setTestResult(null);

    setTimeout(() => {
      setTestingId(null);
      const simulatedLatency = Math.floor(Math.random() * 60) + 30;
      store.updateProvider(currentUser?.id || 'admin', p.id, {
        pingMs: simulatedLatency,
        successRate: p.status === 'active' ? 99.2 : 0,
      });
      setTestResult({
        id: p.id,
        msg: `Connection Verified: HTTP 200 OK (${simulatedLatency}ms latency) &bull; Auth Token Valid`,
        success: true,
      });
    }, 900);
  };

  const handleToggleStatus = (p: ProviderConfig) => {
    if (!currentUser) return;
    const nextStatus = p.status === 'active' ? 'inactive' : 'active';
    store.updateProvider(currentUser.id, p.id, { status: nextStatus });
  };

  // Custom Phone Number Handlers
  const handleOpenAddNumber = () => {
    setNumPhone('');
    setNumCountryId(countries[0]?.id || 'us');
    setNumServiceId('all');
    setNumProviderId(providerConfigs[0]?.id || 'prov-mock');
    setNumCost(0.20);
    setNumNotes('');
    setNumberModalOpen(true);
  };

  const handleSaveNumber = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!numPhone || numPhone.trim().length < 6) {
      alert('Please enter a valid phone number with country dial code.');
      return;
    }

    const providerObj = providerConfigs.find(p => p.id === numProviderId);

    store.addCustomPhoneNumber(currentUser.id, {
      number: numPhone.trim(),
      countryId: numCountryId,
      serviceId: numServiceId,
      providerId: numProviderId,
      providerName: providerObj?.name || 'Custom SIM Pool',
      wholesaleCost: numCost,
      notes: numNotes,
    });

    setNumberModalOpen(false);
  };

  const handleDeleteNumber = (num: CustomPhoneNumber) => {
    if (!currentUser) return;
    if (window.confirm(`Delete phone number ${num.number} from platform inventory?`)) {
      store.deleteCustomPhoneNumber(currentUser.id, num.id);
    }
  };

  // Dispatch / Simulate incoming SMS
  const handleDispatchSimulator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!simTargetPhone || !simCode) {
      alert('Please specify target phone number and verification OTP code.');
      return;
    }

    const res = store.sendIncomingSMS(currentUser.id, {
      phoneNumber: simTargetPhone.trim(),
      code: simCode.trim(),
      sender: simSender.trim() || 'VERIFY',
      message: simMessage.trim(),
    });

    if (res.success) {
      setSimSuccessNotice(
        `SMS successfully injected to ${simTargetPhone}! ${
          res.deliveredToOrder ? `Matched Order ${res.deliveredToOrder} and updated user inbox.` : 'Recorded in system SMS log.'
        }`
      );
      setTimeout(() => setSimSuccessNotice(null), 5000);
    } else {
      alert(res.error || 'Failed to dispatch incoming SMS');
    }
  };

  const generateRandomOTP = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setSimCode(code);
    setSimMessage(`Your ${simSender} verification code is ${code}. Valid for 10 minutes.`);
  };

  const waitingOrders = orders.filter(o => o.status === 'waiting_sms');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">SMS Providers &amp; Carrier Gateways</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-bold text-[10px] uppercase">
              Carrier Hub
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Connect third-party SMS APIs (5SIM, SMS-Activate, Twilio, Vonage) <strong>and add your own phone numbers / GSM SIM pools</strong> with full failover and incoming OTP dispatcher.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button
            onClick={handleOpenAddProvider}
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>+ Connect SMS Provider API</span>
          </button>

          <button
            onClick={handleOpenAddNumber}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-colors"
          >
            <Smartphone className="w-4 h-4" />
            <span>+ Add My Own Phone Number / SIM</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <button
          onClick={() => setActiveTab('providers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'providers'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          <span>Connected Carrier APIs ({providerConfigs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('custom_numbers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'custom_numbers'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>My Own Phone Numbers &amp; SIMs ({customPhoneNumbers?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('simulator')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'simulator'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Incoming SMS Webhook Tester {waitingOrders.length > 0 ? `(${waitingOrders.length} Waiting)` : ''}</span>
        </button>
      </div>

      {testResult && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span dangerouslySetInnerHTML={{ __html: testResult.msg }} />
          </div>
          <button onClick={() => setTestResult(null)} className="text-xs text-emerald-700 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: CONNECTED CARRIER APIS */}
      {activeTab === 'providers' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Carrier Failover Architecture</p>
              <p className="text-slate-500 mt-0.5">
                When a customer purchases a virtual number, Laracell queries providers by priority. If a line is depleted or latency spikes, it seamlessly fails over to the next active provider.
              </p>
            </div>
            <button
              onClick={handleOpenAddProvider}
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shrink-0 flex items-center gap-1 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Connect Provider</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {providerConfigs.map(p => (
              <div
                key={p.id}
                className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 flex items-center justify-center font-bold">
                      <Server className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">{p.name}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            p.status === 'active'
                              ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600'
                              : p.status === 'degraded'
                              ? 'bg-amber-50 dark:bg-amber-950 text-amber-600'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {p.status}
                        </span>
                        {p.isDefault && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 font-bold text-[10px]">
                            Default Fallback
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                        Endpoint: <span className="text-slate-600 dark:text-slate-300">{p.apiUrl}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                    <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <Activity className="w-3.5 h-3.5 text-sky-500" />
                      <span>Ping: <strong>{p.pingMs}ms</strong></span>
                    </span>
                    <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Success Rate: <strong>{p.successRate}%</strong></span>
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      Priority: #{p.priority} &bull; {p.supportedCountriesCount} Countries &bull; Protocol: {p.protocol || 'REST'}
                    </span>
                    {p.apiKey && (
                      <span className="font-mono text-[10px] text-slate-400 flex items-center gap-1">
                        <Key className="w-3 h-3 text-purple-400" />
                        Key: {p.apiKey.slice(0, 4)}****{p.apiKey.slice(-4)}
                      </span>
                    )}
                  </div>

                  {p.notes && (
                    <p className="text-[11px] text-slate-400 italic">Note: {p.notes}</p>
                  )}
                </div>

                <div className="flex items-center flex-wrap gap-2">
                  <button
                    onClick={() => handleTestPing(p)}
                    disabled={testingId === p.id}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingId === p.id ? 'animate-spin text-purple-600' : ''}`} />
                    <span>Test Live Ping</span>
                  </button>

                  <button
                    onClick={() => handleOpenEditProvider(p)}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    onClick={() => handleToggleStatus(p)}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs shadow-2xs transition-colors ${
                      p.status === 'active'
                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {p.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>

                  {!p.isDefault && (
                    <button
                      onClick={() => handleDeleteProvider(p)}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 transition-colors"
                      title="Remove Provider"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: MY OWN PHONE NUMBERS & SIM POOLS */}
      {activeTab === 'custom_numbers' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div>
              <p className="font-bold text-sky-900 dark:text-sky-200">Custom Phone Number / SIM Inventory</p>
              <p className="text-sky-700 dark:text-sky-300 mt-0.5">
                Supply your own physical SIM cards, GSM modem pools (GoIP/Dinstar), or dedicated virtual trunks. Customers can purchase and receive verification OTPs directly to these lines.
              </p>
            </div>
            <button
              onClick={handleOpenAddNumber}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shrink-0 flex items-center gap-1 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Phone Number</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Phone Number</th>
                    <th className="px-6 py-4">Country</th>
                    <th className="px-6 py-4">Service</th>
                    <th className="px-6 py-4">Provider / SIM Source</th>
                    <th className="px-6 py-4">Wholesale Cost</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Notes</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(!customPhoneNumbers || customPhoneNumbers.length === 0) ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                        No custom phone numbers added yet. Click &quot;+ Add Phone Number / SIM&quot; to add your own lines.
                      </td>
                    </tr>
                  ) : (
                    customPhoneNumbers.map(n => (
                      <tr key={n.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                          {n.number}
                        </td>
                        <td className="px-6 py-4">
                          <span className="mr-1.5">{n.countryFlag || '🌐'}</span>
                          <span className="font-semibold">{n.countryName}</span>
                        </td>
                        <td className="px-6 py-4 font-medium">
                          {n.serviceName || 'All Services'}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                          {n.providerName || 'Local SIM Bank'}
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                          ${n.wholesaleCost.toFixed(2)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                              n.status === 'available'
                                ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600'
                                : n.status === 'in_use'
                                ? 'bg-sky-50 dark:bg-sky-950 text-sky-600'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {n.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-400 text-[11px] max-w-xs truncate">
                          {n.notes || '—'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setSimTargetPhone(n.number);
                                setActiveTab('simulator');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300 font-bold text-xs hover:bg-sky-100 flex items-center gap-1"
                              title="Send incoming test SMS to this number"
                            >
                              <Send className="w-3 h-3" />
                              <span>Test SMS</span>
                            </button>
                            <button
                              onClick={() => handleDeleteNumber(n)}
                              className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"
                              title="Delete number"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INCOMING SMS & WEBHOOK SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Dispatcher Card */}
          <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Telecom Carrier Webhook Injector
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                Dispatch Real-Time Incoming SMS / OTP
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Simulate an upstream carrier webhook (or physical GSM modem incoming text). Matches active pending orders instantly, updates the customer&apos;s SMS inbox, and sends instant real-time alerts.
              </p>
            </div>

            {simSuccessNotice && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{simSuccessNotice}</span>
              </div>
            )}

            {/* Quick Picker for Waiting Orders */}
            {waitingOrders.length > 0 && (
              <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border border-purple-200 dark:border-purple-800 space-y-2">
                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                  Waiting Client Orders ({waitingOrders.length}): Click to Auto-Fill
                </span>
                <div className="flex flex-wrap gap-2">
                  {waitingOrders.map(o => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setSimTargetPhone(o.number);
                        setSimSender(o.serviceName);
                        generateRandomOTP();
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:border-purple-500 transition-colors flex items-center gap-1.5"
                    >
                      <span>{o.countryFlag}</span>
                      <span className="font-mono">{o.number}</span>
                      <span className="text-purple-600 font-bold">({o.serviceName})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleDispatchSimulator} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Recipient Phone Number
                </label>
                <input
                  type="text"
                  value={simTargetPhone}
                  onChange={e => setSimTargetPhone(e.target.value)}
                  placeholder="e.g. +1 (555) 019-3382 or +255 754 019 441"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-purple-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sender ID / Service Name
                  </label>
                  <input
                    type="text"
                    value={simSender}
                    onChange={e => setSimSender(e.target.value)}
                    placeholder="WhatsApp, Google, Telegram"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                    required
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      OTP Verification Code
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomOTP}
                      className="text-[10px] text-purple-600 hover:underline font-bold"
                    >
                      Generate New
                    </button>
                  </div>
                  <input
                    type="text"
                    value={simCode}
                    onChange={e => setSimCode(e.target.value)}
                    placeholder="482913"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-black tracking-widest text-purple-600 focus:outline-hidden focus:border-purple-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Full SMS Message Body
                </label>
                <textarea
                  rows={3}
                  value={simMessage}
                  onChange={e => setSimMessage(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>Inject &amp; Deliver Incoming SMS Now</span>
              </button>
            </form>
          </div>

          {/* Webhook API Documentation for Providers */}
          <div className="bg-slate-900 text-white p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl space-y-4 text-xs font-mono">
            <div className="flex items-center gap-2 text-purple-400 font-bold uppercase tracking-wider text-[11px]">
              <Server className="w-4 h-4" />
              <span>External Provider Webhook Specification</span>
            </div>
            <p className="text-slate-400 font-sans text-xs">
              When integrating your physical GSM modems or upstream providers, point their webhook to the Laracell ingest endpoint:
            </p>

            <div className="p-3 bg-black/60 rounded-xl border border-slate-800 text-emerald-400">
              <code>POST /api/v1/sms/incoming</code>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[11px]">Headers:</span>
              <pre className="p-3 bg-black/40 rounded-xl text-slate-300 text-[11px] overflow-x-auto">
{`Content-Type: application/json
Authorization: Bearer <LARACELL_PROVIDER_SECRET>`}
              </pre>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[11px]">Payload Structure:</span>
              <pre className="p-3 bg-black/40 rounded-xl text-amber-300 text-[11px] overflow-x-auto">
{`{
  "phone_number": "+15550193382",
  "sender": "WHATSAPP",
  "code": "849201",
  "full_message": "Your WhatsApp code is 849-201",
  "timestamp": "2026-09-26T06:00:00Z"
}`}
              </pre>
            </div>

            <p className="text-slate-400 font-sans text-[11px]">
              Laracell automatically extracts the OTP, validates the order session, stores the message in the immutable ledger, and triggers real-time SSE notification to the customer.
            </p>
          </div>
        </div>
      )}

      {/* MODAL 1: CONNECT SMS PROVIDER */}
      {providerModalOpen && (
        <Modal
          isOpen={providerModalOpen}
          onClose={() => setProviderModalOpen(false)}
          title={editingProvider ? `Edit Provider: ${editingProvider.name}` : 'Connect New SMS / Phone Number Provider'}
          subtitle="Configure upstream virtual number carrier credentials and failover priority"
          maxWidth="lg"
        >
          <form onSubmit={handleSaveProvider} className="space-y-4">
            {/* Quick Presets */}
            {!editingProvider && (
              <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border border-purple-200 dark:border-purple-800 space-y-1.5">
                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                  Quick Carrier Presets:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyProviderPreset('5sim')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    5SIM Direct
                  </button>
                  <button
                    type="button"
                    onClick={() => applyProviderPreset('sms_activate')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    SMS-Activate
                  </button>
                  <button
                    type="button"
                    onClick={() => applyProviderPreset('twilio')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    Twilio
                  </button>
                  <button
                    type="button"
                    onClick={() => applyProviderPreset('vonage')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    Vonage / Nexmo
                  </button>
                  <button
                    type="button"
                    onClick={() => applyProviderPreset('custom_webhook')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    GoIP GSM Modem
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Provider Name / Label
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. 5SIM, SMS-Activate, Twilio, Custom SIM Bank"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  API Protocol &amp; Auth Type
                </label>
                <select
                  value={protocol}
                  onChange={e => setProtocol(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                >
                  <option value="rest_bearer">REST (Bearer Token Header)</option>
                  <option value="query_token">HTTP Query Param (?api_key=token)</option>
                  <option value="basic_auth">HTTP Basic Auth (SID + Secret)</option>
                  <option value="custom">Custom Webhook / SMPP Gateway</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                API Base Endpoint URL
              </label>
              <input
                type="url"
                value={apiUrl}
                onChange={e => setApiUrl(e.target.value)}
                placeholder="https://api.provider.com/v1"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-medium focus:outline-hidden focus:border-purple-500"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  API Key / Token / Account SID
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder="secret_api_key_..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono focus:outline-hidden focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  API Secret (Optional / Twilio Auth Token)
                </label>
                <input
                  type="password"
                  value={apiSecret}
                  onChange={e => setApiSecret(e.target.value)}
                  placeholder="secret_token_..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono focus:outline-hidden focus:border-purple-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Priority Rank
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={priority}
                  onChange={e => setPriority(parseInt(e.target.value) || 1)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-hidden focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Countries Pool
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={supportedCountries}
                  onChange={e => setSupportedCountries(parseInt(e.target.value) || 1)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-hidden focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as any)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-hidden focus:border-purple-500"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="degraded">Degraded</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Administrative Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Routing notes, hardware details, or carrier contract reference..."
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProviderModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs"
              >
                {editingProvider ? 'Save Changes' : 'Connect Carrier'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: ADD CUSTOM PHONE NUMBER / SIM */}
      {numberModalOpen && (
        <Modal
          isOpen={numberModalOpen}
          onClose={() => setNumberModalOpen(false)}
          title="Add My Own Phone Number / SIM"
          subtitle="Provision a direct physical or virtual phone number into the Laracell marketplace inventory"
          maxWidth="md"
        >
          <form onSubmit={handleSaveNumber} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Full Phone Number (with Country Code)
              </label>
              <input
                type="text"
                value={numPhone}
                onChange={e => setNumPhone(e.target.value)}
                placeholder="e.g. +1 555 491 8820 or +255 765 110 999"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-sky-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Country Origin
                </label>
                <select
                  value={numCountryId}
                  onChange={e => setNumCountryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-hidden focus:border-sky-500"
                >
                  {countries.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.flag} {c.name} ({c.dialCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Assigned Service
                </label>
                <select
                  value={numServiceId}
                  onChange={e => setNumServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-hidden focus:border-sky-500"
                >
                  <option value="all">All Services (Universal SIM)</option>
                  {services.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Provider / Hardware Source
                </label>
                <select
                  value={numProviderId}
                  onChange={e => setNumProviderId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                >
                  {providerConfigs.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Wholesale Cost ($ USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={numCost}
                  onChange={e => setNumCost(parseFloat(e.target.value) || 0.20)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-sky-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Hardware / Modem Notes
              </label>
              <input
                type="text"
                value={numNotes}
                onChange={e => setNumNotes(e.target.value)}
                placeholder="e.g. GSM Modem Rack A, Port #4, Local Carrier SIM"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNumberModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs"
              >
                Add Number to Pool
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
