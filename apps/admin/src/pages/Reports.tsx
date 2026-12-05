import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { api, downloadCsv, errorMessage } from '../lib/api';
import { L, t } from '../lib/i18n';
import { channelLabel, date, dateTime, methodLabel, money, num, phone, time } from '../lib/format';
import { BranchSelect, DateRange, Empty, Loading, Modal, PageHead, StageBadge, Stat, lastDays, useToast, type Range } from '../ui';

type Col = { key: string; en: string; ar: string; type?: string };
type Report = { columns: Col[]; rows: any[]; totals?: Record<string, number>; range: Range };

const REPORTS: [string, string, string, string, string][] = [
  ['profit-loss', 'Profit and loss', 'الأرباح والخسائر', 'Sales, cost, expenses and what is left.', 'المبيعات والتكلفة والمصاريف والصافي.'],
  ['sales-daily', 'Daily sales', 'المبيعات اليومية', 'Each day: sales, payments, returns and expenses.', 'لكل يوم: المبيعات والمقبوضات والمرتجعات والمصاريف.'],
  ['sales-by-branch', 'Sales by branch', 'المبيعات حسب الفرع', '', ''],
  ['sales-by-channel', 'Sales by channel', 'المبيعات حسب القناة', 'Counter, app, visits and imported sales.', 'نقطة البيع والتطبيق والزيارات والمبيعات المستوردة.'],
  ['products', 'Items sold', 'الأصناف المباعة', 'Best sellers with revenue, cost and margin.', 'الأكثر مبيعًا مع الإيراد والتكلفة والهامش.'],
  ['stock', 'Stock', 'المخزون', 'Stock now, its value, and what sold in the period.', 'المخزون الحالي وقيمته والمباع في الفترة.'],
  ['purchases', 'Purchases by supplier', 'المشتريات حسب المورد', '', ''],
  ['suppliers', 'Supplier balances', 'أرصدة الموردين', 'What is owed to each supplier now.', 'المستحق لكل مورد الآن.'],
  ['expenses', 'Expenses by category', 'المصاريف حسب الفئة', '', ''],
  ['payments', 'Payments by method', 'الدفعات حسب الطريقة', 'Money in and out by cash, card, transfer and SADAD.', 'الداخل والخارج نقدًا وبطاقة وتحويلًا وسداد.'],
  ['customers', 'Top customers', 'أفضل العملاء', '', ''],
  ['groups', 'Customer groups', 'مجموعات العملاء', '', ''],
  ['staff', 'Sales by staff', 'المبيعات حسب الموظف', '', ''],
  ['tax', 'Tax', 'الضرائب', 'Tax included in sales, purchases and expenses, by month.', 'الضريبة في المبيعات والمشتريات والمصاريف شهريًا.'],
  ['registers', 'Cash registers', 'صناديق النقد', '', ''],
  ['adjustments', 'Stock adjustments', 'تسويات المخزون', '', ''],
];

function value(row: any, c: Col) {
  const v = c.key === 'name' ? L(row) : c.key === 'label' ? L(row, 'label') : row[c.key];
  if (v === null || v === undefined || v === '') return '—';
  const type = c.key === 'value' && row.type ? row.type : c.type;
  switch (type) {
    case 'money':
      return money(v);
    case 'int':
    case 'num':
      return num(v);
    case 'percent':
      return `${num(v)}%`;
    case 'date':
      return date(v);
    case 'datetime':
      return dateTime(v);
    default:
      return c.key === 'name' && row.name_en && ['app', 'pos', 'staff', 'import'].includes(row.name_en) ? channelLabel(row.name_en) : String(v);
  }
}

type DayDetail = {
  day: string;
  sales: { id: string; number: string; created_at: string; channel: string; stage: string; customer_name: string | null; phone: string | null; staff_name: string | null; total: number; subtotal: number; discount: number; paid: number; balance: number; thobe_count: number }[];
  payments: { id: string; method: string; amount: number; completed_at: string; order_id: string | null; number: string | null; customer_name: string | null; earlier_sale: boolean; staff_name: string | null }[];
  byMethod: { method: string; count: number; amount: number }[];
  returns: { id: string; number: string; amount: number; method: string; created_at: string; order_id: string; order_number: string; staff_name: string | null }[];
  expenses: { id: string; number: string; amount: number; method: string; note: string | null; category_en: string | null; category_ar: string | null; staff_name: string | null }[];
  totals: { count: number; net: number; subtotal: number; discount: number; balance: number; received: number; returns: number; expenses: number };
};

/** One day of the Daily sales report: its sales, the payments taken, returns and expenses. */
function DayDetailModal({ day, branch, onClose }: { day: string; branch: string; onClose: () => void }) {
  const nav = useNavigate();
  const d = useQuery({ queryKey: ['report-day', day, branch], queryFn: () => api<DayDetail>(`/reports/sales-daily/${day}${branch ? `?branch=${branch}` : ''}`) });
  const open = (id: string) => { onClose(); nav(`/orders/${id}`); };
  const x = d.data;
  return (
    <Modal title={`${t('Daily sales', 'المبيعات اليومية')} · ${date(day)}`} onClose={onClose} wide>
      {!x ? <Loading /> : (
        <div className="stack lg day-detail" data-testid="day-detail">
          <div className="grid k3">
            <Stat label={t('Net sales', 'صافي المبيعات')} value={money(x.totals.net)} sub={t(`${x.totals.count} sales · discounts ${money(x.totals.discount)}`, `${x.totals.count} فاتورة · خصومات ${money(x.totals.discount)}`)} />
            <Stat label={t('Payments received', 'المقبوضات')} value={money(x.totals.received)} sub={x.totals.balance ? t(`Still owed on these sales: ${money(x.totals.balance)}`, `المتبقي على هذه المبيعات: ${money(x.totals.balance)}`) : t('Nothing owed on these sales', 'لا مبالغ متبقية على هذه المبيعات')} />
            <Stat label={t('Returns · expenses', 'المرتجعات · المصاريف')} value={`${money(x.totals.returns)} · ${money(x.totals.expenses)}`} />
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <h3>{t('Sales', 'المبيعات')}</h3>
            {x.sales.length ? (
              <div className="card table-wrap">
                <table data-testid="day-sales">
                  <thead><tr><th>#</th><th>{t('Time', 'الوقت')}</th><th>{t('Customer', 'العميل')}</th><th>{t('Status', 'الحالة')}</th><th className="right">{t('Subtotal', 'المجموع')}</th><th className="right">{t('Discount', 'الخصم')}</th><th className="right">{t('Total', 'الإجمالي')}</th><th className="right">{t('Paid', 'المدفوع')}</th><th className="right tone-error">{t('Due', 'المتبقي')}</th></tr></thead>
                  <tbody>
                    {x.sales.map((o) => (
                      <tr key={o.id} className="click" onClick={() => open(o.id)} data-testid={`day-sale-${o.number}`}>
                        <td className="strong">#{o.number}<div className="small muted">{channelLabel(o.channel)}</div></td>
                        <td className="small">{time(o.created_at)}</td>
                        <td>{o.customer_name ?? <span className="muted">{t('Walk-in', 'زبون عابر')}</span>}<div className="small muted num">{o.phone ? phone(o.phone) : ''}</div></td>
                        <td><StageBadge stage={o.stage} thobes={o.thobe_count > 0} channel={o.channel} /></td>
                        <td className="right num">{money(o.subtotal)}</td>
                        <td className="right num tone-ok">{o.discount ? `−${money(o.discount)}` : '—'}</td>
                        <td className="right num strong">{money(o.total)}</td>
                        <td className="right num">{money(o.paid)}</td>
                        <td className={`right num tone-error ${o.balance ? 'strong' : ''}`}>{o.balance ? money(o.balance) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="total-row"><td colSpan={4}>{t('Total', 'الإجمالي')}</td><td className="right num">{money(x.totals.subtotal)}</td><td className="right num tone-ok">{x.totals.discount ? `−${money(x.totals.discount)}` : '—'}</td><td className="right num">{money(x.totals.net)}</td><td className="right num">{money(x.sales.reduce((a, o) => a + o.paid, 0))}</td><td className="right num tone-error">{x.totals.balance ? money(x.totals.balance) : '—'}</td></tr>
                  </tfoot>
                </table>
              </div>
            ) : <Empty>{t('No sales on this day.', 'لا مبيعات في هذا اليوم.')}</Empty>}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <h3>{t('Payments received', 'المقبوضات')}</h3>
            {x.payments.length ? (
              <>
                <div className="row wrap" style={{ gap: 6 }} data-testid="day-methods">
                  {x.byMethod.map((m) => <div key={m.method} className="method-total"><span className="small secondary">{methodLabel(m.method)} · {m.count}</span><b className="num">{money(m.amount)}</b></div>)}
                </div>
                <div className="card table-wrap">
                  <table data-testid="day-payments">
                    <thead><tr><th>{t('Time', 'الوقت')}</th><th>#</th><th>{t('Customer', 'العميل')}</th><th>{t('Method', 'الطريقة')}</th><th>{t('By', 'بواسطة')}</th><th className="right">{t('Amount', 'المبلغ')}</th></tr></thead>
                    <tbody>
                      {x.payments.map((p) => (
                        <tr key={p.id} className={p.order_id ? 'click' : undefined} onClick={p.order_id ? () => open(p.order_id!) : undefined}>
                          <td className="small">{time(p.completed_at)}</td>
                          <td className="strong">{p.number ? `#${p.number}` : '—'}{p.earlier_sale ? <div className="small muted">{t('balance on an earlier sale', 'متبقٍ من بيع سابق')}</div> : null}</td>
                          <td>{p.customer_name ?? '—'}</td>
                          <td className="small">{methodLabel(p.method)}</td>
                          <td className="small">{p.staff_name ?? '—'}</td>
                          <td className="right num">{money(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : <Empty>{t('No payments on this day.', 'لا مقبوضات في هذا اليوم.')}</Empty>}
          </div>

          {x.returns.length ? (
            <div className="stack" style={{ gap: 6 }}>
              <h3>{t('Returns', 'المرتجعات')}</h3>
              <div className="card table-wrap">
                <table data-testid="day-returns">
                  <thead><tr><th>{t('Return', 'المرتجع')}</th><th>{t('Sale', 'الفاتورة')}</th><th>{t('Refunded by', 'طريقة الرد')}</th><th>{t('By', 'بواسطة')}</th><th className="right">{t('Amount', 'المبلغ')}</th></tr></thead>
                  <tbody>
                    {x.returns.map((r) => (
                      <tr key={r.id} className="click" onClick={() => open(r.order_id)}>
                        <td className="strong">{r.number}<div className="small muted">{time(r.created_at)}</div></td>
                        <td>#{r.order_number}</td>
                        <td className="small">{methodLabel(r.method)}</td>
                        <td className="small">{r.staff_name ?? '—'}</td>
                        <td className="right num">{money(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {x.expenses.length ? (
            <div className="stack" style={{ gap: 6 }}>
              <h3>{t('Expenses', 'المصاريف')}</h3>
              <div className="card table-wrap">
                <table data-testid="day-expenses">
                  <thead><tr><th>#</th><th>{t('Category', 'الفئة')}</th><th>{t('Note', 'ملاحظة')}</th><th>{t('Method', 'الطريقة')}</th><th className="right">{t('Amount', 'المبلغ')}</th></tr></thead>
                  <tbody>
                    {x.expenses.map((e) => (
                      <tr key={e.id}>
                        <td className="strong">{e.number}</td>
                        <td>{L({ name_en: e.category_en, name_ar: e.category_ar }) || '—'}</td>
                        <td className="small">{e.note ?? '—'}</td>
                        <td className="small">{methodLabel(e.method)}</td>
                        <td className="right num">{money(e.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}

export default function Reports() {
  const [params, setParams] = useSearchParams();
  const name = params.get('r') ?? 'profit-loss';
  const [range, setRange] = useState<Range>(lastDays(30));
  const [branch, setBranch] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const toast = useToast();
  const qs = `from=${range.from}&to=${range.to}${branch ? `&branch=${branch}` : ''}`;
  const r = useQuery({ queryKey: ['report', name, qs], queryFn: () => api<Report>(`/reports/${name}?${qs}`) });
  const meta = REPORTS.find((x) => x[0] === name)!;
  const numeric = (c: Col) => ['money', 'int', 'num', 'percent'].includes(c.type ?? '');
  return (
    <div className="stack lg">
      <PageHead title={t('Reports', 'التقارير')} sub={t(meta[3] || meta[1], meta[4] || meta[2])}>
        <button className="btn secondary no-print" onClick={() => window.print()}><Printer size={16} /> {t('Print', 'طباعة')}</button>
        <button className="btn secondary no-print" data-testid="report-csv" onClick={() => downloadCsv(`/reports/${name}?${qs}&format=csv&lang=${t('en', 'ar')}`, `${name}.csv`).catch((e) => toast(errorMessage(e), 'error'))}><Download size={16} /> CSV</button>
      </PageHead>
      <div className="chips no-print">
        {REPORTS.map(([k, en, ar]) => (
          <button key={k} className={`chip ${k === name ? 'on' : ''}`} data-testid={`report-${k}`} onClick={() => setParams({ r: k })}>{t(en, ar)}</button>
        ))}
      </div>
      <div className="filters no-print">
        <DateRange value={range} onChange={setRange} />
        <BranchSelect value={branch} onChange={setBranch} />
      </div>
      <div className="card table-wrap">
        <div style={{ padding: '16px 18px 4px' }}>
          <h2>{t(meta[1], meta[2])}</h2>
          <div className="small muted">{date(range.from)} – {date(range.to)}</div>
        </div>
        {!r.data ? (
          <Loading />
        ) : r.data.rows.length ? (
          <table data-testid="report-table">
            <thead><tr>{r.data.columns.map((c) => <th key={c.key} className={`${numeric(c) ? 'right' : ''} ${c.key === 'due' ? 'tone-error' : ''}`}>{t(c.en, c.ar)}</th>)}</tr></thead>
            <tbody>
              {r.data.rows.map((row, i) => (
                <tr
                  key={i}
                  className={`${['net', 'gross_profit', 'net_profit'].includes(row.key) ? 'totals-row' : ''} ${name === 'sales-daily' ? 'click' : ''}`}
                  data-testid={name === 'sales-daily' ? `day-${row.day}` : undefined}
                  onClick={name === 'sales-daily' ? () => setDay(String(row.day).slice(0, 10)) : undefined}
                  title={name === 'sales-daily' ? t('See the day in detail', 'عرض تفاصيل اليوم') : undefined}
                >
                  {r.data!.columns.map((c, k) => (
                    <td key={c.key} className={`${numeric(c) || (c.key === 'value') ? 'right num' : ''} ${c.key === 'due' ? 'tone-error' : ''} ${k === 0 ? 'strong' : ''} ${typeof row[c.key] === 'number' && row[c.key] < 0 && (c.type === 'money' || c.key === 'value') ? 'tone-error' : ''}`}>{value(row, c)}</td>
                  ))}
                </tr>
              ))}
              {r.data.totals ? (
                <tr className="totals-row">
                  {r.data.columns.map((c, k) => <td key={c.key} className={`${numeric(c) ? 'right num' : ''} ${c.key === 'due' ? 'tone-error' : ''}`}>{k === 0 ? t('Total', 'الإجمالي') : r.data!.totals![c.key] !== undefined ? value(r.data!.totals, c) : ''}</td>)}
                </tr>
              ) : null}
            </tbody>
          </table>
        ) : (
          <Empty>{t('Nothing in this period.', 'لا بيانات في هذه الفترة.')}</Empty>
        )}
      </div>
      {name === 'sales-daily' && r.data?.rows.length ? <div className="small muted no-print">{t('Click a day to see its sales, payments, returns and expenses.', 'اضغط على يوم لعرض مبيعاته ومقبوضاته ومرتجعاته ومصاريفه.')}</div> : null}
      {day ? <DayDetailModal day={day} branch={branch} onClose={() => setDay(null)} /> : null}
    </div>
  );
}
