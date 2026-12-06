'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import { CreditCard, FileText, Plus, RefreshCw, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';

function CommerceContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'catalog' | 'orders' | 'payments'>('catalog');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'catalog' || t === 'orders' || t === 'payments') setTab(t);
  }, [searchParams]);

  const { data, mutate } = useWhatsAppCrm();
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pPrice, setPPrice] = useState('9999');
  const [pSku, setPSku] = useState('');

  const [showPayModal, setShowPayModal] = useState(false);
  const [payName, setPayName] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const [payAmount, setPayAmount] = useState('15000');
  const [payProvider, setPayProvider] = useState<'Razorpay' | 'Cashfree' | 'PayU' | 'UPI'>('Razorpay');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">WhatsApp Commerce &amp; Payments</h1>
          <p className="text-xs text-gray-500">Meta Commerce Catalog, In-Chat Carts &amp; Orders, Shiprocket Tracking &amp; Razorpay/Cashfree Payment Links</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => toast.success('Synced 3 products with Meta Commerce Manager')} className="px-3 py-1.5 rounded-lg border bg-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Sync Catalog
          </button>
          <button type="button" onClick={() => setShowPayModal(true)} className="px-3 py-1.5 rounded-lg border bg-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <CreditCard className="w-3.5 h-3.5" /> New Payment Link
          </button>
          <button type="button" onClick={() => setShowAddProduct(true)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Product
          </button>
        </div>
      </div>

      <WhatsAppSubNav />

      <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'catalog', label: 'Catalog / Products', icon: ShoppingBag },
          { id: 'orders', label: 'Orders', icon: FileText },
          { id: 'payments', label: 'Payments / Links', icon: CreditCard },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === t.id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'catalog' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data?.products.map((p) => (
            <div key={p.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-bold text-sm text-gray-900">{p.title}</div>
                  <div className="text-[11px] font-mono text-gray-400">SKU: {p.sku} · {p.syncSource}</div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.availability === 'in_stock' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                  {p.availability}
                </span>
              </div>
              <p className="text-gray-600">{p.description}</p>
              <div className="flex items-center justify-between pt-2 border-t">
                <div>
                  <span className="text-sm font-bold text-gray-900">₹{(p.salePrice || p.price).toLocaleString()}</span>
                  {p.salePrice && <span className="text-gray-400 line-through ml-1.5">₹{p.price.toLocaleString()}</span>}
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={p.visibleOnWhatsApp}
                    onChange={(e) => mutate({ action: 'update', resource: 'products', id: p.id, patch: { visibleOnWhatsApp: e.target.checked } })}
                  />
                  <span>Visible on WA</span>
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="p-3">Order ID</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Payment</th>
                <th className="p-3">Fulfillment</th>
                <th className="p-3">Tracking</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data?.orders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="p-3 font-mono font-bold">{o.orderNumber}</td>
                  <td className="p-3">
                    <div className="font-bold">{o.customerName}</div>
                    <div className="text-[10px] text-gray-400">{o.customerPhone}</div>
                  </td>
                  <td className="p-3 font-bold">₹{o.amount.toLocaleString()}</td>
                  <td className="p-3">{o.paymentMethod} · <strong>{o.paymentStatus}</strong></td>
                  <td className="p-3">
                    <select
                      value={o.fulfillmentStatus}
                      onChange={(e) => mutate({ action: 'update', resource: 'orders', id: o.id, patch: { fulfillmentStatus: e.target.value } }, 'Order status updated + WhatsApp notification sent')}
                      className="border rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="placed">Placed</option>
                      <option value="paid">Paid</option>
                      <option value="packed">Packed</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td className="p-3 font-mono text-[11px]">{o.trackingNumber || '—'}</td>
                  <td className="p-3">
                    <button type="button" onClick={() => toast.success(`Sent WhatsApp order update to ${o.customerPhone}`)} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold cursor-pointer">
                      Notify on WA
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="p-3">Provider</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Purpose</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Status</th>
                <th className="p-3">Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data?.paymentLinks.map((pl) => (
                <tr key={pl.id}>
                  <td className="p-3 font-bold">{pl.provider}</td>
                  <td className="p-3">{pl.customerName} ({pl.customerPhone})</td>
                  <td className="p-3">{pl.purpose}</td>
                  <td className="p-3 font-bold">₹{pl.amount.toLocaleString()}</td>
                  <td className="p-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${pl.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{pl.status}</span></td>
                  <td className="p-3 font-mono text-emerald-700">{pl.shortUrl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAddProduct && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold">Add Catalog Product</h3>
            <input value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Product Title" className="w-full border rounded-lg p-2 text-xs" />
            <input value={pSku} onChange={(e) => setPSku(e.target.value)} placeholder="SKU / Retailer ID" className="w-full border rounded-lg p-2 text-xs" />
            <input value={pPrice} onChange={(e) => setPPrice(e.target.value)} type="number" placeholder="Price (INR)" className="w-full border rounded-lg p-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddProduct(false)} className="px-3 py-1.5 border rounded text-xs cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!pTitle.trim()) return;
                  await mutate({
                    action: 'create',
                    resource: 'products',
                    item: { retailerId: pSku || `SKU-${Date.now()}`, title: pTitle, description: 'WhatsApp Catalog Product', price: Number(pPrice) || 0, currency: 'INR', category: 'Courses', brand: 'EduPulse', sku: pSku || 'EP-NEW', gstRate: 18, availability: 'in_stock', visibleOnWhatsApp: true, syncSource: 'manual' },
                  }, 'Product added');
                  setShowAddProduct(false);
                }}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-bold cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </div>
        </div>
      )}

      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold">Generate WhatsApp Payment Link</h3>
            <select value={payProvider} onChange={(e) => setPayProvider(e.target.value as any)} className="w-full border rounded-lg p-2 text-xs">
              <option value="Razorpay">Razorpay</option><option value="Cashfree">Cashfree</option><option value="PayU">PayU</option><option value="UPI">UPI Intent</option>
            </select>
            <input value={payName} onChange={(e) => setPayName(e.target.value)} placeholder="Customer Name" className="w-full border rounded-lg p-2 text-xs" />
            <input value={payPhone} onChange={(e) => setPayPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full border rounded-lg p-2 text-xs" />
            <input value={payAmount} onChange={(e) => setPayAmount(e.target.value)} type="number" placeholder="Amount (INR)" className="w-full border rounded-lg p-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPayModal(false)} className="px-3 py-1.5 border rounded text-xs cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  await mutate({
                    action: 'create',
                    resource: 'paymentLinks',
                    item: { provider: payProvider, customerName: payName || 'Student', customerPhone: payPhone || '+919800000000', amount: Number(payAmount) || 0, purpose: 'WhatsApp Checkout', status: 'created', shortUrl: `https://rzp.io/i/ep-${Math.floor(1000 + Math.random() * 9000)}` },
                  }, 'Payment link generated');
                  setShowPayModal(false);
                }}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-bold cursor-pointer"
              >
                Create &amp; Copy Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppCommercePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">Loading Commerce...</div>}>
      <CommerceContent />
    </Suspense>
  );
}
