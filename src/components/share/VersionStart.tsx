import { useEffect, useState } from 'react';
import type { Recipe } from '../../api/types';
import { useLiveRecipes } from '../../api';
import { ensureUser, currentUser, share, sharingEnabled } from '../../lib/share/api';
import { ingredientLine } from '../../lib/share/ingredientLine';
import { useAction } from '../../lib/share/useShare';
import { countDifferences, describeDifferences, noDifferences, type Differences } from '../../lib/share/version';
import { useStored, writeStored } from '../../lib/storage';
import { go, href } from '../../lib/route';
import { ShareTop, SharingOff, VERSION_WIZARD, WizardSteps } from './ShareStart';

interface VersionForm {
  /** The recipe these answers are about. Picking another keeps the names and clears what's different. */
  base: string;
  title: string;
  name: string;
  story: string;
  different: Differences;
  step: 'about' | 'different';
}

const FORM_KEY = 'share.version';
/** Matches the API's limit on typed text. */
const TEXT_MAX = 8000;
const blank = (base = ''): VersionForm => ({ base, title: '', name: currentUser()?.name ?? '', story: '', different: noDifferences(), step: 'about' });
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const words = (v: unknown) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([, x]) => typeof x === 'string' || x === null));
const parse = (raw: unknown): VersionForm | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const d = (r.different && typeof r.different === 'object' ? r.different : {}) as Record<string, unknown>;
  return {
    base: str(r.base),
    title: str(r.title),
    name: str(r.name),
    story: str(r.story),
    different: {
      say: str(d.say),
      ingredients: words(d.ingredients),
      added: Array.isArray(d.added) ? d.added.filter((x): x is string => typeof x === 'string') : [],
      steps: words(d.steps) as Record<string, string>,
    },
    step: r.step === 'different' ? 'different' : 'about',
  };
};

/** /share/version[/<slug>]: a recipe like one in the box. Pick it, name the new one, and say only what's different. */
export function VersionStart({ base: slug }: { base?: string }) {
  const box = useLiveRecipes();
  if (!sharingEnabled) return <SharingOff />;
  if (!box) return <div className="share-page" />;
  const base = box.find((r) => r.slug === slug && !r.basedOn);
  return base ? <Version key={base.slug} base={base} box={box} /> : <Pick box={box} />;
}

function Pick({ box }: { box: Recipe[] }) {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  // One level only: a recipe based on another can't have versions of its own.
  const hits = box.filter((r) => !r.basedOn && r.title.toLowerCase().includes(wanted)).sort((a, b) => a.title.localeCompare(b.title));
  const versions = wanted ? box.filter((r) => r.basedOn && r.title.toLowerCase().includes(wanted)) : [];
  return (
    <div className="share-page">
      <ShareTop title="Which recipe is it like?" back={{ kind: 'share-start' }} />
      <article className="index-card share-card">
        <input className="field__input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the box" aria-label="Search the box" />
        <ul className="version-list">
          {hits.map((r) => (
            <li key={r.slug}>
              <a className="version-row" href={href({ kind: 'share-version', base: r.slug })}>
                <span>
                  {r.title}
                  {r.from && <small>{r.from}</small>}
                </span>
                <span aria-hidden>›</span>
              </a>
            </li>
          ))}
        </ul>
        {versions.map((r) => (
          <p key={r.slug} className="share-muted">
            {r.title} is a version of {box.find((b) => b.slug === r.basedOn)?.title}, so start from that one.
          </p>
        ))}
        {!hits.length && !versions.length && (
          <p className="share-muted">
            Nothing in the box matches that. <a href={href({ kind: 'share-recipe' })}>Add it as a new recipe</a>
          </p>
        )}
      </article>
    </div>
  );
}

function Version({ base, box }: { base: Recipe; box: Recipe[] }) {
  // Kept on the phone as it's typed, so a refresh doesn't lose it.
  const [stored, setForm] = useStored<VersionForm>(FORM_KEY, parse, blank());
  const form: VersionForm = stored.base === base.slug ? stored : { ...stored, base: base.slug, different: noDifferences(), step: 'about' };
  const { title, name, story, different, step } = form;
  const set = (patch: Partial<VersionForm>) => setForm({ ...form, ...patch });
  const [tried, setTried] = useState(false);
  const action = useAction();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const taken = box.some((r) => r.title.trim().toLowerCase() === title.trim().toLowerCase());
  const missing = [(title.trim().length < 2 || taken) && 'title', name.trim().length < 2 && 'name'].filter(Boolean) as string[];
  const text = describeDifferences(base, different);
  const count = countDifferences(different);

  const next = () => {
    setTried(true);
    if (missing.length) document.getElementById(`version-${missing[0]}`)?.focus();
    else set({ step: 'different' });
  };
  const start = () =>
    void action.run(async () => {
      await ensureUser(name);
      const { id } = await share.create({ title: title.trim(), story: story.trim() || undefined, text, hold: true, basedOn: base.slug });
      setForm(blank());
      writeStored(FORM_KEY, blank());
      go({ kind: 'share', id }, { replace: true });
    });

  if (step === 'different' && !missing.length) {
    return (
      <div className="share-page">
        <ShareTop title={title.trim()} sub={`Step 2 of 3 · ${VERSION_WIZARD[1]}`} back={{ kind: 'box' }} />
        <WizardSteps at={1} labels={VERSION_WIZARD} />
        <Different base={base} value={different} onChange={(d) => set({ different: d })} />
        {(text.length > TEXT_MAX || action.error) && (
          <article className="index-card share-card">
            <p className="share-error">{action.error || "That's more than we can take in. Shorten it a little."}</p>
          </article>
        )}
        <nav className="share-bottom share-bottom--two">
          <button className="btn" onClick={() => set({ step: 'about' })} disabled={action.busy}>
            ‹ Back
          </button>
          <button className="btn btn--primary btn--big" disabled={!count || text.length > TEXT_MAX || action.busy} onClick={start}>
            {action.busy ? 'Starting…' : 'Next ›'}
          </button>
        </nav>
      </div>
    );
  }

  return (
    <div className="share-page">
      <ShareTop title="Your version" sub={`Step 1 of 3 · ${VERSION_WIZARD[0]}`} back={{ kind: 'share-version' }} />
      <WizardSteps at={0} labels={VERSION_WIZARD} />
      <article className="index-card share-card">
        <p>
          Based on <b>{base.title}</b>. <a href={href({ kind: 'share-version' })}>Pick another</a>
        </p>
        <label className="field">
          <span>What's yours called?</span>
          <input
            id="version-title"
            className="field__input field__input--hand"
            value={title}
            maxLength={40}
            onChange={(e) => set({ title: e.target.value })}
            placeholder={`Garlic ${base.title}`.slice(0, 40)}
            aria-invalid={tried && missing.includes('title')}
          />
          {tried && missing.includes('title') && <small className="share-error">{taken ? 'The box already has a recipe with that name.' : 'Give it a name first.'}</small>}
        </label>
        <label className="field">
          <span>
            Your name <small>· shown as “Shared by”</small>
          </span>
          <input
            id="version-name"
            className="field__input"
            value={name}
            maxLength={20}
            onChange={(e) => set({ name: e.target.value })}
            autoComplete="given-name"
            aria-invalid={tried && missing.includes('name')}
          />
          {tried && missing.includes('name') && <small className="share-error">Add your name first.</small>}
        </label>
        <label className="field">
          <span>
            A line of family story <small>· optional</small>
          </span>
          <textarea className="field__input" rows={2} value={story} maxLength={500} onChange={(e) => set({ story: e.target.value })} />
        </label>
      </article>
      <nav className="share-bottom">
        <button className="btn btn--primary btn--big" onClick={next}>
          Next: what's different ›
        </button>
      </nav>
    </div>
  );
}

function Different({ base, value: d, onChange }: { base: Recipe; value: Differences; onChange: (d: Differences) => void }) {
  const [tab, setTab] = useState<'ingredients' | 'steps'>('ingredients');
  const [open, setOpen] = useState<string>();
  const setIngredient = (id: string, v: string | null | undefined) => {
    const ingredients = { ...d.ingredients };
    if (v === undefined) delete ingredients[id];
    else ingredients[id] = v;
    onChange({ ...d, ingredients });
    setOpen(undefined);
  };
  const setStep = (id: string, v?: string) => {
    const steps = { ...d.steps };
    if (v) steps[id] = v;
    else delete steps[id];
    onChange({ ...d, steps });
    setOpen(undefined);
  };
  return (
    <>
      <article className="index-card share-card">
        <h2 className="share-hand">What's different from {base.title}?</h2>
        <label className="field">
          <span>Say it in your own words, or paste a recipe</span>
          <textarea
            className="field__input"
            rows={4}
            value={d.say}
            maxLength={6000}
            onChange={(e) => onChange({ ...d, say: e.target.value })}
            placeholder="Garlic and Parmesan in the dough, and garlic butter on top."
          />
        </label>
        <p className="share-muted">Or tap anything below to change it. Do as much or as little as you like: we'll ask if something isn't clear.</p>
      </article>
      <article className="index-card share-card">
        <div className="admin-tabs" role="tablist">
          {(['ingredients', 'steps'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`admin-tab ${tab === t ? 'is-on' : ''}`} onClick={() => (setTab(t), setOpen(undefined))}>
              {t === 'ingredients' ? 'Ingredients' : 'Steps'}
            </button>
          ))}
        </div>
        <ul className="version-list">
          {tab === 'ingredients'
            ? base.ingredients.map((i, n) => {
                const mine = d.ingredients[i.id];
                const changed = i.id in d.ingredients;
                return (
                  <li key={i.id} className={changed ? 'is-own' : ''}>
                    {base.sections.length > 1 && i.section !== base.ingredients[n - 1]?.section && <p className="share-kicker">{i.section}</p>}
                    <button className="version-row" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? undefined : i.id)}>
                      <span>
                        {changed ? <s>{ingredientLine(i)}</s> : ingredientLine(i)}
                        {changed && <b>{mine ?? 'Left out'}</b>}
                      </span>
                      <span aria-hidden>✎</span>
                    </button>
                    {open === i.id && (
                      <Edit
                        label="What do you use instead?"
                        start={mine ?? ingredientLine(i)}
                        same={ingredientLine(i)}
                        max={200}
                        onSave={(v) => setIngredient(i.id, v)}
                        onReset={changed ? () => setIngredient(i.id, undefined) : undefined}
                        onLeaveOut={mine === null ? undefined : () => setIngredient(i.id, null)}
                      />
                    )}
                  </li>
                );
              })
            : base.steps.map((s, n) => {
                const mine = d.steps[s.id];
                return (
                  <li key={s.id} className={mine ? 'is-own' : ''}>
                    <button className="version-row" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? undefined : s.id)}>
                      <span>
                        {n + 1}. {s.title}
                        {mine ? <b>{mine}</b> : <small>{s.text}</small>}
                      </span>
                      <span aria-hidden>✎</span>
                    </button>
                    {open === s.id && <Edit label="What do you do differently?" start={mine ?? ''} max={1000} long onSave={(v) => setStep(s.id, v)} onReset={mine ? () => setStep(s.id) : undefined} />}
                  </li>
                );
              })}
          {tab === 'ingredients' &&
            d.added.map((a, n) => (
              <li key={`added-${n}`} className="is-own">
                <div className="version-row">
                  <b>{a}</b>
                  <button className="link-btn" onClick={() => onChange({ ...d, added: d.added.filter((_, i) => i !== n) })} aria-label={`Take out ${a}`}>
                    Take out
                  </button>
                </div>
              </li>
            ))}
        </ul>
        {tab === 'ingredients' && <AddIngredient onAdd={(a) => onChange({ ...d, added: [...d.added, a] })} />}
      </article>
    </>
  );
}

interface EditProps {
  label: string;
  start: string;
  /** What counts as no change. */
  same?: string;
  max: number;
  long?: boolean;
  onSave: (v?: string) => void;
  onReset?: () => void;
  onLeaveOut?: () => void;
}

function Edit({ label, start, same, max, long, onSave, onReset, onLeaveOut }: EditProps) {
  const [text, setText] = useState(start);
  const said = text.trim();
  const field = { className: 'field__input', value: text, maxLength: max, autoFocus: true, onChange: (e: { target: { value: string } }) => setText(e.target.value) };
  return (
    <form
      className="version-edit"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(said && said !== same ? said : undefined);
      }}
    >
      <label className="field">
        <span>{label}</span>
        {long ? <textarea rows={3} {...field} /> : <input {...field} />}
      </label>
      <div className="share-row">
        {onLeaveOut && (
          <button type="button" className="btn" onClick={onLeaveOut}>
            Leave it out
          </button>
        )}
        {onReset && (
          <button type="button" className="btn" onClick={onReset}>
            Put it back
          </button>
        )}
        <button type="submit" className="btn btn--primary">
          Save
        </button>
      </div>
    </form>
  );
}

function AddIngredient({ onAdd }: { onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form
      className="add-dish"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onAdd(text.trim());
        setText('');
      }}
    >
      <input className="field__input" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="4 cloves garlic, minced" aria-label="Add an ingredient" enterKeyHint="done" />
      <button className="btn" type="submit">
        Add
      </button>
    </form>
  );
}
