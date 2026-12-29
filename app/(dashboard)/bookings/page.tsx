"use client";

import { useEffect, useState } from "react";
import {
  Button, Card, Checkbox, DatePicker, Form, Input, Modal, Select, Space, Spin,
  Table, Tabs, Tag, Tooltip, Typography, message,
} from "antd";
import {
  CalendarOutlined, PlusOutlined, DeleteOutlined, EditOutlined,
  VideoCameraOutlined, LinkOutlined, CheckCircleOutlined,
  CloseCircleOutlined, ClockCircleOutlined, ExclamationCircleOutlined,
  MailOutlined,
} from "@ant-design/icons";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import ClientSelect, { type ClientOption } from "@/components/ClientSelect";
import { Page, PageHeader, EmptyState } from "@/components/app/ui";
import { Button as BrandButton } from "@/components/site/ui";
import type { ClientEmailResult } from "@/lib/booking-notify";

const { Text } = Typography;

interface Booking {
  id: string;
  title: string;
  description: string | null;
  scheduled_at: string | null;
  duration_minutes: number;
  timezone: string | null;
  status: string;
  meeting_link: string | null;
  meeting_platform: string | null;
  client_id: string | null;
  client_name: string | null;
  client_email: string | null;
  notes: string | null;
  source: string;
  created_at: string;
  clients?: { name: string } | null;
}

const STATUS_CONFIG: Record<string, { color: string; icon: React.ReactNode }> = {
  pending: { color: "blue", icon: <ClockCircleOutlined /> },
  confirmed: { color: "green", icon: <CheckCircleOutlined /> },
  completed: { color: "default", icon: <CheckCircleOutlined /> },
  cancelled: { color: "red", icon: <CloseCircleOutlined /> },
  no_show: { color: "orange", icon: <ExclamationCircleOutlined /> },
};

/** Whether the client can still be told about this meeting: it has a time ahead and was not closed. */
const isUpcoming = (b: Pick<Booking, "scheduled_at" | "status">) =>
  !!b.scheduled_at && dayjs(b.scheduled_at).isAfter(dayjs()) && ["pending", "confirmed"].includes(b.status);

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("upcoming");
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [notifyClient, setNotifyClient] = useState(true);
  const [form] = Form.useForm();
  const [msgApi, ctx] = message.useMessage();

  useEffect(() => { loadBookings(tab); }, [tab]);

  async function loadBookings(t: string) {
    setLoading(true);
    const res = await fetch(`/api/bookings?tab=${t}`);
    if (res.ok) setBookings(await res.json());
    setLoading(false);
  }

  function openCreate() {
    setEditTarget(null);
    setSelectedClient(null);
    setNotifyClient(true);
    form.resetFields();
    setModalOpen(true);
  }

  function openEdit(b: Booking) {
    setEditTarget(b);
    // Calls booked on Calendly or similar are already confirmed to the client by that tool.
    setNotifyClient(b.source === "manual");
    setSelectedClient(b.client_id ? { id: b.client_id, name: b.client_name ?? "", company: null, email: b.client_email, phone: null, avatar_color: "#94a3b8" } : null);
    form.setFieldsValue({
      title: b.title,
      client_id: b.client_id ?? undefined,
      client_name: b.client_name ?? "",
      client_email: b.client_email ?? "",
      scheduled_at: b.scheduled_at ? dayjs(b.scheduled_at) : null,
      duration_minutes: b.duration_minutes,
      meeting_link: b.meeting_link ?? "",
      notes: b.notes ?? "",
      status: b.status,
    });
    setModalOpen(true);
  }

  /** Say what really happened: saved, and whether the client's email went out. */
  function showSaved(saved: string, email?: ClientEmailResult) {
    if (email?.failed) msgApi.warning(`${saved}, but the client was not emailed. ${email.error ?? ""}`, 6);
    else msgApi.success(email?.sent ? `${saved}. The client was emailed.` : saved);
  }

  async function handleSave() {
    const values = await form.validateFields();
    setSaving(true);
    const payload = {
      title: values.title,
      client_id: selectedClient?.id ?? null,
      client_name: values.client_name || null,
      client_email: values.client_email || null,
      scheduled_at: values.scheduled_at ? values.scheduled_at.toISOString() : null,
      duration_minutes: values.duration_minutes ?? 30,
      meeting_link: values.meeting_link || null,
      notes: values.notes || null,
      status: values.status ?? "pending",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      notify_client: notifyClient,
    };

    const isEdit = !!editTarget;
    const res = await fetch(isEdit ? `/api/bookings/${editTarget!.id}` : "/api/bookings", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      msgApi.error(data?.error ?? "Failed to save");
      return;
    }

    setModalOpen(false);
    loadBookings(tab);
    showSaved(isEdit ? "Updated" : "Booking created", data?.client_email_result);
  }

  function deleteBooking(b: Booking) {
    const canNotify = isUpcoming(b) && !!b.client_email;
    let notify = canNotify && b.source === "manual";
    Modal.confirm({
      title: "Delete this booking?",
      content: canNotify && (
        <Checkbox defaultChecked={notify} onChange={e => { notify = e.target.checked; }}>
          Email a cancellation to {b.client_email}
        </Checkbox>
      ),
      okText: "Delete",
      okType: "danger",
      onOk: async () => {
        const res = await fetch(`/api/bookings/${b.id}${notify ? "?notify=1" : ""}`, { method: "DELETE" });
        const data = await res.json().catch(() => null);
        if (!res.ok) { msgApi.error(data?.error ?? "Failed to delete"); return; }
        setBookings(prev => prev.filter(x => x.id !== b.id));
        showSaved("Deleted", data?.client_email_result);
      },
    });
  }

  const columns: TableColumnsType<Booking> = [
    {
      title: "Meeting", key: "title",
      render: (_, b) => (
        <div>
          <Text strong style={{ fontSize: 13 }}>{b.title}</Text>
          {b.client_name && <Text type="secondary" style={{ display: "block", fontSize: 12 }}>with {b.client_name}</Text>}
        </div>
      ),
    },
    {
      title: "Date & Time", key: "datetime", width: 200,
      render: (_, b) => b.scheduled_at ? (
        <div>
          <Text style={{ fontSize: 13 }}>{new Date(b.scheduled_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</Text>
          <Text type="secondary" style={{ display: "block", fontSize: 12 }}>
            {new Date(b.scheduled_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · {b.duration_minutes}min
          </Text>
        </div>
      ) : b.source === "manual"
        ? <Text type="secondary" style={{ fontSize: 12 }}>Not scheduled</Text>
        : <Button type="link" size="small" style={{ padding: 0, fontSize: 12 }} onClick={() => openEdit(b)}>Booked, add the time</Button>,
    },
    {
      title: "Status", key: "status", width: 120,
      render: (_, b) => {
        const cfg = STATUS_CONFIG[b.status] ?? STATUS_CONFIG.pending;
        return <Tag color={cfg.color} icon={cfg.icon} style={{ borderRadius: 12, textTransform: "capitalize" }}>{b.status}</Tag>;
      },
    },
    {
      title: "Source", key: "source", width: 100,
      render: (_, b) => <Tag style={{ borderRadius: 12, fontSize: 11, textTransform: "capitalize" }}>{b.source}</Tag>,
    },
    {
      title: "", key: "actions", width: 120,
      render: (_, b) => (
        <Space>
          {b.meeting_link && (
            <Tooltip title="Join meeting">
              <a href={b.meeting_link} target="_blank" rel="noopener noreferrer">
                <Button type="text" size="small" icon={<VideoCameraOutlined />} />
              </a>
            </Tooltip>
          )}
          <Tooltip title="Edit">
            <Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEdit(b)} />
          </Tooltip>
          <Tooltip title="Delete">
            <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => deleteBooking(b)} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Page>
      {ctx}

      <PageHeader
        title="Bookings"
        sub="Meetings you add, and calls clients book from your proposals and portals."
        count={bookings.length}
        action={<BrandButton onClick={openCreate}><PlusOutlined /> Add Booking</BrandButton>}
      />

      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: "upcoming", label: "Upcoming" },
        { key: "past", label: "Past" },
      ]} />

      {loading ? (
        <div style={{ textAlign: "center", padding: 80 }}><Spin size="large" /></div>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarOutlined />}
          title={tab === "upcoming" ? "No upcoming bookings" : "No past bookings"}
          body={tab === "upcoming"
            ? "Set up your scheduling link in Settings to let clients book calls directly from proposals and portals."
            : "Completed and cancelled bookings will appear here."}
        >
          {tab === "upcoming" && (
            <BrandButton onClick={openCreate}><PlusOutlined /> Add Your First Booking</BrandButton>
          )}
        </EmptyState>
      ) : (
        <Card style={{ borderRadius: 16, border: "1px solid #e2e8f0" }} styles={{ body: { padding: 0 } }}>
          <Table dataSource={bookings} columns={columns} rowKey="id" pagination={{ pageSize: 15 }} />
        </Card>
      )}

      <Modal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        title={editTarget ? "Edit Booking" : "Add Booking"}
        width={520}
        footer={[
          <Button key="cancel" onClick={() => setModalOpen(false)}>Cancel</Button>,
          <Button key="save" type="primary" loading={saving} onClick={handleSave}
            style={{ borderRadius: 8, fontWeight: 600 }}>
            {editTarget ? "Update" : "Create"}
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical" initialValues={{ duration_minutes: 30, status: "pending" }}>
          <Form.Item name="title" label="Title" rules={[{ required: true }]}>
            <Input placeholder="e.g., Kickoff Call" />
          </Form.Item>
          <Form.Item label="Client">
            <ClientSelect
              value={selectedClient?.id}
              size="middle"
              onSelect={(client: ClientOption | null) => {
                setSelectedClient(client);
                form.setFieldsValue({
                  client_name: client?.name ?? "",
                  client_email: client?.email ?? "",
                });
              }}
              placeholder="Select a client…"
            />
            {selectedClient?.email && (
              <Text type="secondary" style={{ fontSize: 12, marginTop: 4, display: "block" }}>
                <MailOutlined style={{ marginRight: 4 }} />{selectedClient.email}
              </Text>
            )}
          </Form.Item>
          <Form.Item name="client_name" hidden><Input /></Form.Item>
          <Form.Item name="client_email" hidden><Input /></Form.Item>
          <div style={{ display: "flex", gap: 12 }}>
            <Form.Item name="scheduled_at" label="Date & Time" style={{ flex: 1 }}>
              <DatePicker showTime format="YYYY-MM-DD HH:mm" style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="duration_minutes" label="Duration (min)" style={{ width: 120 }}>
              <Select options={[
                { value: 15, label: "15 min" },
                { value: 30, label: "30 min" },
                { value: 45, label: "45 min" },
                { value: 60, label: "60 min" },
                { value: 90, label: "90 min" },
              ]} />
            </Form.Item>
          </div>
          <Form.Item name="meeting_link" label="Meeting Link">
            <Input prefix={<LinkOutlined />} placeholder="https://zoom.us/j/..." />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} placeholder="Any notes about this meeting" />
          </Form.Item>
          {editTarget && (
            <Form.Item name="status" label="Status">
              <Select options={[
                { value: "pending", label: "Pending" },
                { value: "confirmed", label: "Confirmed" },
                { value: "completed", label: "Completed" },
                { value: "cancelled", label: "Cancelled" },
                { value: "no_show", label: "No Show" },
              ]} />
            </Form.Item>
          )}
          <Form.Item noStyle shouldUpdate>
            {({ getFieldValue }) => {
              const email = getFieldValue("client_email");
              const at = getFieldValue("scheduled_at");
              const upcoming = (at && dayjs(at).isAfter(dayjs())) || (editTarget && isUpcoming(editTarget));
              if (!email || !upcoming) return null;
              return (
                <Checkbox checked={notifyClient} onChange={e => setNotifyClient(e.target.checked)}>
                  {editTarget ? `Email ${email} if the details change or it is cancelled` : `Email a calendar invite to ${email}`}
                </Checkbox>
              );
            }}
          </Form.Item>
        </Form>
      </Modal>
    </Page>
  );
}
