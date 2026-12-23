import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import {
  Code2,
  Key,
  Copy,
  Check,
  Plus,
  Trash2,
  Terminal,
  Shield,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';

interface ApiPageProps {
  onNavigate: (route: string) => void;
}

export const ApiPage: React.FC<ApiPageProps> = ({ onNavigate }) => {
  const { currentUser, apiKeys, store } = useLaracell();
  const [newKeyName, setNewKeyName] = useState('');
  const [justGeneratedKey, setJustGeneratedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [activeCodeLang, setActiveCodeLang] = useState<'curl' | 'node' | 'python'>('curl');

  const userKeys = currentUser ? apiKeys.filter(k => k.userId === currentUser.id && k.status === 'active') : [];

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onNavigate('/login');
      return;
    }
    if (!newKeyName.trim()) return;

    const res = await store.createApiKey(newKeyName.trim());
    if (res.success && res.secretKey) {
      setJustGeneratedKey(res.secretKey);
      setNewKeyName('');
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const codeSnippets = {
    curl: `# 1. List Available Numbers
curl -X GET "https://api.laracell.com/v1/numbers?country=US&service=whatsapp" \\
  -H "Authorization: Bearer YOUR_API_KEY"

# 2. Purchase Virtual Number
curl -X POST "https://api.laracell.com/v1/numbers/purchase" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"countryId": "us", "serviceId": "whatsapp", "numberType": "activation"}'

# 3. Retrieve Incoming SMS
curl -X GET "https://api.laracell.com/v1/orders/ORD-78912/sms" \\
  -H "Authorization: Bearer YOUR_API_KEY"`,

    node: `import axios from 'axios';

const client = axios.create({
  baseURL: 'https://api.laracell.com/v1',
  headers: {
    'Authorization': 'Bearer YOUR_API_KEY',
    'Content-Type': 'application/json'
  }
});

// Purchase a number
async function buyVirtualNumber() {
  const response = await client.post('/numbers/purchase', {
    countryId: 'us',
    serviceId: 'whatsapp',
    numberType: 'activation'
  });
  console.log('Allocated Number:', response.data.number);
  return response.data.orderId;
}

// Poll for verification SMS
async function waitForSMS(orderId) {
  const check = await client.get(\`/orders/\${orderId}/sms\`);
  if (check.data.status === 'received') {
    console.log('Verification Code:', check.data.smsCode);
  }
}`,

    python: `import requests
import time

API_KEY = "YOUR_API_KEY"
HEADERS = {"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"}

# 1. Purchase number
res = requests.post(
    "https://api.laracell.com/v1/numbers/purchase",
    headers=HEADERS,
    json={"countryId": "us", "serviceId": "telegram"}
)
order = res.json()
print("Number reserved:", order["number"])

# 2. Poll SMS status
while True:
    sms_res = requests.get(f"https://api.laracell.com/v1/orders/{order['orderId']}/sms", headers=HEADERS)
    data = sms_res.json()
    if data["status"] == "received":
        print(f"Received OTP: {data['smsCode']}")
        break
    time.sleep(3)`
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          Developer REST API
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white mt-1">
          Automate SMS Verifications With Our API
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          Programmatically query cellular inventory, purchase numbers, listen for incoming OTP packets, and manage account balance via JSON endpoints.
        </p>
      </div>

      {/* API Key Management Section */}
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Key className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              API Key Management
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Secret API keys allow programmatic access to your Laracell balance and numbers. Keep them secure.
            </p>
          </div>

          {currentUser ? (
            <form onSubmit={handleGenerateKey} className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={newKeyName}
                onChange={e => setNewKeyName(e.target.value)}
                placeholder="Key label (e.g. Prod Server)"
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                required
              />
              <button
                type="submit"
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs flex items-center gap-1 shadow-xs transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
                Generate Key
              </button>
            </form>
          ) : (
            <button
              onClick={() => onNavigate('/login')}
              className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs"
            >
              Log In to Manage API Keys
            </button>
          )}
        </div>

        {/* Display newly created key (one-time show) */}
        {justGeneratedKey && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 animate-in fade-in">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                New Secret API Key Generated (Copy now — it will not be shown again!)
              </span>
              <button
                onClick={() => setJustGeneratedKey(null)}
                className="text-xs text-amber-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
            <div className="p-3 bg-white dark:bg-slate-900 rounded-xl font-mono text-xs flex items-center justify-between border border-amber-200 dark:border-amber-900">
              <span className="text-slate-900 dark:text-white select-all">{justGeneratedKey}</span>
              <button
                onClick={() => handleCopy(justGeneratedKey)}
                className="flex items-center gap-1 px-3 py-1 bg-amber-100 dark:bg-amber-900 text-amber-900 dark:text-amber-200 rounded-lg text-xs font-bold"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        {/* User Keys List */}
        {currentUser && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Label</th>
                  <th className="px-4 py-3">Key Prefix</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Last Used</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {userKeys.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                      No API keys generated yet. Click "Generate Key" above to create your first credential.
                    </td>
                  </tr>
                ) : (
                  userKeys.map(k => (
                    <tr key={k.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">{k.name}</td>
                      <td className="px-4 py-3.5 font-mono text-slate-500">{k.maskedKey}</td>
                      <td className="px-4 py-3.5 text-slate-500">
                        {new Date(k.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3.5 text-slate-500">
                        {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 font-semibold text-[10px]">
                          Active
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          onClick={() => {
                            if (window.confirm(`Revoke API key "${k.name}"?`)) {
                              store.revokeApiKey(k.id);
                            }
                          }}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 rounded-lg transition-colors"
                          title="Revoke Key"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Code Examples Playground */}
      <div className="bg-slate-950 rounded-3xl p-6 sm:p-8 text-white border border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Terminal className="w-5 h-5 text-sky-400" />
              Quick Integration Code Snippets
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Copy-pasteable code examples for standard backend environments
            </p>
          </div>

          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            {(['curl', 'node', 'python'] as const).map(lang => (
              <button
                key={lang}
                onClick={() => setActiveCodeLang(lang)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors ${
                  activeCodeLang === lang ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className="relative bg-slate-900/90 rounded-2xl p-4 font-mono text-xs overflow-x-auto border border-slate-800/80">
          <pre className="text-sky-300 leading-relaxed">{codeSnippets[activeCodeLang]}</pre>
          <button
            onClick={() => handleCopy(codeSnippets[activeCodeLang])}
            className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-semibold transition-colors"
          >
            {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>
      </div>

      {/* Endpoints Specification Matrix */}
      <div className="space-y-4">
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">API Endpoints Reference</h3>

        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-mono font-bold text-xs">
                GET
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                /api/v1/countries
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Returns list of active countries, ISO codes, dial codes, and current inventory stock count.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-mono font-bold text-xs">
                GET
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                /api/v1/services
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Returns catalog of supported online platforms with pricing and category filters.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 font-mono font-bold text-xs">
                POST
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                /api/v1/numbers/purchase
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Allocates a clean virtual number, deducts required balance from user wallet, and initiates 20-minute holding session.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-mono font-bold text-xs">
                GET
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                /api/v1/orders/{'{id}'}/sms
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Retrieves the status of an active order. If an SMS packet has been received, returns extracted verification code and full text.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 font-mono font-bold text-xs">
                POST
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                /api/v1/orders/{'{id}'}/cancel
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Cancels a number order before code arrival and returns full price refund to account balance.
            </p>
          </div>
        </div>

        {/* Carrier / Supplier Integration Hub */}
        <div className="mt-8 p-6 rounded-3xl bg-gradient-to-br from-purple-50 to-sky-50 dark:from-purple-950/40 dark:to-sky-950/40 border border-purple-200 dark:border-purple-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200 font-bold text-[10px] uppercase">
              Carrier Supplier Program
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Connect Your Own SMS Providers &amp; Phone Number Pools
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
              Are you an SMS aggregator or telecom owner with physical SIM banks (GoIP/Dinstar) or upstream carrier contracts (Twilio, 5SIM, SMS-Activate, Vonage)? You can connect your supplier credentials and phone number inventory directly to Laracell.
            </p>
          </div>

          <button
            onClick={() => onNavigate('/admin/providers')}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors shrink-0 flex items-center gap-1.5 self-start md:self-auto"
          >
            <span>Manage SMS Providers &amp; SIMs &rarr;</span>
          </button>
        </div>
      </div>
    </div>
  );
};
