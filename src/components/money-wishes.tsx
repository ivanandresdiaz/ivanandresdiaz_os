"use client";

import { useRef, useState, useTransition } from "react";
import { linkLabel } from "@/domain/links";
import { amountInput, amountTyping, formatAmount, parseAmount, shareLabel } from "@/domain/money";
import { MAX_WISH_NAME, MAX_WISH_NOTE, savingsShare, wishTotals } from "@/domain/wishes";
import { bringBackWish, buyWish, deleteWish, letGoWish, reorderWishes, saveWish } from "@/server/money-actions";
import type { AccountView, WishView } from "@/server/money";
import { ConfirmDelete } from "./confirm-delete";
import { AccountPicker, CategoryPicker, Dialog, useChoices } from "./money-debts";
import { ReceiptsField, useReceipts } from "./money-receipts";
import { ClosedList, PriorityList } from "./priority-list";
import { useRemembered } from "./use-remembered";

/**
 * The Wishes tab (Ronda 63): what I want to buy, in my priority, with its
 * total next to what is saved. Bought and let go fold below.
 */
export function Wishes({ wishes, accounts }: { wishes: WishView[]; accounts: AccountView[] }) {
  const totals = wishTotals(wishes);
  const inSavings = accounts.filter((a) => a.savings && a.currency === "COP").reduce((sum, a) => sum + a.balance, 0);
  const share = savingsShare(totals.open, inSavings);
  const open = wishes.filter((w) => w.state === "open").map((w) => ({ ...w, title: w.name }));
  const bought = wishes.filter((w) => w.state === "bought");
  const letGo = wishes.filter((w) => w.state === "letGo");

  return (
    <>
      <section className="card flex flex-col">
        <span className="label">Wishes</span>
        <span className="truncate text-lg font-semibold tabular-nums">{formatAmount(totals.open, "COP")}</span>
        {share !== null && <span className="text-xs text-muted">{shareLabel(share)} of your savings</span>}
      </section>

      <div className="flex justify-end">
        <WishButton className="btn">+ Wish</WishButton>
      </div>

      <section className="card flex flex-col gap-3">
        {open.length === 0 ? (
          <p className="text-sm text-muted">Nothing on the list. Add what you want to buy, with what it costs.</p>
        ) : (
          <PriorityList items={open} save={(ids) => reorderWishes({ ids })}>
            {(w) => <OpenWish wish={w} />}
          </PriorityList>
        )}
      </section>

      {bought.length > 0 && (
        <details className="card">
          <summary className="label cursor-pointer">Bought · {bought.length}</summary>
          <div className="mt-3">
            <ClosedList items={bought}>
              {(w) => (
                <>
                  <WishButton wish={w} className="min-w-0 flex-1 truncate text-left text-sm hover:underline">
                    {w.name}
                  </WishButton>
                  <span className="shrink-0 text-sm tabular-nums">{formatAmount(w.paid ?? w.price, "COP")}</span>
                </>
              )}
            </ClosedList>
          </div>
        </details>
      )}

      {letGo.length > 0 && (
        <details className="card">
          <summary className="label cursor-pointer">
            Let go · {formatAmount(totals.notSpent, "COP")} not spent
          </summary>
          <div className="mt-3">
            <ClosedList items={letGo}>{(w) => <LetGoWish wish={w} />}</ClosedList>
          </div>
        </details>
      )}
    </>
  );
}

function OpenWish({ wish: w }: { wish: WishView }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        <WishButton wish={w} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-medium hover:underline">{w.name}</span>
          {w.note && <span className="block truncate text-xs text-muted">{w.note}</span>}
        </WishButton>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(w.price, "COP")}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        {w.link && (
          <a href={w.link} target="_blank" rel="noreferrer" className="min-w-0 max-w-full truncate underline">
            {linkLabel({ url: w.link, title: "" })}
          </a>
        )}
        <div className="flex-1" />
        <LetGoButton wish={w} />
        <BuyButton wish={w} />
      </div>
    </div>
  );
}

function LetGoWish({ wish: w }: { wish: WishView }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex min-w-0 flex-1 items-baseline gap-2">
      <WishButton wish={w} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm hover:underline">{w.name}</span>
        {w.letGoNote && <span className="block truncate text-xs text-muted">{w.letGoNote}</span>}
      </WishButton>
      <span className="shrink-0 text-sm tabular-nums">{formatAmount(w.price, "COP")}</span>
      <button
        type="button"
        className="shrink-0 text-xs text-muted underline hover:text-foreground"
        disabled={pending}
        onClick={() => startTransition(() => bringBackWish({ id: w.id }))}
      >
        Bring back
      </button>
    </div>
  );
}

/** Opens a dialog when clicked; `render` gets how to close it. */
function Opener({
  className,
  children,
  render,
}: {
  className?: string;
  children: React.ReactNode;
  render: (onClose: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && render(() => setOpen(false))}
    </>
  );
}

/** Creates a Wish, or opens `wish` to change or delete it. */
function WishButton({ wish, className, children }: { wish?: WishView; className?: string; children: React.ReactNode }) {
  return (
    <Opener className={className} render={(onClose) => <WishDialog wish={wish} onClose={onClose} />}>
      {children}
    </Opener>
  );
}

function WishDialog({ wish, onClose }: { wish?: WishView; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const [name, setName] = useState(wish?.name ?? "");
  const [price, setPrice] = useState(wish ? amountInput(wish.price, "COP") : "");
  const [link, setLink] = useState(wish?.link ?? "");
  const [note, setNote] = useState(wish?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const units = parseAmount(price, "COP");
  const title = wish ? `Edit ${wish.name}` : "New Wish";

  function save() {
    setError(null);
    if (!name.trim()) return setError("Say what you want to buy.");
    if (units === null) return setError("Type a price above 0.");
    startTransition(async () => {
      const result = await saveWish({ id: wish?.id, name, price: units, link, note });
      if (result) return setError(result.error);
      close();
    });
  }

  return (
    <Dialog dialog={dialog} title={title} onClose={onClose}>
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h2 className="font-semibold">{title}</h2>
        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="label">What</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_WISH_NAME}
              required
              autoFocus={!wish}
              placeholder="e.g. AirPods Pro"
              className="input"
            />
          </label>
          <label className="flex w-36 flex-col gap-1">
            <span className="label">Price</span>
            <input
              value={price}
              onChange={(event) => setPrice(amountTyping(event.target.value))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              className="input tabular-nums"
              aria-label="Price"
            />
            <span className="h-4 text-xs text-muted tabular-nums">{units !== null ? formatAmount(units, "COP") : ""}</span>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="label">Link</span>
          <input
            value={link}
            onChange={(event) => setLink(event.target.value)}
            inputMode="url"
            autoComplete="off"
            placeholder="Optional"
            className="input"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Note</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={MAX_WISH_NOTE}
            placeholder="Optional"
            className="input"
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-wrap items-center gap-2">
          {wish && (
            <ConfirmDelete
              action={async (fd) => {
                await deleteWish(fd);
                close();
              }}
              id={wish.id}
              what="Wish"
              title={wish.name}
              buttonTitle="For a mistake; if you won't buy it, Let go"
              className="btn text-red-600"
            >
              Delete
            </ConfirmDelete>
          )}
          <div className="flex-1" />
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn-primary min-h-9 px-4" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function LetGoButton({ wish }: { wish: WishView }) {
  return (
    <Opener className="btn min-h-8" render={(onClose) => <LetGoDialog wish={wish} onClose={onClose} />}>
      Let go
    </Opener>
  );
}

/** Not buying it, with an optional why (Q9). */
function LetGoDialog({ wish, onClose }: { wish: WishView; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const title = `Let go of ${wish.name}`;

  return (
    <Dialog dialog={dialog} title={title} onClose={onClose}>
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            const result = await letGoWish({ id: wish.id, note });
            if (result) return setError(result.error);
            close();
          });
        }}
      >
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted">{formatAmount(wish.price, "COP")} not spent.</p>
        <label className="flex flex-col gap-1">
          <span className="label">Why</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={MAX_WISH_NOTE}
            placeholder="Optional, e.g. my old one still works"
            className="input"
            autoFocus
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex items-center gap-2">
          <div className="flex-1" />
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn-primary min-h-9 px-4" disabled={pending}>
            {pending ? "Saving…" : "Let go"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function BuyButton({ wish }: { wish: WishView }) {
  return (
    <Opener className="btn-primary min-h-8" render={(onClose) => <BuyDialog wish={wish} onClose={onClose} />}>
      Bought
    </Opener>
  );
}

/** Bought, for good (Q4, Q14): what it really cost, and the Expense it records. */
function BuyDialog({ wish, onClose }: { wish: WishView; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const { choices, setChoices, failed } = useChoices();
  const [lastAccount, setLastAccount] = useRemembered("money:account");
  const [paid, setPaid] = useState(amountInput(wish.price, "COP"));
  const [date, setDate] = useState("");
  const [moves, setMoves] = useState(true);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const receipts = useReceipts();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const units = parseAmount(paid, "COP");
  const pesoAccounts = choices?.accounts.filter((a) => a.currency === "COP") ?? [];
  const account =
    pesoAccounts.find((a) => a.id === accountId) ?? pesoAccounts.find((a) => a.id === lastAccount) ?? pesoAccounts[0];
  const title = `Bought ${wish.name}`;

  function save() {
    setError(null);
    if (units === null) return setError("Type what it cost.");
    if (moves && !account) return setError("Pick an Account.");
    if (moves && !categoryId) return setError("Pick a Category.");
    if (moves && receipts.uploading) return setError("Wait for the files to finish uploading.");
    startTransition(async () => {
      const result = await buyWish({
        id: wish.id,
        paid: units,
        date: date || choices!.today,
        expense: moves ? { accountId: account!.id, categoryId: categoryId!, receipts: receipts.payload().add } : null,
      });
      if (result) return setError(result.error);
      // Without an Account nothing holds the uploads, so closing deletes them.
      if (moves) {
        receipts.markSaved();
        setLastAccount(account!.id);
      }
      close();
    });
  }

  return (
    <Dialog
      dialog={dialog}
      title={title}
      onClose={() => {
        receipts.discardUnsaved();
        onClose();
      }}
    >
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h2 className="font-semibold">{title}</h2>
        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="label">It cost</span>
            <input
              value={paid}
              onChange={(event) => setPaid(amountTyping(event.target.value))}
              inputMode="numeric"
              autoComplete="off"
              className="input py-2 text-2xl font-semibold tabular-nums"
              aria-label="It cost"
              autoFocus
            />
          </label>
          <label className="flex w-36 flex-col gap-1">
            <span className="label">Date</span>
            <input
              type="date"
              value={date || choices?.today || ""}
              onChange={(event) => setDate(event.target.value)}
              className="input"
            />
          </label>
        </div>

        {failed && <p className="text-sm text-red-600">Couldn&apos;t load your Accounts. Close and try again.</p>}

        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={moves} onChange={(event) => setMoves(event.target.checked)} className="mt-0.5" />
          <span>
            <span className="font-medium">From an Account</span>
            <span className="block text-xs text-muted">
              {moves ? "Recorded as an Expense." : "A gift, or paid outside your Accounts: nothing is recorded."}
            </span>
          </span>
        </label>
        {moves && choices && (
          <>
            <AccountPicker legend="From" value={account?.id ?? null} onChange={setAccountId} choices={choices} />
            <CategoryPicker
              legend="Category"
              kind="expense"
              value={categoryId}
              onChange={setCategoryId}
              choices={choices}
              setChoices={setChoices}
            />
            <ReceiptsField receipts={receipts} />
          </>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center gap-2">
          <div className="flex-1" />
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn-primary min-h-9 px-4" disabled={pending || !choices || (moves && receipts.uploading)}>
            {pending ? "Saving…" : "Bought"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
