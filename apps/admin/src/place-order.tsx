import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api, errorMessage } from './lib/api';
import { RELATION, money, num } from './lib/format';
import { L, t } from './lib/i18n';
import { Field, Input, Modal, Select, TextArea, useToast, confirmDelete } from './ui';
import { thobePoints, type PointsRule } from './lib/points';
import { ClothSelect, MetresInput, cleanNotes, drawnStyles, thobePrice, validMetres, type Cloth, type Style } from './thobe-options';
import { styleNotesOf } from './measure';

type Catalogue = {
  collars: (Style & { active: boolean })[];
  cuffs: (Style & { active: boolean })[];
  fabrics: (Cloth & { active: boolean })[];
};
type Customer = {
  id: string;
  name: string | null;
  family: { id: string; name: string; relation: string; latest: unknown | null; styles?: Record<string, string> | null; last_thobe?: { style_notes?: Record<string, string> | null } | null }[];
  addresses: { id: string; label: string; line1: string; area: string; is_default: boolean }[];
  tier: { tier: { name_en: string; name_ar: string; points_per_thobe: number } };
};
/** One kind of thobe: cloth, length and how many. The collar, cuff and detail remarks are the person's, from the Measurements page. */
type Line = { fabricId: string; metres: string; qty: number; remarks: string };
const blank = (): Line => ({ fabricId: '', metres: '', qty: 1, remarks: '' });

/**
 * The order a customer places at their visit. They chose the type (collar) and
 * the cloth with the tailor and paid on the card machine; the order then shows
 * in their app and earns points for their tier.
 */
export function PlaceOrderModal({
  customerId,
  memberId,
  appointmentId,
  branchId,
  onClose,
}: {
  customerId: string;
  memberId?: string;
  appointmentId?: string;
  branchId?: string | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const cat = useQuery({ queryKey: ['catalogue'], queryFn: () => api<Catalogue>('/catalogue') });
  const cust = useQuery({ queryKey: ['customer', customerId], queryFn: () => api<Customer>(`/customers/${customerId}`) });
  const rule = useQuery({ queryKey: ['settings'], queryFn: () => api<{ points: PointsRule }>('/settings') }).data?.points;
  const branches = useQuery({ queryKey: ['branches'], queryFn: () => api<{ id: string; name_en: string; name_ar: string; active: boolean }[]>('/branches') });
  const [member, setMember] = useState(memberId ?? '');
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [branch, setBranch] = useState(branchId ?? '');
  const [paid, setPaid] = useState(false);

  const collars = (cat.data?.collars ?? []).filter((c) => c.active);
  const cuffs = (cat.data?.cuffs ?? []).filter((c) => c.active);
  const details = useQuery({ queryKey: ['pos-items'], queryFn: () => api<{ details: Style[] }>('/pos/items') }).data?.details ?? [];
  const options = { collars, cuffs, details };
  const fabrics = (cat.data?.fabrics ?? []).filter((f) => f.active);
  const memberId_ = member || cust.data?.family[0]?.id || '';
  const branchId_ = branch || branches.data?.find((b) => b.active)?.id || '';
  const subtotal = Math.round(lines.reduce((a, l) => a + thobePrice(fabrics.find((f) => f.id === l.fabricId), l.metres) * (Number(l.qty) || 0), 0) * 100) / 100;
  const total = subtotal;
  const thobes = lines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
  const pts = lines.reduce((a, l) => a + (Number(l.qty) || 0) * thobePoints(l.metres, rule), 0);
  const complete = lines.every((l) => l.fabricId && validMetres(l.metres) && Number(l.qty) >= 1) && memberId_ && branchId_;
  const member_ = useMemo(() => cust.data?.family.find((f) => f.id === memberId_), [cust.data, memberId_]);

  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  const place = useMutation({
    mutationFn: () =>
      api<{ orderId: string; number: string; total: number; pointsToEarn: number }>(`/customers/${customerId}/orders`, {
        body: {
          memberId: memberId_,
          lines: lines.map((l) => {
            // Every thobe is written up with the person's remarks as saved on the Measurements page.
            const notes = styleNotesOf(member_?.styles ?? member_?.last_thobe?.style_notes);
            const d = drawnStyles(options, notes);
            return { collarId: d.collar?.id ?? null, cuffId: d.cuff?.id ?? null, fabricId: l.fabricId, metres: Number(l.metres), pocket: d.pocket, styleNotes: cleanNotes(notes), qty: Number(l.qty), remarks: l.remarks.trim() || null };
          }),
          branchId: branchId_,
          appointmentId,
          paidByCard: paid,
        },
      }),
    onSuccess: (r) => {
      toast(t(`Order #${r.number} placed. It's in the customer's app now.`, `تم تسجيل الطلب #${r.number} ويظهر في تطبيق العميل الآن.`));
      qc.invalidateQueries();
      onClose();
      navigate(`/orders/${r.orderId}`);
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <Modal
      wide
      title={`${t('New order', 'طلب جديد')}${cust.data?.name ? ` · ${cust.data.name}` : ''}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn secondary" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
          <button className="btn pay" data-testid="place-order" disabled={!complete || !paid || place.isPending} onClick={() => place.mutate()}>
            {t('Place order', 'تسجيل الطلب')} · {money(total)}
          </button>
        </>
      }
    >
      <div className="grid k2">
        <Field label={t('Thobes for', 'الثياب لـ')}>
          <Select data-testid="po-member" value={memberId_} onChange={(e) => setMember(e.target.value)}>
            {(cust.data?.family ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({RELATION[m.relation]})
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Tier', 'الفئة')}>
          <Input disabled value={cust.data ? `${L(cust.data.tier.tier)} · ${rule ? t(`${rule.thobe_long} pts a thobe (${rule.thobe_long_from_m} m+), ${rule.thobe_short} below`, `${rule.thobe_long} نقطة للثوب (${rule.thobe_long_from_m} م فأكثر)، ${rule.thobe_short} لأقل`) : ''}` : ''} />
        </Field>
      </div>
      {member_ && !member_.latest ? <div className="note">{t(`No measurements saved for ${member_.name} yet. Record them first so the workshop has them.`, `لا توجد مقاسات محفوظة لـ ${member_.name}. سجّلها أولًا لتصل للورشة.`)}</div> : null}

      <div className="stack" style={{ gap: 8 }}>
        {lines.map((l, i) => {
          const cloth = fabrics.find((f) => f.id === l.fabricId);
          return (
            <div key={i} className="card pad stack" style={{ gap: 10 }}>
              <div className="row spread">
                <span className="overline">{t('Thobe', 'ثوب')} {lines.length > 1 ? i + 1 : ''}</span>
                {lines.length > 1 ? (
                  <button className="btn ghost icon-btn del" data-testid={`po-remove-${i}`} aria-label={t('Remove line', 'حذف السطر')} onClick={async () => (await confirmDelete(t('this thobe', 'هذا الثوب'))) && setLines((ls) => ls.filter((_, k) => k !== i))}>
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </div>
              <div className="grid" style={{ gridTemplateColumns: 'minmax(180px, 2fr) auto 90px', alignItems: 'start' }}>
                <ClothSelect cloths={fabrics} value={l.fabricId} testid={`po-cloth-${i}`} onChange={(f) => set(i, { fabricId: f?.id ?? '', metres: f ? Number(f.metres_per_thobe || 3.5).toFixed(2) : '' })} />
                <MetresInput value={l.metres} onChange={(v) => set(i, { metres: v })} testid={`po-metres-${i}`} />
                <Field label={t('Thobes', 'الثياب')}>
                  <Input data-testid={`po-qty-${i}`} type="number" min={1} max={20} value={l.qty} onChange={(e) => set(i, { qty: e.target.value as any })} />
                </Field>
              </div>
              {cloth && validMetres(l.metres) ? <div className="small secondary">{num(Number(l.metres))} {t('m', 'م')} × {money(cloth.price)} = <b className="num">{money(thobePrice(cloth, l.metres))}</b> {t('a thobe', 'للثوب')}</div> : null}
              <Field label={t('Notes for the tailor', 'ملاحظات للخياط')}>
                <TextArea className="input notes" maxLength={1000} value={l.remarks} onChange={(e) => set(i, { remarks: e.target.value })} />
              </Field>
            </div>
          );
        })}
        {lines.length < 10 ? (
          <button className="btn sm secondary" style={{ alignSelf: 'flex-start' }} data-testid="po-add-line" onClick={() => setLines((ls) => [...ls, blank()])}>
            <Plus size={14} /> {t('Another type or cloth', 'نوع أو قماش آخر')}
          </button>
        ) : null}
      </div>

      <Field label={t('Collect from', 'الاستلام من')} hint={t("Thobes are collected from the branch when they're ready.", 'تُستلم الثياب من الفرع عند جاهزيتها.')}>
        <Select data-testid="po-branch" value={branchId_} onChange={(e) => setBranch(e.target.value)}>
          {(branches.data ?? []).filter((b) => b.active).map((b) => <option key={b.id} value={b.id}>{L(b)}</option>)}
        </Select>
      </Field>

      <div className="card pad" style={{ background: 'var(--subtle)' }}>
        <div className="row spread"><span className="secondary">{num(thobes)} {t('thobes', 'ثوب')}</span><span className="num">{money(subtotal)}</span></div>
        <div className="row spread strong"><span>{t('Total', 'الإجمالي')}</span><span className="num" data-testid="po-total">{money(total)}</span></div>
        <div className="small muted">{t(`Earns ${num(pts)} points when collected.`, `يكسب ${num(pts)} نقطة عند الاستلام.`)}</div>
      </div>

      <label className="check">
        <input type="checkbox" data-testid="po-paid" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> {t(`${money(total)} was paid on the card machine`, `تم دفع ${money(total)} عبر جهاز البطاقة`)}
      </label>
    </Modal>
  );
}
