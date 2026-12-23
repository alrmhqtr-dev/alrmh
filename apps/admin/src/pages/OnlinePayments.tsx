import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { dateTime } from '../lib/format';
import { t } from '../lib/i18n';
import { Field, Input, Loading, Modal, PageHead, useToast } from '../ui';

type Mode = 'test' | 'live';
type Key = { saved: boolean; last4: string | null; saved_at: string | null; readable: boolean };
type Sadad = { merchant_id: string; website: string; mode: Mode; test: Key; live: Key; updated_at: string | null; updated_by: string | null; storage_ready: boolean; checkout: 'mock' | 'sadad' };
type Form = { merchant_id: string; website: string; mode: Mode; test_key: string | null; live_key: string | null };

const PANEL = 'https://panel.sadad.qa/auth/login';

/** SADAD merchant details and keys. A saved key is never shown again, only how it ends. */
export default function OnlinePayments() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['sadad'], queryFn: () => api<Sadad>('/payments/sadad') });
  const [f, setF] = useState<Form | null>(null);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fill = (d: Sadad) => setF({ merchant_id: d.merchant_id, website: d.website || 'app.alrmh.qa', mode: d.mode, test_key: '', live_key: '' });
  useEffect(() => {
    if (q.data) setF((cur) => cur ?? { merchant_id: q.data.merchant_id, website: q.data.website || 'app.alrmh.qa', mode: q.data.mode, test_key: '', live_key: '' });
  }, [q.data]);
  const close = () => {
    setAsking(false);
    setPassword('');
    setError(null);
  };
  const save = useMutation({
    mutationFn: () =>
      api<Sadad>('/payments/sadad', {
        method: 'PATCH',
        body: { merchant_id: f!.merchant_id, website: f!.website, mode: f!.mode, ...(f!.test_key !== '' ? { test_key: f!.test_key } : {}), ...(f!.live_key !== '' ? { live_key: f!.live_key } : {}), password },
      }),
    onSuccess: (d) => {
      qc.setQueryData(['sadad'], d);
      fill(d);
      close();
      toast(t('Saved.', 'تم الحفظ.'));
    },
    onError: (e) => setError(errorMessage(e)),
  });
  if (q.isError) return <div className="note">{errorMessage(q.error)}</div>;
  if (!q.data || !f) return <Loading />;
  const d = q.data;
  const set = (p: Partial<Form>) => setF({ ...f, ...p });
  const dirty = f.merchant_id !== d.merchant_id || f.website !== d.website || f.mode !== d.mode || f.test_key !== '' || f.live_key !== '';

  const keyField = (mode: Mode) => {
    const k = d[mode];
    const field = `${mode}_key` as const;
    const v = f[field];
    const name = mode === 'test' ? t('Test secret key', 'المفتاح السري التجريبي') : t('Live secret key', 'المفتاح السري الفعلي');
    const removing = v === null;
    const status = removing
      ? t('Will be removed when you save.', 'سيُزال عند الحفظ.')
      : !k.saved
        ? t('Not set yet.', 'لم يُضف بعد.')
        : !k.readable
          ? t("Saved, but it can't be read any more. Paste it again.", 'محفوظ لكن تعذّرت قراءته. ألصقه مجددًا.')
          : t(`Saved: ends in ${k.last4}, ${dateTime(k.saved_at!)}. Paste a new key to replace it.`, `محفوظ: ينتهي بـ ${k.last4}، ${dateTime(k.saved_at!)}. ألصق مفتاحًا جديدًا لاستبداله.`);
    return (
      <div className="stack" style={{ gap: 8 }}>
        <Field label={name} hint={<span data-testid={`${mode}-key-status`}>{status}</span>}>
          <Input data-testid={`${mode}-key`} type="password" dir="ltr" autoComplete="new-password" spellCheck={false} disabled={!d.storage_ready || removing} placeholder={k.saved ? '••••••••••••' : ''} value={v ?? ''} onChange={(e) => set({ [field]: e.target.value })} />
        </Field>
        {k.saved ? (
          <div>
            <button className="btn sm secondary" data-testid={`${mode}-key-remove`} onClick={() => set({ [field]: removing ? '' : null })}>
              {removing ? t('Keep the saved key', 'الإبقاء على المفتاح') : mode === 'test' ? t('Remove test key', 'إزالة المفتاح التجريبي') : t('Remove live key', 'إزالة المفتاح الفعلي')}
            </button>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="stack lg">
      <PageHead title={t('Online payments (SADAD)', 'الدفع الإلكتروني (سداد)')} sub={t('The SADAD account customers pay into from the app.', 'حساب سداد الذي يدفع إليه العملاء من التطبيق.')}>
        <a className="btn secondary" href={PANEL} target="_blank" rel="noreferrer"><ExternalLink size={16} /> {t('SADAD panel', 'لوحة سداد')}</a>
        <button className="btn" data-testid="sadad-save" disabled={!dirty} onClick={() => setAsking(true)}>{t('Save', 'حفظ')}</button>
      </PageHead>
      <div className="stack" style={{ maxWidth: 880, gap: 16 }}>
        {!d.storage_ready ? (
          <div className="note" role="alert" data-testid="sadad-storage">
            {t('Keys can’t be saved yet: add SETTINGS_KEY to the API’s variables on Railway first. It encrypts the keys in the database.', 'لا يمكن حفظ المفاتيح بعد: أضف SETTINGS_KEY إلى متغيرات الخادم في Railway أولًا، فهو يشفّر المفاتيح في قاعدة البيانات.')}
          </div>
        ) : null}
        <div className="note" data-testid="sadad-checkout">
          {d.checkout === 'mock'
            ? t('The app still uses the built-in test payment page. These details are saved for the SADAD connection and don’t change checkout yet.', 'ما زال التطبيق يستخدم صفحة الدفع التجريبية المدمجة. تُحفظ هذه البيانات لربط سداد ولا تغيّر الدفع حاليًا.')
            : t('The SADAD connection isn’t finished, so the app can’t take online payments yet.', 'لم يكتمل ربط سداد بعد، لذا لا يستقبل التطبيق الدفع الإلكتروني حاليًا.')}
        </div>
        <div className="card pad stack lg">
          <h2>{t('Merchant', 'التاجر')}</h2>
          <div className="grid k2">
            <Field label={t('Merchant ID', 'رقم التاجر')} hint={t('In the SADAD panel, under Payment Gateway.', 'في لوحة سداد ضمن Payment Gateway.')}>
              <Input data-testid="sadad-mid" dir="ltr" inputMode="numeric" autoComplete="off" value={f.merchant_id} onChange={(e) => set({ merchant_id: e.target.value })} />
            </Field>
            <Field label={t('Website domain', 'نطاق الموقع')} hint={t('The same domain you gave SADAD for the keys.', 'النطاق نفسه الذي سجلته في سداد للمفاتيح.')}>
              <Input data-testid="sadad-website" dir="ltr" autoComplete="off" value={f.website} onChange={(e) => set({ website: e.target.value })} />
            </Field>
          </div>
          <div className="divider" />
          <h2>{t('Secret keys', 'المفاتيح السرية')}</h2>
          <div className="grid k2" style={{ alignItems: 'start' }}>
            {keyField('test')}
            {keyField('live')}
          </div>
          <div className="small muted">{t('Keys are encrypted and can’t be viewed after saving.', 'تُشفَّر المفاتيح ولا يمكن عرضها بعد الحفظ.')}</div>
          <div className="divider" />
          <h2>{t('Keys to use', 'المفاتيح المستخدمة')}</h2>
          <div className="stack" role="radiogroup" aria-label={t('Keys to use', 'المفاتيح المستخدمة')} style={{ gap: 10 }}>
            <label className="check"><input type="radio" name="sadad-mode" data-testid="mode-test" checked={f.mode === 'test'} onChange={() => set({ mode: 'test' })} /> {t('Test: no money moves', 'تجريبي: بدون أموال حقيقية')}</label>
            <label className="check"><input type="radio" name="sadad-mode" data-testid="mode-live" checked={f.mode === 'live'} onChange={() => set({ mode: 'live' })} /> {t('Live: customers are charged', 'فعلي: يُخصم من العملاء')}</label>
          </div>
        </div>
        {d.updated_at ? <div className="small muted">{t(`Last changed by ${d.updated_by}, ${dateTime(d.updated_at)}`, `آخر تعديل: ${d.updated_by}، ${dateTime(d.updated_at)}`)}</div> : null}
      </div>
      {asking ? (
        <Modal
          title={t('Confirm with your password', 'أكّد بكلمة المرور')}
          onClose={close}
          footer={
            <>
              <button className="btn secondary" onClick={close}>{t('Cancel', 'إلغاء')}</button>
              <button className="btn" data-testid="sadad-confirm" disabled={!password || save.isPending} onClick={() => save.mutate()}>{t('Save', 'حفظ')}</button>
            </>
          }
        >
          <div className="secondary">
            {f.mode === 'live' && d.mode !== 'live'
              ? t('You are switching to the live keys. Once SADAD is connected, customers will be charged real money.', 'أنت تنتقل إلى المفاتيح الفعلية. بعد ربط سداد سيُخصم من العملاء فعليًا.')
              : t('These details decide where customers’ payments go.', 'هذه البيانات تحدد وجهة مدفوعات العملاء.')}
          </div>
          <Field label={t('Your admin password', 'كلمة مرور حسابك')} error={error}>
            <Input data-testid="sadad-password" type="password" dir="ltr" autoComplete="current-password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} onKeyDown={(e) => e.key === 'Enter' && password && !save.isPending && save.mutate()} />
          </Field>
        </Modal>
      ) : null}
    </div>
  );
}
