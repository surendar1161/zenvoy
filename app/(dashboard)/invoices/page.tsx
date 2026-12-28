"use client";

import { useEffect, useState } from "react";
import {
  Button, Card, Col, DatePicker, Form, Input,
  InputNumber, Modal, Row, Select, Space, Switch, Table,
  Tag, Tooltip, Typography, message,
} from "antd";
import type { TableColumnsType } from "antd";
import {
  PlusOutlined, DeleteOutlined, EyeOutlined, CopyOutlined,
  DollarOutlined, CheckCircleOutlined, ClockCircleOutlined,
  FileTextOutlined, SyncOutlined,
} from "@ant-design/icons";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ClientSelect from "@/components/ClientSelect";
import type { ClientOption } from "@/components/ClientSelect";
import dayjs from "dayjs";
import { advanceError, advancePaid, amountCollected, balanceDue, paymentDetailRows, roundMoney, type InvoiceDetails } from "@/lib/invoice-payments";
import { loadInvoiceDetails } from "@/lib/invoice-details-store";
import { Page, PageHeader, Stat, EmptyState, StatusPill } from "@/components/app/ui";
import { Button as BrandButton } from "@/components/site/ui";

const { Text } = Typography;

const CURRENCIES = ["USD","GBP","EUR","AUD","CAD","INR","SGD","AED"];

interface LineItem { description: string; quantity: number; unit_price: number; amount: number; }
interface Invoice {
  id: string; invoice_number: string | null; title: string;
  client_id: string | null; currency: string; subtotal: number;
  tax_rate: number; tax_amount: number; discount: number; total: number; amount_paid?: number;
  status: string; due_date: string | null; paid_at: string | null;
  payment_link: string | null; notes: string | null;
  is_recurring: boolean; recurrence: string | null;
  created_at: string;
  clients?: { name: string; company: string | null; email: string | null };
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading]   = useState(true);
  const [open, setOpen]         = useState(false);
  const [saving, setSaving]     = useState(false);
  const [form]                  = Form.useForm();
  const [lineItems, setLineItems] = useState<LineItem[]>([{ description: "", quantity: 1, unit_price: 0, amount: 0 }]);
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [msgApi, ctx]           = message.useMessage();
  const [savedDetails, setSavedDetails] = useState<InvoiceDetails | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => { load(); }, []);

  async function load() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("invoices")
      .select("*, clients(name,company,email)")
      .order("created_at", { ascending: false });
    if (error) msgApi.error(error.message);
    else setInvoices((data ?? []) as Invoice[]);
    setLoading(false);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setSavedDetails(await loadInvoiceDetails(supabase, user.id));
  }

  function updateLine(idx: number, field: keyof LineItem, val: string | number) {
    setLineItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const u = { ...item, [field]: val };
      u.amount = u.quantity * u.unit_price;
      return u;
    }));
  }

  const subtotal  = lineItems.reduce((s, l) => s + l.amount, 0);
  const taxRate   = Form.useWatch("tax_rate", form) ?? 0;
  const discount  = Form.useWatch("discount", form) ?? 0;
  const advance   = Form.useWatch("amount_paid", form) ?? 0;
  const formCur   = Form.useWatch("currency", form) ?? "USD";
  const taxAmount = roundMoney(subtotal * (taxRate / 100));
  const total     = roundMoney(subtotal + taxAmount - discount);
  const balance   = roundMoney(total - advance);

  async function create() {
    const values = await form.validateFields();
    if (total <= 0) {
      msgApi.error("Add at least one line item with a value greater than zero.");
      return;
    }
    const badAdvance = advanceError(advance, total);
    if (badAdvance) { msgApi.error(badAdvance); return; }
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }

    const count = invoices.length + 1;
    const invNum = `INV-${String(count).padStart(4, "0")}`;

    const seriesId = values.is_recurring ? crypto.randomUUID() : null;
    let nextInvoiceAt: string | null = null;
    if (values.is_recurring && values.recurrence) {
      const base = values.due_date ? new Date(values.due_date) : new Date();
      const map: Record<string, number> = { weekly: 7, monthly: 30, quarterly: 91, yearly: 365 };
      nextInvoiceAt = new Date(base.getTime() + (map[values.recurrence] ?? 30) * 86400000).toISOString();
    }

    const paidInFull = advance > 0 && balance === 0;
    const details = await loadInvoiceDetails(supabase, user.id);
    const { data, error } = await supabase.from("invoices").insert({
      user_id:        user.id,
      client_id:      selectedClient?.id ?? null,
      invoice_number: invNum,
      title:          values.title,
      line_items:     lineItems,
      subtotal, tax_rate: taxRate, tax_amount: taxAmount,
      discount, total,
      currency:       values.currency ?? "USD",
      status:         paidInFull ? "paid" : "draft",
      // Sent only when used, so plain invoices still save on a database without update-36.
      ...(paidInFull ? { paid_at: new Date().toISOString() } : {}),
      ...(advance > 0 ? { amount_paid: roundMoney(advance) } : {}),
      ...(details ? { payment_details: details } : {}),
      due_date:       values.due_date?.toISOString() ?? null,
      notes:          values.notes ?? null,
      payment_link:   values.payment_link ?? null,
      is_recurring:   values.is_recurring ?? false,
      recurrence:     values.is_recurring ? values.recurrence : null,
      recurring_series_id: seriesId,
      next_invoice_at: nextInvoiceAt,
    }).select("*, clients(name,company,email)").single();

    setSaving(false);
    if (error) { msgApi.error(error.message); return; }
    setInvoices(prev => [data as Invoice, ...prev]);
    setOpen(false);
    form.resetFields();
    setLineItems([{ description: "", quantity: 1, unit_price: 0, amount: 0 }]);
    setSelectedClient(null);
    msgApi.success(`Invoice ${invNum} created`);
  }

  async function updateStatus(id: string, status: string) {
    const supabase = createClient();
    const extra = status === "paid" ? { paid_at: new Date().toISOString() } : status === "sent" ? { sent_at: new Date().toISOString() } : {};
    await supabase.from("invoices").update({ status, ...extra }).eq("id", id);
    setInvoices(prev => prev.map(i => i.id === id ? { ...i, status } : i));
    msgApi.success("Status updated");
  }

  async function deleteInvoice(id: string) {
    Modal.confirm({
      title: "Delete invoice?", okText: "Delete", okType: "danger",
      onOk: async () => {
        const supabase = createClient();
        await supabase.from("invoices").delete().eq("id", id);
        setInvoices(prev => prev.filter(i => i.id !== id));
        msgApi.success("Deleted");
      },
    });
  }

  // Summary stats
  const total_outstanding = invoices.filter(i => ["sent","viewed","overdue"].includes(i.status)).reduce((s, i) => s + balanceDue(i), 0);
  const total_paid        = invoices.reduce((s, i) => s + amountCollected(i), 0);
  const overdue_count     = invoices.filter(i => i.status === "overdue" || (i.due_date && new Date(i.due_date) < new Date() && i.status !== "paid")).length;
  const cur               = invoices[0]?.currency ?? "USD";

  const columns: TableColumnsType<Invoice> = [
    {
      title: "Invoice", key: "title",
      render: (_, i) => (
        <div>
          <Space size={6}>
            <Text strong style={{ fontSize: 13 }}>{i.invoice_number}</Text>
            {i.is_recurring && <Tooltip title={`Recurring ${i.recurrence}`}><SyncOutlined style={{ color: "#0ea5e9", fontSize: 12 }} /></Tooltip>}
          </Space>
          <Text style={{ display: "block", fontSize: 13, color: "#374151" }}>{i.title}</Text>
          {i.clients && <Text type="secondary" style={{ fontSize: 12 }}>{i.clients.name}{i.clients.company ? ` · ${i.clients.company}` : ""}</Text>}
        </div>
      ),
    },
    {
      title: "Amount", key: "total", width: 140,
      render: (_, i) => (
        <div>
          <Text strong style={{ color: "#10b981", fontSize: 15 }}>{i.currency} {i.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
          {advancePaid(i) > 0 && i.status !== "paid" && (
            <Text type="secondary" style={{ display: "block", fontSize: 12 }}>Balance {balanceDue(i).toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
          )}
        </div>
      ),
    },
    {
      title: "Status", key: "status", width: 130,
      render: (_, i) => <StatusPill status={i.status} />,
    },
    {
      title: "Due Date", key: "due_date", width: 120,
      render: (_, i) => {
        if (!i.due_date) return <Text type="secondary">—</Text>;
        const overdue = new Date(i.due_date) < new Date() && i.status !== "paid";
        return <Text style={{ fontSize: 13, color: overdue ? "#ef4444" : "#374151", fontWeight: overdue ? 700 : 400 }}>{dayjs(i.due_date).format("MMM D, YYYY")}</Text>;
      },
    },
    {
      title: "Actions", key: "actions", width: 240,
      render: (_, i) => (
        <Space size={6}>
          <Link href={`/invoices/${i.id}`}>
            <Button size="small" icon={<EyeOutlined />} style={{ borderRadius: 6 }}>View</Button>
          </Link>
          <Select size="small" value={i.status} style={{ width: 110 }}
            onChange={v => updateStatus(i.id, v)}
            options={["draft","sent","viewed","paid","overdue","cancelled"].map(s => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
          {i.payment_link && (
            <Tooltip title="Copy payment link">
              <Button size="small" type="text" icon={<CopyOutlined />}
                onClick={() => { navigator.clipboard.writeText(i.payment_link!); msgApi.success("Link copied"); }} />
            </Tooltip>
          )}
          <Tooltip title="Delete">
            <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => deleteInvoice(i.id)} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Page>
      {ctx}

      <PageHeader
        title="Invoices"
        sub="Create, send, and track payments for any client."
        count={invoices.length ? `${invoices.length} total` : undefined}
        action={<BrandButton onClick={() => setOpen(true)}><PlusOutlined /> New invoice</BrandButton>}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<ClockCircleOutlined />} tone="amber" label="Outstanding" value={`${cur} ${total_outstanding.toLocaleString()}`} />
        <Stat icon={<CheckCircleOutlined />} tone="emerald" label="Collected" value={`${cur} ${total_paid.toLocaleString()}`} />
        <Stat icon={<ClockCircleOutlined />} tone="rose" label="Overdue" value={overdue_count} />
        <Stat icon={<FileTextOutlined />} tone="brand" label="Invoices" value={invoices.length} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {["all", "draft", "sent", "viewed", "paid", "overdue", "recurring"].map(s => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${statusFilter === s ? "bg-ink text-white" : "border border-line bg-white text-ink-500 hover:text-ink"}`}
          >
            {s === "all" ? "All" : s === "recurring" ? "Recurring" : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="dp-skel h-72 rounded-3xl" />
      ) : invoices.length === 0 ? (
        <EmptyState icon={<DollarOutlined />} title="No invoices yet" body="Create your first invoice and send it directly to your client.">
          <BrandButton onClick={() => setOpen(true)}><PlusOutlined /> Create first invoice</BrandButton>
        </EmptyState>
      ) : (
        <Card styles={{ body: { padding: 0 } }} className="overflow-hidden">
          <Table dataSource={invoices.filter(i =>
            statusFilter === "all" ? true :
            statusFilter === "recurring" ? i.is_recurring :
            i.status === statusFilter
          )} columns={columns} rowKey="id" pagination={{ pageSize: 20 }} />
        </Card>
      )}

      {/* Create Modal */}
      <Modal
        open={open} onCancel={() => setOpen(false)}
        title={<Space><DollarOutlined style={{ color: "#0ea5e9" }} />New Invoice</Space>}
        width={680}
        footer={[
          <Button key="cancel" onClick={() => setOpen(false)}>Cancel</Button>,
          <Button key="save" type="primary" loading={saving} onClick={create} style={{ borderRadius: 8, fontWeight: 600 }}>Create Invoice</Button>,
        ]}
      >
        <Form form={form} layout="vertical" size="large" style={{ marginTop: 16 }}>
          {/* Client */}
          <Form.Item label={<Text strong style={{ fontSize: 13 }}>Client</Text>}>
            <ClientSelect
              onSelect={c => { setSelectedClient(c); if (c) form.setFieldsValue({ title: c.company ? `Services — ${c.company}` : `Services — ${c.name}` }); }}
              placeholder="Select a client…"
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={16}>
              <Form.Item name="title" label={<Text strong style={{ fontSize: 13 }}>Invoice Title *</Text>} rules={[{ required: true }]}>
                <Input placeholder="Website Design — Phase 1" style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="currency" label={<Text strong style={{ fontSize: 13 }}>Currency</Text>} initialValue="USD">
                <Select options={CURRENCIES.map(c => ({ value: c, label: c }))} />
              </Form.Item>
            </Col>
          </Row>

          {/* Line items */}
          <Text strong style={{ display: "block", marginBottom: 10, fontSize: 13 }}>Line Items</Text>
          <div style={{ background: "#f8fafc", borderRadius: 10, padding: 12, marginBottom: 12 }}>
            {lineItems.map((item, idx) => (
              <Row gutter={[8, 0]} key={idx} style={{ marginBottom: 8, alignItems: "center" }}>
                <Col span={10}><Input placeholder="Description" value={item.description} onChange={e => updateLine(idx, "description", e.target.value)} style={{ borderRadius: 6 }} /></Col>
                <Col span={4}><InputNumber placeholder="Qty" value={item.quantity} min={1} onChange={v => updateLine(idx, "quantity", v ?? 1)} style={{ width: "100%", borderRadius: 6 }} /></Col>
                <Col span={5}><InputNumber placeholder="Rate" value={item.unit_price} min={0} onChange={v => updateLine(idx, "unit_price", v ?? 0)} style={{ width: "100%", borderRadius: 6 }} /></Col>
                <Col span={4}><Text strong style={{ display: "block", textAlign: "right", color: "#10b981", fontSize: 14 }}>{item.amount.toFixed(2)}</Text></Col>
                <Col span={1}>
                  {lineItems.length > 1 && <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => setLineItems(p => p.filter((_, i) => i !== idx))} />}
                </Col>
              </Row>
            ))}
            <Button size="small" icon={<PlusOutlined />} onClick={() => setLineItems(p => [...p, { description: "", quantity: 1, unit_price: 0, amount: 0 }])}>Add Line</Button>
          </div>

          {/* Totals */}
          <div style={{ background: "#f0fdf4", borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>
            <Row gutter={16}>
              <Col span={8}><Form.Item name="tax_rate" label="Tax %" style={{ marginBottom: 0 }}><InputNumber min={0} max={100} style={{ width: "100%" }} placeholder="0" /></Form.Item></Col>
              <Col span={8}><Form.Item name="discount" label={`Discount (${formCur})`} style={{ marginBottom: 0 }}><InputNumber min={0} style={{ width: "100%" }} placeholder="0" /></Form.Item></Col>
              <Col span={8} style={{ display: "flex", alignItems: "flex-end" }}>
                <div style={{ paddingBottom: 1 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Total</Text>
                  <div style={{ fontSize: 22, fontWeight: 900, color: "#10b981" }}>
                    {formCur} {total.toFixed(2)}
                  </div>
                </div>
              </Col>
            </Row>
            <Row gutter={16} style={{ marginTop: 12 }}>
              <Col span={16}><Form.Item name="amount_paid" label={`Advance already paid (${formCur})`} style={{ marginBottom: 0 }}><InputNumber min={0} precision={2} style={{ width: "100%" }} placeholder="0" /></Form.Item></Col>
              <Col span={8} style={{ display: "flex", alignItems: "flex-end" }}>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>Balance due</Text>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{formCur} {Math.max(0, balance).toFixed(2)}</div>
                </div>
              </Col>
            </Row>
          </div>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="due_date" label={<Text strong style={{ fontSize: 13 }}>Due Date</Text>}>
                <DatePicker style={{ width: "100%", borderRadius: 8 }} disabledDate={d => d < dayjs().startOf("day")} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="payment_link" label={<Text strong style={{ fontSize: 13 }}>Payment Link (Stripe)</Text>}>
                <Input placeholder="https://buy.stripe.com/…" style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label={<Text strong style={{ fontSize: 13 }}>Notes / Payment Terms</Text>}>
            <Input.TextArea rows={2} placeholder="Payment due within 14 days. Bank transfer or card accepted." style={{ borderRadius: 8 }} />
          </Form.Item>

          <Text type="secondary" style={{ display: "block", fontSize: 13, marginBottom: 16 }}>
            {paymentDetailRows(savedDetails).length > 0
              ? "Your saved bank details will be printed on this invoice. "
              : "No bank details saved yet, so clients will not see where to transfer money. "}
            <Link href="/settings?tab=payments" className="font-semibold text-brand-600">Edit in Settings</Link>
          </Text>

          {/* Recurring */}
          <Card style={{ borderRadius: 12, border: "1px solid #e2e8f0" }} styles={{ body: { padding: 16 } }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              <SyncOutlined style={{ color: "#0ea5e9" }} />
              <Text strong>Recurring Invoice</Text>
              <Form.Item name="is_recurring" valuePropName="checked" style={{ margin: 0 }}>
                <Switch size="small" />
              </Form.Item>
            </div>
            <Form.Item noStyle shouldUpdate={(p, c) => p.is_recurring !== c.is_recurring}>
              {({ getFieldValue }) => getFieldValue("is_recurring") && (
                <Form.Item name="recurrence" label="Frequency" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                  <Select options={["weekly","monthly","quarterly","yearly"].map(v => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))} placeholder="Select frequency" />
                </Form.Item>
              )}
            </Form.Item>
          </Card>
        </Form>
      </Modal>
    </Page>
  );
}
