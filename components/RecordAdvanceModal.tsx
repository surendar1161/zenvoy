"use client";

import { useEffect, useState } from "react";
import { InputNumber, Modal, Typography } from "antd";
import { advanceError, roundMoney } from "@/lib/invoice-payments";

const { Text } = Typography;

interface Props {
  open: boolean;
  currency: string;
  total: number;
  current: number;
  onClose: () => void;
  /** Saves the new total received; resolves to false when saving failed. */
  onSave: (amount: number) => Promise<boolean>;
}

/** Sets how much of an invoice the client has paid so far. */
export default function RecordAdvanceModal({ open, currency, total, current, onClose, onSave }: Props) {
  const [amount, setAmount] = useState<number>(current);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setAmount(current); }, [open, current]);

  const error = advanceError(amount, total);
  const balance = roundMoney(total - amount);

  async function save() {
    setSaving(true);
    const ok = await onSave(roundMoney(amount));
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Modal open={open} title="Record advance payment" okText="Save" onOk={save} onCancel={onClose}
      confirmLoading={saving} okButtonProps={{ disabled: !!error }}>
      <label htmlFor="advance-amount" style={{ display: "block", marginBottom: 6 }}>Total received so far ({currency})</label>
      <InputNumber id="advance-amount" min={0} precision={2} value={amount} onChange={v => setAmount(v ?? 0)} style={{ width: "100%" }} />
      <Text type={error ? "danger" : "secondary"} style={{ display: "block", marginTop: 10 }}>
        {error ?? (balance === 0 ? "This covers the full total, so the invoice will be marked as paid." : `Balance due: ${currency} ${balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`)}
      </Text>
    </Modal>
  );
}
