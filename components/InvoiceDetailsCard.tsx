"use client";

import { useEffect, useState } from "react";
import { Button, Card, Col, Form, Input, Row, Typography, message } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { createClient } from "@/lib/supabase/client";
import { DETAIL_LIMITS, isValidUpiId, type InvoiceDetails } from "@/lib/invoice-payments";
import { loadInvoiceDetails, saveInvoiceDetails } from "@/lib/invoice-details-store";

const { Text } = Typography;

const FIELDS: { name: keyof InvoiceDetails; label: string; placeholder: string }[] = [
  { name: "account_name", label: "Account name", placeholder: "Name on the bank account" },
  { name: "bank_name", label: "Bank name", placeholder: "State Bank of India" },
  { name: "account_number", label: "Account number or IBAN", placeholder: "Account number" },
  { name: "bank_code", label: "IFSC, SWIFT or sort code", placeholder: "SBIN0001234" },
  { name: "upi_id", label: "UPI ID", placeholder: "yourname@bank" },
  { name: "phone", label: "Phone number", placeholder: "+91 98765 43210" },
];

/** Settings card: the contact and bank details printed on every new invoice. */
export default function InvoiceDetailsCard() {
  const [form] = Form.useForm<InvoiceDetails>();
  const [saving, setSaving] = useState(false);
  const [msgApi, ctx] = message.useMessage();

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const saved = await loadInvoiceDetails(supabase, data.user.id);
      if (saved) form.setFieldsValue(saved);
    });
  }, [form]);

  async function save(values: InvoiceDetails) {
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const error = user ? await saveInvoiceDetails(supabase, user.id, values) : "Please sign in again.";
    setSaving(false);
    if (error) msgApi.error(error);
    else msgApi.success("Invoice details saved. New invoices will include them.");
  }

  return (
    <Card style={{ borderRadius: 14, border: "1px solid #e2e8f0", marginBottom: 32 }} styles={{ body: { padding: 24 } }}>
      {ctx}
      <Text strong style={{ fontSize: 16, display: "block", marginBottom: 4 }}>Invoice and bank details</Text>
      <Text type="secondary" style={{ fontSize: 14, display: "block", marginBottom: 20 }}>
        Printed on every new invoice, so clients know where to pay. Invoices you already made do not change. Leave a field empty to hide it.
      </Text>
      <Form form={form} layout="vertical" onFinish={save}>
        <Row gutter={16}>
          {FIELDS.map(f => (
            <Col xs={24} sm={12} key={f.name}>
              <Form.Item
                name={f.name}
                label={f.label}
                rules={f.name === "upi_id"
                  ? [{ validator: (_, v) => isValidUpiId(v ?? "") ? Promise.resolve() : Promise.reject(new Error("A UPI ID looks like name@bank")) }]
                  : undefined}
              >
                <Input placeholder={f.placeholder} maxLength={DETAIL_LIMITS[f.name]} autoComplete="off" />
              </Form.Item>
            </Col>
          ))}
        </Row>
        <Form.Item name="address" label="Business address">
          <Input.TextArea rows={2} maxLength={DETAIL_LIMITS.address} />
        </Form.Item>
        <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>Save invoice details</Button>
      </Form>
    </Card>
  );
}
