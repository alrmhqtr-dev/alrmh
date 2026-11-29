import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Ruler, Trash2 } from 'lucide-react';
import { api, errorMessage } from './lib/api';
import { date, money, num, phone, RELATION } from './lib/format';
import { t } from './lib/i18n';
import { Field, Input, Loading, Select, TextArea, useToast } from './ui';
import { ClothSelect, MetresInput, cleanNotes, drawnStyles, thobePrice, validMetres, type Cloth, type StyleNotes, type StyleOptions } from './thobe-options';
import { MeasureScreen, styleNotesOf, type Measurement } from './measure';

type Cust = { id: string; name: string | null; phone: string };
type Member = {
  id: string; name: string; relation: string; size: string;
  latest: Measurement | null;
  /** The person's last thobe, to start from the same remarks again. */
  last_thobe?: { style_notes?: Record<string, string> | null } | null;
  /** The collar, cuff and detail remarks: saved on the Measurements page, or the last thobe's, whichever is newer. */
  styles?: Record<string, string> | null;
};
type CustomerFull = { family: Member[] };
export type ThobeLineIn = { memberId: string; collarId: string | null; cuffId: string | null; fabricId: string; metres: number; pocket: boolean; styleNotes: StyleNotes | null; qty: number; remarks: string | null };
/** One cloth on the thobe page: which cloth, the metres a thobe and how many thobes. */
type ClothRow = { key: string; fabricId: string; metres: string; qty: string };
const newRow = (): ClothRow => ({ key: Math.random().toString(36).slice(2), fabricId: '', metres: '', qty: '1' });
const rowOk = (r: ClothRow) => Boolean(r.fabricId) && validMetres(r.metres) && Number.isInteger(Number(r.qty)) && Number(r.qty) >= 1 && Number(r.qty) <= 50;

/**
 * Thobes at the counter for the sale's customer. The thobe page: who they're for (with a Measurements
 * button) and the cloths: one or more, each with its length and how many thobes, all made to the same
 * measurements. The measurements, with every collar, cuff and detail and the preview, are on the
 * Measurements page, opened from that button.
 */
export function ThobeDesk({
  items,
  customer,
  onCustomer,
  onAdd,
}: {
  items: StyleOptions & { fabrics: (Cloth & { stock: number | null })[] };
  customer: Cust | null;
  onCustomer: (c: Cust | null) => void;
  onAdd: (line: ThobeLineIn) => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [screen, setScreen] = useState<'thobe' | 'measure'>('thobe');
  const [memberId, setMemberId] = useState('');
  const [addMember, setAddMember] = useState<{ name: string; relation: string; size: string } | null>(null);
  const [rows, setRows] = useState<ClothRow[]>(() => [newRow()]);
  const [remarks, setRemarks] = useState('');

  const cust = useQuery({ queryKey: ['customer', customer?.id], queryFn: () => api<CustomerFull>(`/customers/${customer!.id}`), enabled: Boolean(customer) });
  const family = cust.data?.family ?? [];
  const member = family.find((m) => m.id === (memberId || family[0]?.id));

  const measured = Boolean(member?.latest);
  // The person's collar, cuff and detail remarks, as saved on the Measurements page.
  const notes = useMemo(() => styleNotesOf(member?.styles ?? member?.last_thobe?.style_notes), [member]);
  const drawn = drawnStyles(items, notes);
  const written = Object.values(notes).filter((v) => v.trim()).length;
  const clothOf = (r: ClothRow) => items.fabrics.find((f) => f.id === r.fabricId);
  const ready = Boolean(member) && measured && rows.every(rowOk);
  const count = rows.reduce((a, r) => a + (rowOk(r) ? Number(r.qty) : 0), 0);
  const total = Math.round(rows.reduce((a, r) => a + (rowOk(r) ? thobePrice(clothOf(r), r.metres) * Number(r.qty) : 0), 0) * 100) / 100;
  const missing = useMemo(
    () => [!measured ? t('measurements', 'المقاسات') : null, rows.some((r) => !r.fabricId) ? t('cloth', 'القماش') : null].filter(Boolean) as string[],
    [measured, rows],
  );
  const setRow = (key: string, patch: Partial<ClothRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const add = () => {
    if (!member || !ready) return;
    // Every cloth is its own line in the sale; all of them are made to this person's measurements.
    for (const r of rows)
      onAdd({
        memberId: member.id,
        collarId: drawn.collar?.id ?? null,
        cuffId: drawn.cuff?.id ?? null,
        fabricId: r.fabricId,
        metres: Number(r.metres),
        pocket: drawn.pocket,
        styleNotes: cleanNotes(notes),
        qty: Math.trunc(Number(r.qty)),
        remarks: remarks.trim() || null,
      });
    toast(t(`${count} thobe(s) added to the sale.`, `أضيف ${count} ثوب إلى الفاتورة.`));
    setRows([newRow()]);
    setRemarks('');
  };
  const saveMember = async () => {
    try {
      const m = await api<{ id: string }>(`/customers/${customer!.id}/members`, { body: addMember });
      await qc.invalidateQueries({ queryKey: ['customer', customer!.id] });
      setMemberId(m.id);
      setAddMember(null);
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  if (!customer) return null;
  if (!cust.data) return <Loading />;

  /* ---------- measurements: the Measurements page, the same one as everywhere else ---------- */
  if (screen === 'measure' && member)
    return (
      <div data-testid="thobe-measure">
        <MeasureScreen
          key={member.id}
          memberId={member.id}
          memberName={member.name}
          previous={member.latest}
          styles={member.styles ?? member.last_thobe?.style_notes}
          styleOptions={items}
          onlyIfChanged
          backLabel={t('Back to the thobe', 'رجوع إلى الثوب')}
          onClose={() => setScreen('thobe')}
        />
      </div>
    );

  /* ---------- the thobe page ---------- */
  return (
    <div className="thobe-desk" data-testid="thobe-desk">
      <div className="stack">
        <div className="card pad stack">
          <div className="row spread">
            <h2>{t('Customer', 'العميل')}</h2>
            <button className="btn sm ghost" data-testid="thobe-change-customer" onClick={() => onCustomer(null)}>{t('Change', 'تغيير')}</button>
          </div>
          <div><bdi className="strong">{customer.name ?? '—'}</bdi> <span className="small muted num">{phone(customer.phone)}</span></div>
          <Field label={t('Thobes for', 'الثياب لـ')}>
            <div className="chips">
              {family.map((m) => (
                <button key={m.id} className={`chip ${member?.id === m.id ? 'on' : ''}`} data-testid={`thobe-member-${m.id}`} onClick={() => setMemberId(m.id)}>
                  {m.name} · {RELATION[m.relation]}
                </button>
              ))}
              <button className="chip" onClick={() => setAddMember({ name: '', relation: 'son', size: 'adult' })}><Plus size={13} /> {t('Person', 'شخص')}</button>
            </div>
          </Field>
          {addMember ? (
            <div className="row wrap" style={{ gap: 8 }}>
              <Input placeholder={t('Name', 'الاسم')} value={addMember.name} onChange={(e) => setAddMember({ ...addMember, name: e.target.value })} style={{ maxWidth: 180 }} autoFocus />
              <Select value={addMember.relation} onChange={(e) => setAddMember({ ...addMember, relation: e.target.value })} style={{ maxWidth: 130 }}>
                {['father', 'son', 'brother', 'friend', 'other'].map((r) => <option key={r} value={r}>{RELATION[r]}</option>)}
              </Select>
              <Select value={addMember.size} onChange={(e) => setAddMember({ ...addMember, size: e.target.value })} style={{ maxWidth: 110 }}>
                <option value="adult">{t('Adult', 'بالغ')}</option>
                <option value="child">{t('Child', 'طفل')}</option>
              </Select>
              <button className="btn sm" disabled={!addMember.name.trim()} onClick={saveMember}>{t('Add', 'إضافة')}</button>
              <button className="btn sm ghost" onClick={() => setAddMember(null)}>{t('Cancel', 'إلغاء')}</button>
            </div>
          ) : null}
          {/* Measurements are on the Measurements page only. */}
          <div className="row spread measure-button-row">
            <button className="btn secondary" data-testid="thobe-measurements" disabled={!member} onClick={() => setScreen('measure')}>
              <Ruler size={16} /> {t('Measurements', 'المقاسات')}
            </button>
            <span className={`small ${measured ? 'secondary' : 'tone-error strong'}`} data-testid="thobe-measured-on">
              {member?.latest ? `${t('Taken', 'أُخذت')} ${date(member.latest.taken_at)}` : t('Not taken yet', 'لم تؤخذ بعد')}
              {written ? <span className="secondary" data-testid="thobe-remarks-count"> · {t(`${written} style remarks`, `${written} ملاحظات على التفصيل`)}</span> : null}
            </span>
          </div>
        </div>

      </div>
      {/* The cloths and how many of each. Measurements, the collar, cuff and details, and the preview are on the Measurements page. */}
      <div className="stack">
        <div className="card pad stack">
          <div className="row spread">
            <h2>{t('Cloth', 'القماش')}</h2>
            <span className="small secondary">{t('Every cloth is made to the same measurements.', 'تُفصَّل كل الأقمشة على المقاسات نفسها.')}</span>
          </div>
          {rows.map((r, i) => {
            const cloth = clothOf(r);
            const id = i === 0 ? '' : `-${i}`;
            return (
              <div key={r.key} className="stack cloth-row" style={{ gap: 4 }} data-testid={`thobe-cloth-row-${i}`}>
                <div className="thobe-row">
                  <ClothSelect cloths={items.fabrics} value={r.fabricId} testid={`thobe-fabric${id}`} onChange={(f) => setRow(r.key, { fabricId: f?.id ?? '', metres: f ? Number(f.metres_per_thobe || 3.5).toFixed(2) : '' })} />
                  <MetresInput value={r.metres} onChange={(v) => setRow(r.key, { metres: v })} testid={`thobe-metres${id}`} />
                  <Field label={t('Thobes', 'عدد الثياب')}><Input data-testid={`thobe-qty${id}`} style={{ width: 84 }} type="number" min={1} max={50} value={r.qty} onChange={(e) => setRow(r.key, { qty: e.target.value })} /></Field>
                  {rows.length > 1 ? (
                    <button type="button" className="btn sm ghost cloth-row-remove" data-testid={`thobe-cloth-remove-${i}`} aria-label={t('Remove this cloth', 'حذف هذا القماش')} title={t('Remove this cloth', 'حذف هذا القماش')} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><Trash2 size={15} /></button>
                  ) : null}
                </div>
                {cloth && validMetres(r.metres) ? (
                  <div className="small secondary" data-testid={`thobe-price${id}`}>
                    {num(Number(r.metres))} {t('m', 'م')} × {money(cloth.price)} = <b className="num">{money(thobePrice(cloth, r.metres))}</b> {t('a thobe', 'للثوب')}
                    {Number(r.qty) > 1 && rowOk(r) ? <> · {num(Number(r.qty))} × = <b className="num">{money(Math.round(thobePrice(cloth, r.metres) * Number(r.qty) * 100) / 100)}</b></> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
          <div className="row spread wrap">
            <button type="button" className="btn sm secondary" data-testid="thobe-add-cloth" disabled={rows.length >= 12} onClick={() => setRows((rs) => [...rs, newRow()])}>
              <Plus size={14} /> {t('Another cloth', 'قماش آخر')}
            </button>
            {rows.length > 1 && count ? <span className="small strong" data-testid="thobe-cloth-total">{t(`${count} thobes`, `${count} ثوب`)} · <span className="num">{money(total)}</span></span> : null}
          </div>
          <Field label={t('Notes for the tailor', 'ملاحظات للخياط')}>
            <TextArea className="input notes" data-testid="thobe-remarks" maxLength={1000} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder={t('e.g. looser sleeves', 'مثال: أكمام أوسع')} />
          </Field>
          <div className="row spread wrap">
            <span className="small tone-error">{missing.length ? `${t('Still needed:', 'مطلوب:')} ${missing.join('، ')}` : ''}</span>
            <button className="btn" data-testid="thobe-add" disabled={!ready} onClick={add}>
              <Plus size={16} /> {t('Add thobes to the sale', 'أضف الثياب إلى الفاتورة')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
