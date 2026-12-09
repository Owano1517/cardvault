import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Tag, Award, CircleDollarSign, Undo2, RefreshCw, Calendar, Clock, StickyNote } from 'lucide-react';
import { useCards } from '../lib/store';
import { annualized, GRADES, heldDays, isGraded, pnl } from '../lib/cards';
import { money, pct, date, today, cardSubtitle } from '../lib/format';
import { Delta, Field, GradeBadge, Modal, MoneyInput, Select, StatusBadge, useTitle } from '../components/ui';
import CardArt from '../components/CardArt';
import NotFound from './NotFound';
import { IDENTIFY_URL, fetchPrices, priceFor } from '../lib/identify';
import { PriceLine } from './CardForm';

const FEE_RATE = 0.1325; // typical marketplace final-value fee
const SHIP = 4.5;

function Stat({ label, value, sub, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-ink-900/60 p-4">
      <div className="flex items-center gap-1.5 label">{Icon && <Icon className="size-3.5" />}{label}</div>
      <div className="num mt-2 text-base font-semibold">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

function FlipMath({ card }) {
  const basis = card.status === 'Sold' ? card.soldPrice : card.status === 'Listed' ? card.askingPrice : card.marketValue;
  const label = card.status === 'Sold' ? 'Sale price' : card.status === 'Listed' ? 'Asking price' : 'Market value';
  if (basis == null) return null;
  const fees = basis * FEE_RATE;
  const net = basis - fees - SHIP - card.buyPrice;
  const rows = [
    [label, money(basis, { cents: true })],
    [`Marketplace fees (${(FEE_RATE * 100).toFixed(2)}%)`, `−${money(fees, { cents: true })}`],
    ['Shipping & supplies', `−${money(SHIP, { cents: true })}`],
    ['Cost basis', `−${money(card.buyPrice, { cents: true })}`],
  ];
  return (
    <section className="panel p-6">
      <h2 className="font-semibold">Flip math</h2>
      <p className="mt-0.5 text-xs text-muted">{card.status === 'Sold' ? 'Estimated net on this sale' : 'What you’d clear if it sold today'}</p>
      <dl className="mt-5 space-y-3 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="num">{v}</dd></div>
        ))}
        <div className="my-1 h-px bg-line" />
        <div className="flex items-center justify-between gap-4">
          <dt className="font-medium">Net profit</dt>
          <dd className={`num text-lg font-semibold ${net >= 0 ? 'text-gain' : 'text-loss'}`}>{money(net, { sign: true, cents: true })}</dd>
        </div>
        <div className="flex justify-between gap-4 text-xs"><dt className="text-dim">Break-even sale price</dt><dd className="num text-muted">{money((card.buyPrice + SHIP) / (1 - FEE_RATE), { cents: true })}</dd></div>
      </dl>
    </section>
  );
}

const ACTIONS = {
  list: { title: 'List for sale', cta: 'Create listing' },
  sell: { title: 'Record sale', cta: 'Mark as sold' },
  grade: { title: 'Send to grading', cta: 'Send to grading' },
  graded: { title: 'Grades are back', cta: 'Save grade' },
  value: { title: 'Update market value', cta: 'Update value' },
  delete: { title: 'Delete card', cta: 'Delete' },
  unsell: { title: 'Undo this sale?', cta: 'Undo sale' },
};

function ActionModal({ action, card, onClose }) {
  const { updateCard, deleteCard } = useCards();
  const nav = useNavigate();
  const [form, setForm] = useState(() => ({
    askingPrice: card.askingPrice ?? Math.round((card.marketValue ?? card.buyPrice) * 1.15),
    soldPrice: card.soldPrice ?? card.askingPrice ?? card.marketValue ?? null,
    soldDate: card.soldDate ?? today(),
    marketValue: card.marketValue ?? card.buyPrice,
    condition: isGraded(card) ? card.condition : 'PSA 10',
    grader: 'PSA',
  }));
  if (!action) return null;
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const meta = ACTIONS[action];

  const submit = (e) => {
    e.preventDefault();
    if (action === 'list') updateCard(card.id, { status: 'Listed', askingPrice: form.askingPrice });
    if (action === 'sell') updateCard(card.id, { status: 'Sold', soldPrice: form.soldPrice, soldDate: form.soldDate, marketValue: form.soldPrice });
    if (action === 'grade') updateCard(card.id, { status: 'Grading', condition: 'Raw', notes: [card.notes, `Submitted to ${form.grader} on ${date(today())}.`].filter(Boolean).join('\n') });
    if (action === 'graded') updateCard(card.id, { status: 'Owned', condition: form.condition, marketValue: form.marketValue });
    if (action === 'value') updateCard(card.id, { marketValue: form.marketValue });
    if (action === 'delete') { deleteCard(card.id); nav('/collection', { replace: true }); }
    if (action === 'unsell') updateCard(card.id, { status: 'Owned', soldPrice: null, soldDate: null });
    onClose();
  };

  const invalid = (action === 'list' && !(form.askingPrice > 0)) || (action === 'sell' && (!(form.soldPrice > 0) || !form.soldDate || form.soldDate < card.buyDate || form.soldDate > today())) || ((action === 'value' || action === 'graded') && !(form.marketValue >= 0));
  const profit = action === 'sell' && form.soldPrice ? form.soldPrice - card.buyPrice : null;

  return (
    <Modal open onClose={onClose} title={meta.title}>
      <form onSubmit={submit} className="space-y-4">
        {action === 'list' && (
          <Field label="Asking price" hint={`Market value ${money(card.marketValue)} · cost ${money(card.buyPrice)}`}>
            <MoneyInput autoFocus value={form.askingPrice} onChange={set('askingPrice')} />
          </Field>
        )}
        {action === 'sell' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Sold price"><MoneyInput autoFocus value={form.soldPrice} onChange={set('soldPrice')} /></Field>
              <Field label="Sold date"><input type="date" className="field" value={form.soldDate} min={card.buyDate} max={today()} onChange={(e) => set('soldDate')(e.target.value)} /></Field>
            </div>
            {form.soldDate && form.soldDate < card.buyDate && <p className="-mt-1 text-xs text-loss">Sold date can’t be before you bought it ({date(card.buyDate)}).</p>}
            {form.soldDate > today() && <p className="-mt-1 text-xs text-loss">Sold date can’t be in the future.</p>}
            {profit != null && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-ink-900/60 px-4 py-3 text-sm">
                <span className="text-muted">Gross profit</span><Delta value={profit} percent={profit / card.buyPrice} size="lg" />
              </div>
            )}
          </>
        )}
        {action === 'grade' && (
          <Field label="Grading company"><Select value={form.grader} onChange={set('grader')} options={['PSA', 'BGS', 'SGC', 'CGC']} /></Field>
        )}
        {action === 'graded' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Grade received"><Select value={form.condition} onChange={set('condition')} options={GRADES.filter((g) => g !== 'Raw')} /></Field>
            <Field label="New market value"><MoneyInput value={form.marketValue} onChange={set('marketValue')} /></Field>
          </div>
        )}
        {action === 'value' && (
          <Field label="Market value" hint="Use recent sold comps for the same grade and parallel.">
            <MoneyInput autoFocus value={form.marketValue} onChange={set('marketValue')} />
          </Field>
        )}
        {action === 'unsell' && <p className="text-sm text-muted">This moves the card back to <span className="text-fg">Owned</span> and erases the sale record: sold for <span className="num text-fg">{money(card.soldPrice)}</span> on <span className="text-fg">{date(card.soldDate)}</span>. Profit & Loss will no longer count it.</p>}
        {action === 'delete' && <p className="text-sm text-muted">Permanently remove <span className="text-fg">{card.year} {card.set} {card.player}</span> from your vault? This can’t be undone.</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={invalid} className={action === 'delete' || action === 'unsell' ? 'btn-danger' : 'btn-primary'}>{meta.cta}</button>
        </div>
      </form>
    </Modal>
  );
}

// Recent eBay sales for a card that was matched in the card database when it was scanned.
function SalesPanel({ card }) {
  const { updateCard } = useCards();
  const [state, setState] = useState({ status: 'idle' });
  const check = card.priceCheck;
  const refresh = async () => {
    setState({ status: 'working' });
    try {
      const price = priceFor(await fetchPrices(card.catalogId, card.catalogParallelId), card.condition);
      updateCard(card.id, { priceCheck: price ? { ...price, checked: today() } : null });
      setState({ status: price ? 'idle' : 'none' });
    } catch (err) {
      setState({ status: 'error', message: `Couldn’t get prices (${err.message}).` });
    }
  };
  const stale = check && check.grade !== card.condition; // graded since the last check
  return (
    <section className="panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Recent sales</h2>
          <p className="mt-0.5 text-xs text-muted">{check ? `Checked ${date(check.checked)}${stale ? ` for ${check.grade}: check again for ${card.condition}` : ''}` : 'From eBay sold auctions'}</p>
        </div>
        <button onClick={refresh} disabled={state.status === 'working'} className="btn-ghost !py-2 text-xs">
          <RefreshCw className={`size-3.5 ${state.status === 'working' ? 'animate-spin' : ''}`} />Check latest prices
        </button>
      </div>
      <div className="mt-3 text-sm" aria-live="polite">
        {check && !stale && <PriceLine price={check} />}
        {state.status === 'none' && <p className="text-xs text-muted">No recent eBay sales found for this card{card.condition !== 'Raw' ? ` at ${card.condition}` : ''}.</p>}
        {state.status === 'error' && <p className="text-xs text-loss">{state.message}</p>}
        {check && !stale && card.status !== 'Sold' && Math.round(check.average) !== Math.round(card.marketValue ?? -1) && (
          <button onClick={() => updateCard(card.id, { marketValue: check.average })} className="btn-ghost mt-3 !py-2 text-xs">
            Use {money(check.average)} as market value
          </button>
        )}
      </div>
    </section>
  );
}

export default function CardDetail() {
  const { id } = useParams();
  const { cards, updateCard } = useCards();
  const card = cards.find((c) => c.id === id);
  useTitle(card ? `${card.year} ${card.player}` : 'Card not found');
  const [action, setAction] = useState(null);
  const related = useMemo(() => (card ? cards.filter((c) => c.player === card.player && c.id !== card.id).slice(0, 6) : []), [cards, card]);

  if (!card) return <NotFound title="Card not found" body="It may have been deleted, or the link is wrong." />;
  const p = pnl(card);
  const days = heldDays(card);

  const primary = {
    Owned: [['list', Tag, 'List for sale'], ['sell', CircleDollarSign, 'Mark sold']],
    Listed: [['sell', CircleDollarSign, 'Mark sold'], ['list', Pencil, 'Edit price']],
    Grading: [['graded', Award, 'Grades are back']],
    Sold: [],
  }[card.status];
  const secondary = [
    card.status !== 'Sold' && ['value', RefreshCw, 'Update value'],
    card.status === 'Owned' && !isGraded(card) && ['grade', Award, 'Send to grading'],
  ].filter(Boolean);

  return (
    <div className="animate-rise">
      <Link to="/collection" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg"><ArrowLeft className="size-4" />Collection</Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,380px)_1fr] xl:gap-12">
        <div className="mx-auto w-full max-w-[340px] lg:max-w-none">
          <div className="lg:sticky lg:top-10">
            <CardArt uniform card={card} />
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <StatusBadge status={card.status} />
              <GradeBadge condition={card.condition} />
              <span className="rounded-md bg-ink-700 px-1.5 py-0.5 text-[11px] font-medium text-muted">{card.sport}</span>
              {card.rookie && <span className="rounded-md bg-ink-700 px-1.5 py-0.5 text-[11px] font-semibold text-fg">RC</span>}
              {card.auto && <span className="rounded-md bg-ink-700 px-1.5 py-0.5 text-[11px] font-semibold text-fg">AUTO</span>}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{card.player}</h1>
            <p className="mt-2 text-muted">{[`${card.year} ${card.set}`, cardSubtitle(card)].filter(Boolean).join(' · ')}</p>
          </div>

          <section className="panel p-6">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="label">{card.status === 'Sold' ? 'Sold for' : 'Market value'}</div>
                <div className="num mt-2 text-4xl font-semibold tracking-tight">{money(p.value)}</div>
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <Delta value={p.diff} percent={p.pct} size="lg" pill />
                  <span className="text-dim">{p.realized ? 'realized' : 'unrealized'}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {primary.map(([a, Icon, label], i) => (
                  <button key={a} onClick={() => setAction(a)} className={i === 0 ? 'btn-primary' : 'btn-ghost'}><Icon className="size-4" />{label}</button>
                ))}
                {card.status === 'Listed' && <button onClick={() => updateCard(card.id, { status: 'Owned', askingPrice: null })} className="btn-ghost"><Undo2 className="size-4" />Delist</button>}
                {card.status === 'Sold' && <button onClick={() => setAction('unsell')} className="btn-ghost"><Undo2 className="size-4" />Undo sale</button>}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Cost" icon={CircleDollarSign} value={money(card.buyPrice, { cents: card.buyPrice < 100 })} sub={date(card.buyDate)} />
              {card.status === 'Sold'
                ? <Stat label="Sold" icon={Calendar} value={money(card.soldPrice)} sub={date(card.soldDate)} />
                : <Stat label="Asking" icon={Tag} value={money(card.askingPrice)} sub={card.askingPrice ? `${pct((card.askingPrice - card.buyPrice) / card.buyPrice)} vs cost` : 'Not listed'} />}
              <Stat label={card.status === 'Sold' ? 'Held for' : 'Held'} icon={Clock} value={`${days} days`} sub={p.diff && days ? `${money(p.diff / Math.max(1, days / 30), { sign: true })}/mo` : '—'} />
              <Stat label="ROI" icon={RefreshCw} value={<span className={p.pct >= 0 ? 'text-gain' : 'text-loss'}>{pct(p.pct)}</span>} sub={annualized(p.pct, days)} />
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
              {secondary.map(([a, Icon, label]) => (
                <button key={a} onClick={() => setAction(a)} className="btn-ghost !py-2 text-xs"><Icon className="size-3.5" />{label}</button>
              ))}
              <Link to={`/card/${card.id}/edit`} className="btn-ghost !py-2 text-xs"><Pencil className="size-3.5" />Edit details</Link>
              <button onClick={() => setAction('delete')} className="btn !py-2 text-xs text-dim hover:bg-loss/10 hover:text-loss sm:ml-auto"><Trash2 className="size-3.5" />Delete</button>
            </div>
          </section>

          {card.catalogId && IDENTIFY_URL && <SalesPanel card={card} />}

          <div className="grid gap-6 xl:grid-cols-2">
            <FlipMath card={card} />
            <section className="panel p-6">
              <h2 className="font-semibold">Card details</h2>
              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                {[['Player', card.player], ['Year', card.year], ['Set', card.set], ['Card #', card.cardNumber || '—'], ['Parallel', card.parallel || 'Base'], ['Condition', card.condition], ['Sport', card.sport], ['Purchased', date(card.buyDate)]].map(([k, v]) => (
                  <div key={k} className="min-w-0"><dt className="text-xs text-dim">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>
                ))}
              </dl>
              {card.notes && (
                <div className="mt-5 flex gap-2.5 rounded-xl border border-line bg-ink-900/60 p-3.5 text-sm text-muted">
                  <StickyNote className="mt-0.5 size-4 shrink-0 text-dim" /><p className="whitespace-pre-line">{card.notes}</p>
                </div>
              )}
            </section>
          </div>

          {related.length > 0 && (
            <section>
              <h2 className="mb-4 font-semibold">More {card.player} in your vault</h2>
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
                {related.map((c) => (
                  <Link key={c.id} to={`/card/${c.id}`} className="group">
                    <div className="transition duration-300 group-hover:-translate-y-1"><CardArt uniform card={c} /></div>
                    <div className="mt-2 truncate text-xs text-muted">{[c.year, c.parallel].filter(Boolean).join(' · ')}</div>
                    <div className="num text-xs font-medium">{money(pnl(c).value)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {action && <ActionModal key={action} action={action} card={card} onClose={() => setAction(null)} />}
    </div>
  );
}
