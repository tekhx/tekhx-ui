"use client";
/* Settings: the company on your letterheads, preferences and notifications — one form with a
 * Save bar that stays in view. Connect `save` to your API. */
import { useState, type FormEvent } from "react";
import {
  Button, Field, FormLayout, Input, PageHeader, SegmentedControl, Select, Switch, Textarea, toast, useTheme,
  MonitorIcon, MoonIcon, SunIcon,
} from "@/tekhx-ui";
import { COMPANY, USER } from "@/brand";
import { usePageTitle } from "@/lib/nav";

const CURRENCIES = [
  { value: "USD", label: "US dollar (USD)" }, { value: "EUR", label: "Euro (EUR)" }, { value: "GBP", label: "Pound sterling (GBP)" },
  { value: "CAD", label: "Canadian dollar (CAD)" }, { value: "AUD", label: "Australian dollar (AUD)" }, { value: "JPY", label: "Japanese yen (JPY)" },
  { value: "SGD", label: "Singapore dollar (SGD)" }, { value: "CHF", label: "Swiss franc (CHF)" },
];
const TERMS = [{ value: "0", label: "Due on receipt" }, { value: "15", label: "Net 15" }, { value: "30", label: "Net 30" }, { value: "45", label: "Net 45" }, { value: "60", label: "Net 60" }];

export function Settings() {
  usePageTitle("Settings");
  const { theme, setTheme } = useTheme();
  const initial = {
    name: COMPANY.name, legalName: COMPANY.legalName ?? "", taxId: COMPANY.taxId, phone: COMPANY.phone, email: COMPANY.email,
    address: COMPANY.addressLines.join("\n"), currency: "USD", terms: "30",
  };
  const [form, setForm] = useState(initial);
  const [notify, setNotify] = useState({ overdue: true, paid: true, weekly: false });
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const errors = {
    name: form.name.trim() ? undefined : "The trading name is printed on every invoice.",
    taxId: form.taxId.trim() ? undefined : "Letterheads always show a tax ID.",
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? undefined : "Enter an email customers can write to.",
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 500)); // replace with your API call
    setSaving(false);
    setSavedAt(new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date()));
    toast.success("Settings saved", { description: "New invoices use them from now on." });
  };

  return (
    <div className="app-page app-page-narrow">
      <PageHeader title="Settings" description={`Signed in as ${USER.name} (${USER.role}).`} />
      <form onSubmit={save} onReset={() => { setForm(initial); setTried(false); }} noValidate>
        <FormLayout.Root layout="aside">
          <FormLayout.Section title="Company" description="Printed as the letterhead on every invoice and report.">
            <FormLayout.Grid columns={2}>
              <Field label="Trading name" required error={tried ? errors.name : undefined}><Input value={form.name} onChange={(e) => set("name")(e.target.value)} autoComplete="organization" /></Field>
              <Field label="Legal name"><Input value={form.legalName} onChange={(e) => set("legalName")(e.target.value)} /></Field>
              <Field label="Tax ID" required error={tried ? errors.taxId : undefined}><Input value={form.taxId} onChange={(e) => set("taxId")(e.target.value)} /></Field>
              <Field label="Phone"><Input type="tel" value={form.phone} onChange={(e) => set("phone")(e.target.value)} /></Field>
              <FormLayout.Item span="full"><Field label="Billing email" required error={tried ? errors.email : undefined}><Input type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} /></Field></FormLayout.Item>
              <FormLayout.Item span="full"><Field label="Address" hint="One line per address line"><Textarea rows={3} value={form.address} onChange={(e) => set("address")(e.target.value)} /></Field></FormLayout.Item>
            </FormLayout.Grid>
          </FormLayout.Section>
          <FormLayout.Section title="Invoicing" description="Defaults for new invoices. Each invoice can change them.">
            <FormLayout.Grid columns={2}>
              <Field label="Currency"><Select searchable value={form.currency} options={CURRENCIES} onValueChange={(v) => v && set("currency")(v)} /></Field>
              <Field label="Payment terms"><Select value={form.terms} options={TERMS} onValueChange={(v) => v && set("terms")(v)} /></Field>
            </FormLayout.Grid>
          </FormLayout.Section>
          <FormLayout.Section title="Appearance" description="Saved on this device.">
            <Field label="Theme" className="app-fit">
              <SegmentedControl
                value={theme} onValueChange={setTheme}
                options={[{ value: "light", label: "Light", icon: <SunIcon /> }, { value: "dark", label: "Dark", icon: <MoonIcon /> }, { value: "system", label: "System", icon: <MonitorIcon /> }]}
              />
            </Field>
          </FormLayout.Section>
          <FormLayout.Section title="Notifications" description="What reaches your inbox.">
            <div className="app-switches">
              <Switch label="An invoice becomes overdue" description="The morning after its due date" checked={notify.overdue} onChange={(e) => setNotify((n) => ({ ...n, overdue: e.target.checked }))} />
              <Switch label="A customer pays" description="As soon as the payment is recorded" checked={notify.paid} onChange={(e) => setNotify((n) => ({ ...n, paid: e.target.checked }))} />
              <Switch label="Weekly summary" description="Mondays: what came in, what is late" checked={notify.weekly} onChange={(e) => setNotify((n) => ({ ...n, weekly: e.target.checked }))} />
            </div>
          </FormLayout.Section>
          <FormLayout.Actions sticky start={savedAt ? `Saved at ${savedAt}` : "Changes are not saved until you press Save"}>
            <Button type="reset" variant="outline">Discard</Button>
            <Button type="submit" loading={saving}>Save settings</Button>
          </FormLayout.Actions>
        </FormLayout.Root>
      </form>
    </div>
  );
}
