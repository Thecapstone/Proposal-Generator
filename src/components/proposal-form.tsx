"use client";

import { FormEvent, useState } from "react";
import ReviewLink from "@/components/new-badge";
import { Field, ListInput, SectionTitle } from "@/components/fields";
import {
  COUNTRIES, CURRENCIES, DOCUMENT_ROLES, Errors, FILE_TYPES, INDUSTRIES, MAX_FILES,
  PRICING_MODELS, parseDocuments, parseProposal,
} from "@/lib/proposal";

const emptyService = () => ({ name: "", description: "", quantity: "1", unit: "" });

const emptyForm = () => ({
  salesperson_name: "", salesperson_company: "", client_name: "", client_email: "", client_job_title: "",
  company_name: "", company_website: "", industry: "", client_country: "",
  discovery_call_conducted: null as boolean | null, call_date: "",
  project_title: "", project_summary: "", client_requirements: "", current_solution: "", project_scope: "",
  client_goals: "", desired_improvements: "", known_constraints: "", additional_notes: "",
  recommended_services: [emptyService()],
  deliverables: [""], out_of_scope: [""], dependencies: [""], assumptions: [""],
  proposed_timeline: "", estimated_start_date: "", estimated_end_date: "",
  currency: "NGN", estimated_price: "", pricing_model: "", payment_terms: "To be agreed.", pricing_notes: "",
  proposal_validity_days: "30", proposal_deadline: "",
  submission_confirmed: false,
});

type Form = ReturnType<typeof emptyForm>;
type TextKey = { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form];
type Attachment = { key: string; file: File; role: string };

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

async function postJson(url: string, body?: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(json.error ?? "Request failed."), { fields: json.fields as Errors | undefined });
  return json;
}

export default function ProposalForm() {
  const [id, setId] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState<Form>(emptyForm);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const rest = { ...current };
      delete rest[key];
      return rest;
    });
  }

  const bind = (name: TextKey) => ({
    id: name, name, value: form[name], className: "control", "aria-invalid": Boolean(errors[name]),
    onChange: (e: { target: { value: string } }) => set(name, e.target.value),
  });
  const meta = (name: keyof Form | "documents", label: string, required = false) => ({ name, label, required, error: errors[name] });

  const setService = (index: number, key: keyof ReturnType<typeof emptyService>, value: string) =>
    set("recommended_services", form.recommended_services.map((s, i) => (i === index ? { ...s, [key]: value } : s)));

  function addFiles(list: FileList | null, role: string) {
    if (!list) return;
    const added = Array.from(list).map((file) => ({ key: crypto.randomUUID(), file, role }));
    setFiles((current) => [...current, ...added]);
  }

  function showErrors(found: Errors, text: string) {
    setErrors(found);
    setMessage(text);
    requestAnimationFrame(() => document.querySelector(".error")?.closest("[data-field]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");

    const documents = files.map(({ file, role }) => ({ original_filename: file.name, file_size_bytes: file.size, declared_role: role }));
    // datetime-local has no timezone; convert here so the browser's timezone applies.
    const deadline = form.proposal_deadline ? new Date(form.proposal_deadline).toISOString() : "";
    const { data, errors: found } = parseProposal({ ...form, proposal_deadline: deadline });
    const documentError = parseDocuments(documents).error;
    if (documentError) found.documents = documentError;
    if (Object.keys(found).length) return showErrors(found, "Some fields need attention.");
    setErrors({});

    try {
      setBusy("Saving…");
      const created = await postJson("/api/proposals", { id, proposal: data, documents });
      for (const [index, upload] of (created.uploads as { url: string; mimeType: string }[]).entries()) {
        setBusy(`Uploading file ${index + 1} of ${files.length}…`);
        const response = await fetch(upload.url, { method: "PUT", headers: { "Content-Type": upload.mimeType }, body: files[index].file });
        if (!response.ok) throw new Error(`Upload failed for ${files[index].file.name}. Press submit to try again.`);
      }
      setBusy("Submitting…");
      const submitted = await postJson(`/api/proposals/${id}/submit`);
      setDone(submitted.proposalNumber);
    } catch (error) {
      const { message: text, fields } = error as Error & { fields?: Errors };
      showErrors(fields ?? {}, text);
    } finally {
      setBusy("");
    }
  }

  function reset() {
    setId(crypto.randomUUID());
    setForm(emptyForm());
    setFiles([]);
    setErrors({});
    setMessage("");
    setDone("");
  }

  if (done) {
    return (
      <main className="shell">
        <section className="card text-center">
          <h2>Proposal submitted</h2>
          <p>Reference number: <strong>{done}</strong></p>
          <p><a className="link" href={`/proposals/${id}`}>See what we understood</a></p>
          <button type="button" className="button button-primary" onClick={reset}>Start another proposal</button>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="mb-6">
        <h1 className="m-0 text-3xl font-bold text-[#142a43]">New proposal</h1>
        <p className="mt-2 text-sm text-slate-500">Fields marked <span className="text-red-700">*</span> are required.</p>
        <p className="m-0 flex flex-wrap gap-4">
          <a className="nav-button" href="/proposals" target="_blank">View submitted proposals</a>
          <ReviewLink />
        </p>
      </header>

      <form onSubmit={submit} noValidate>
        <fieldset disabled={Boolean(busy)} className="m-0 min-w-0 border-0 p-0">
          <section className="card">
            <SectionTitle title="Client and company">
              Who the proposal is for. Apart from your name and company, every field here is about the client, not your company. These details are used to address and tailor the proposal.
            </SectionTitle>
            <div className="grid-fields">
              <Field {...meta("salesperson_name", "Your name (salesperson)", true)}><input {...bind("salesperson_name")} /></Field>
              <Field {...meta("salesperson_company", "Your company name", true)} hint="Used to sign the proposal and email"><input {...bind("salesperson_company")} /></Field>
              <Field {...meta("client_name", "Client name", true)}><input {...bind("client_name")} /></Field>
              <Field {...meta("client_job_title", "Client's job title")}><input {...bind("client_job_title")} /></Field>
              <Field {...meta("client_email", "Client email", true)}><input type="email" {...bind("client_email")} /></Field>
              <Field {...meta("company_name", "Client's company name", true)}><input {...bind("company_name")} /></Field>
              <Field {...meta("company_website", "Client's company website")}><input type="url" placeholder="https://" {...bind("company_website")} /></Field>
              <Field {...meta("industry", "Client's industry", true)}>
                <select {...bind("industry")}>
                  <option value="">Select…</option>
                  {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                </select>
              </Field>
              <Field {...meta("client_country", "Client's country", true)}>
                <select {...bind("client_country")}>
                  <option value="">Select…</option>
                  {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </select>
              </Field>
            </div>
          </section>

          <section className="card">
            <SectionTitle title="Discovery">
              Whether you have already spoken with the client about this project, and when. Attach your notes or transcript under Documents.
            </SectionTitle>
            <div className="grid-fields">
              <Field {...meta("discovery_call_conducted", "Was a discovery call held?", true)}>
                <select
                  id="discovery_call_conducted" className="control" aria-invalid={Boolean(errors.discovery_call_conducted)}
                  value={form.discovery_call_conducted === null ? "" : String(form.discovery_call_conducted)}
                  onChange={(e) => set("discovery_call_conducted", e.target.value === "" ? null : e.target.value === "true")}
                >
                  <option value="">Select…</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </Field>
              {form.discovery_call_conducted && (
                <Field {...meta("call_date", "Call date", true)}><input type="date" max={today()} {...bind("call_date")} /></Field>
              )}
            </div>
          </section>

          <section className="card">
            <SectionTitle title="Project">
              What the client needs and why. This is the main material used to write the problem, goals and proposed solution.
            </SectionTitle>
            <div className="grid-fields">
              <Field {...meta("project_title", "Project title", true)} wide><input {...bind("project_title")} /></Field>
              <Field {...meta("project_summary", "Project summary", true)} wide><textarea {...bind("project_summary")} /></Field>
              <Field {...meta("client_requirements", "Client requirements", true)} wide><textarea {...bind("client_requirements")} /></Field>
              <Field {...meta("project_scope", "Project scope", true)} wide><textarea {...bind("project_scope")} /></Field>
              <Field {...meta("client_goals", "Client goals", true)} wide><textarea {...bind("client_goals")} /></Field>
              <Field {...meta("current_solution", "Current solution")}><textarea {...bind("current_solution")} /></Field>
              <Field {...meta("desired_improvements", "Desired improvements")}><textarea {...bind("desired_improvements")} /></Field>
              <Field {...meta("known_constraints", "Known constraints")}><textarea {...bind("known_constraints")} /></Field>
              <Field {...meta("additional_notes", "Additional notes")}><textarea {...bind("additional_notes")} /></Field>
            </div>
          </section>

          <section className="card">
            <SectionTitle title="Services and deliverables">
              What your company will do and hand over. Exclusions, dependencies and assumptions set the limits of the work.
            </SectionTitle>
            <Field {...meta("recommended_services", "Recommended services", true)}>
              {form.recommended_services.map((service, index) => (
                <div className="row grid gap-2 sm:grid-cols-[1fr_90px_140px]" key={index}>
                  <input className="control" id={index === 0 ? "recommended_services" : undefined} aria-label="Service name" placeholder="Service name" value={service.name} onChange={(e) => setService(index, "name", e.target.value)} />
                  <input className="control" aria-label="Quantity" type="number" min="1" step="any" placeholder="Qty" value={service.quantity} onChange={(e) => setService(index, "quantity", e.target.value)} />
                  <input className="control" aria-label="Unit" placeholder="Unit" list="units" value={service.unit} onChange={(e) => setService(index, "unit", e.target.value)} />
                  <textarea className="control sm:col-span-3" aria-label="Service description" placeholder="What does this service cover?" value={service.description} onChange={(e) => setService(index, "description", e.target.value)} />
                  {form.recommended_services.length > 1 && (
                    <button type="button" className="button justify-self-start" onClick={() => set("recommended_services", form.recommended_services.filter((_, i) => i !== index))}>Remove service</button>
                  )}
                </div>
              ))}
              <datalist id="units">{["integration", "dashboard", "workflow", "report", "session", "hour", "day", "month"].map((u) => <option key={u} value={u} />)}</datalist>
              <button type="button" className="button self-start" onClick={() => set("recommended_services", [...form.recommended_services, emptyService()])}>+ Add service</button>
            </Field>
            <div className="grid-fields mt-4">
              <Field {...meta("deliverables", "Deliverables", true)} wide>
                <ListInput name="deliverables" addLabel="Add deliverable" values={form.deliverables} onChange={(v) => set("deliverables", v)} />
              </Field>
              <Field {...meta("out_of_scope", "Out of scope")} wide>
                <ListInput name="out_of_scope" addLabel="Add exclusion" values={form.out_of_scope} onChange={(v) => set("out_of_scope", v)} />
              </Field>
              <Field {...meta("dependencies", "Dependencies")} wide>
                <ListInput name="dependencies" addLabel="Add dependency" values={form.dependencies} onChange={(v) => set("dependencies", v)} />
              </Field>
              <Field {...meta("assumptions", "Assumptions")} wide>
                <ListInput name="assumptions" addLabel="Add assumption" values={form.assumptions} onChange={(v) => set("assumptions", v)} />
              </Field>
            </div>
          </section>

          <section className="card">
            <SectionTitle title="Timeline">
              How long the work should take. The deadline is when this proposal has to be ready for the client.
            </SectionTitle>
            <div className="grid-fields">
              <Field {...meta("proposed_timeline", "Proposed timeline", true)} hint="For example: 6–8 weeks" wide><input {...bind("proposed_timeline")} /></Field>
              <Field {...meta("estimated_start_date", "Estimated start date")}><input type="date" {...bind("estimated_start_date")} /></Field>
              <Field {...meta("estimated_end_date", "Estimated end date")}><input type="date" min={form.estimated_start_date || undefined} {...bind("estimated_end_date")} /></Field>
              <Field {...meta("proposal_deadline", "Proposal deadline")} hint="Date and time, in your local timezone"><input type="datetime-local" {...bind("proposal_deadline")} /></Field>
            </div>
          </section>

          <section className="card">
            <SectionTitle title="Pricing">
              What the client will pay, on what terms, and how long the offer stays open.
            </SectionTitle>
            <div className="grid-fields">
              <Field {...meta("currency", "Currency", true)}>
                <select {...bind("currency")}>{CURRENCIES.map(([code, name]) => <option key={code} value={code}>{code} – {name}</option>)}</select>
              </Field>
              <Field {...meta("estimated_price", "Estimated price", true)}><input type="number" min="0" step="0.01" inputMode="decimal" {...bind("estimated_price")} /></Field>
              <Field {...meta("pricing_model", "Pricing model", true)}>
                <select {...bind("pricing_model")}>
                  <option value="">Select…</option>
                  {PRICING_MODELS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
              <Field {...meta("proposal_validity_days", "Proposal valid for (days)", true)}><input type="number" min="1" max="365" step="1" {...bind("proposal_validity_days")} /></Field>
              <Field {...meta("payment_terms", "Payment terms", true)} wide><textarea {...bind("payment_terms")} /></Field>
              <Field {...meta("pricing_notes", "Pricing notes")} wide><textarea {...bind("pricing_notes")} /></Field>
            </div>
          </section>

          <section className="card" data-field="documents">
            <SectionTitle title="Documents">
              Files that shape the proposal. Call notes help refine the client's requirements. A preferred template or a previous proposal guides the layout and tone.
            </SectionTitle>
            <p className="hint -mt-2 mb-3">Optional. Up to {MAX_FILES} files, 25 MB each: {Object.keys(FILE_TYPES).join(", ")}.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {([["DISCOVERY_NOTES", "Discovery call notes or transcript"], ["CLIENT_REQUIREMENTS", "Supporting documents"], ["PREFERRED_TEMPLATE", "Preferred template"], ["PREVIOUS_PROPOSAL", "Previous proposal you liked"]] as const).map(([role, label]) => (
                <label className="row field cursor-pointer" key={role}>
                  <span className="label">{label}</span>
                  <input
                    type="file" multiple className="w-full text-xs" accept={Object.keys(FILE_TYPES).map((e) => `.${e}`).join(",")}
                    onChange={(e) => { addFiles(e.target.files, role); e.target.value = ""; }}
                  />
                </label>
              ))}
            </div>
            {files.map(({ key, file, role }) => (
              <div className="row flex flex-wrap items-center gap-2" key={key}>
                <span className="min-w-0 flex-1 break-all text-sm">{file.name} <span className="hint">{(file.size / 1024 / 1024).toFixed(2)} MB</span></span>
                <select className="control !w-auto" aria-label={`Type of ${file.name}`} value={role} onChange={(e) => setFiles((current) => current.map((f) => (f.key === key ? { ...f, role: e.target.value } : f)))}>
                  {DOCUMENT_ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <button type="button" className="button" onClick={() => setFiles((current) => current.filter((f) => f.key !== key))}>Remove</button>
              </div>
            ))}
            {errors.documents && <span className="error" role="alert">{errors.documents}</span>}
          </section>

          <section className="card" data-field="submission_confirmed">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={form.submission_confirmed} onChange={(e) => set("submission_confirmed", e.target.checked)} />
              <span>I confirm these details are correct and ready to be used to generate the proposal. <span className="text-red-700">*</span></span>
            </label>
            {errors.submission_confirmed && <span className="error" role="alert">{errors.submission_confirmed}</span>}
          </section>

          {message && <p className="error mb-3" role="alert">{message}</p>}
          <button type="submit" className="button button-primary">{busy || "Submit proposal"}</button>
        </fieldset>
      </form>
    </main>
  );
}
