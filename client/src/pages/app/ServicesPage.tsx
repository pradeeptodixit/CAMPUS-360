import { useEffect, useState, type FormEvent } from 'react';
import { Clock, Gift, Info, Ticket, Wallet } from 'lucide-react';
import { Badge, Button, Card, Input, Label, PageHeader, Select, Tabs } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';

interface WalletData {
  disclaimer: string;
  balance: number;
  transactions: { _id: string; type: string; points: number; balanceAfter: number; category: string; description: string; createdAt: string }[];
}

interface QueueToken {
  _id: string;
  serviceName: string;
  tokenNumber: string;
  purpose: string;
  status: string;
  estimatedWaitMinutes: number;
  createdAt: string;
  userId?: { fullName: string; institutionalId: string };
}

const REWARDS = [
  { label: 'Priority Library Quiet Pod Booking (2 hrs)', points: 50 },
  { label: 'Campus Printing Quota Voucher (50 pages)', points: 40 },
  { label: 'Workshop Fast-Track Registration Pass', points: 75 },
];

const SERVICES = ['Library Assistance', 'Academic Office', 'IT Support', 'Lab Assistance', 'Facility Desk', 'Student Welfare'];

export const ServicesPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStaff = user && ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [tab, setTab] = useState('wallet');
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [tokens, setTokens] = useState<QueueToken[]>([]);
  const [serviceName, setServiceName] = useState(SERVICES[0]);
  const [purpose, setPurpose] = useState('');

  const load = async () => {
    try {
      const [wRes, qRes] = await Promise.all([
        api.get<WalletData>('/wallet'),
        api.get<{ tokens: QueueToken[] }>('/queues'),
      ]);
      setWallet(wRes.data);
      setTokens(qRes.data.tokens);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRedeem = async (label: string, points: number) => {
    try {
      await api.post('/wallet/redeem', { rewardLabel: label, points });
      notify(`Redeemed "${label}"`, 'success');
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleBookQueue = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<QueueToken>('/queues', { serviceName, purpose: purpose || 'General inquiry' });
      notify(`Token ${res.data.tokenNumber} issued (~${res.data.estimatedWaitMinutes} min wait est.)`, 'success');
      setPurpose('');
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleQueueStatus = async (id: string, status: string) => {
    await api.patch(`/queues/${id}/status`, { status });
    notify(`Token updated to ${status}`, 'info');
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Systems 12 & 13 · Campus Wallet & Smart Queue"
        title="Participation Credits & Service Queues"
        subtitle="Non-financial campus participation ledger paired with live queue token management and wait-time estimates."
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'wallet', label: 'Digital Campus Wallet' },
          { id: 'queues', label: 'Smart Service Queues', count: tokens.length },
        ]}
      />

      {tab === 'wallet' && wallet && (
        <div className="space-y-6">
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-200 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{wallet.disclaimer}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="p-6 bg-gradient-to-br from-[#0e1a32] to-[#0a1120] border-sky-500/30">
              <div className="flex items-center gap-2 text-sky-400 mb-3">
                <Wallet className="w-5 h-5" />
                <span className="text-xs font-semibold uppercase tracking-wider">Participation Balance</span>
              </div>
              <p className="text-5xl font-bold text-white">{wallet.balance}</p>
              <p className="text-xs text-slate-400 mt-1">Non-monetary campus activity credits</p>
            </Card>

            <Card className="p-5 lg:col-span-2">
              <h2 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#e6cca0]" /> Redeem Non-Monetary Campus Perks
              </h2>
              <div className="space-y-2.5">
                {REWARDS.map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                    <div>
                      <p className="text-sm font-medium text-white">{r.label}</p>
                      <p className="text-xs text-slate-400">{r.points} participation credits</p>
                    </div>
                    <Button
                      size="sm"
                      variant="gold"
                      disabled={wallet.balance < r.points}
                      onClick={() => handleRedeem(r.label, r.points)}
                    >
                      Redeem
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-white mb-4">Immutable Activity Ledger</h2>
            <div className="space-y-2">
              {wallet.transactions.map((tx) => (
                <div key={tx._id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-[#0b1220] text-sm">
                  <div>
                    <p className="font-medium text-white">{tx.description}</p>
                    <p className="text-[11px] text-slate-500">{tx.category} · {formatDateTime(tx.createdAt)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`font-semibold ${tx.points >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                    </span>
                    <p className="text-[11px] text-slate-500">Bal: {tx.balanceAfter}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'queues' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-5 h-fit">
            <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-sky-400" /> Book Service Token
            </h2>
            <form onSubmit={handleBookQueue} className="space-y-3">
              <div>
                <Label>Service Desk</Label>
                <Select value={serviceName} onChange={(e) => setServiceName(e.target.value)}>
                  {SERVICES.map((s) => <option key={s}>{s}</option>)}
                </Select>
              </div>
              <div>
                <Label>Purpose</Label>
                <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Brief reason for visit" />
              </div>
              <Button type="submit" className="w-full">Generate Queue Token</Button>
            </form>
          </Card>

          <div className="lg:col-span-2 space-y-3">
            {tokens.map((tk) => (
              <Card key={tk._id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="text-sm font-mono font-semibold text-sky-400">{tk.tokenNumber}</code>
                    <Badge tone={tk.status === 'CALLED' ? 'amber' : tk.status === 'COMPLETED' ? 'emerald' : 'blue'}>
                      {tk.status}
                    </Badge>
                    <span className="text-xs text-slate-400">{tk.serviceName}</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{tk.purpose} · {tk.userId?.fullName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Est. wait ~{tk.estimatedWaitMinutes} min (estimate)
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {isStaff && tk.status === 'WAITING' && (
                    <Button size="sm" variant="outline" onClick={() => handleQueueStatus(tk._id, 'CALLED')}>Call</Button>
                  )}
                  {isStaff && (tk.status === 'CALLED' || tk.status === 'SERVING') && (
                    <Button size="sm" onClick={() => handleQueueStatus(tk._id, 'COMPLETED')}>Complete</Button>
                  )}
                  {tk.status === 'WAITING' && (
                    <Button size="sm" variant="ghost" onClick={() => handleQueueStatus(tk._id, 'CANCELLED')}>Cancel</Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
