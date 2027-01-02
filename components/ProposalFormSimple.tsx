"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  Alert, Button, Card, Col, DatePicker, Form, Input, InputNumber,
  Row, Select, Space, Typography, message, Collapse, Tag, Progress,
  Divider,
} from "antd";
import {
  ThunderboltOutlined, CheckCircleOutlined, UserOutlined,
  DollarOutlined, CalendarOutlined, FileTextOutlined,
  PlusOutlined, SaveOutlined, InfoCircleOutlined,
} from "@ant-design/icons";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import ClientSelect from "@/components/ClientSelect";
import type { ClientOption } from "@/components/ClientSelect";
import dayjs, { Dayjs } from "dayjs";
import { FORM_RESPONSE_SLUG, clearHandoff, loadHandoff, matchProjectType } from "@/lib/preview-handoff";
import { parseDuration, readGeneratePrefill } from "@/lib/generate-prefill";
import { takeExtensionBrief } from "@/lib/extension-handoff";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const { Option } = Select;
const { Panel } = Collapse;

const CURRENCIES = ["USD", "GBP", "EUR", "AUD", "CAD", "INR", "SGD", "AED"];
const PROJECT_TYPES = [
  "Web Design & Development",
  "Mobile App Development",
  "Branding & Identity",
  "SEO & Content Marketing",
  "Social Media Management",
  "Copywriting",
  "Video Production",
  "UI/UX Design",
  "Data Analysis",
  "Consulting",
  "Other",
];

interface SimpleFormData {
  clientId?: string;
  clientName: string;
  clientCompany?: string;
  projectType: string;
  projectDescription: string;
  deliverables?: string;
  tone?: string;
  budget: number;
  currency: string;
  timeline: [Dayjs, Dayjs] | null;
  depositPercent: number;
}

const DRAFT_KEY = "dealpilot_proposal_draft";

interface ProposalFormSimpleProps {
  onGenerate: (data: any) => void;
  loading: boolean;
}

export default function ProposalFormSimple({ onGenerate, loading }: ProposalFormSimpleProps) {
  const [form] = Form.useForm<SimpleFormData>();
  const [msgApi, ctx] = message.useMessage();
  const [user, setUser] = useState<User | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [completedFields, setCompletedFields] = useState(0);
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const searchParams = useSearchParams();
  const [showDeliverables, setShowDeliverables] = useState(false);
  // True while an older draft waits for the user's choice. Auto-save pauses so it is not overwritten.
  const [draftWaiting, setDraftWaiting] = useState(false);
  const loadedRef = useRef(false);
  const prefilledRef = useRef(false);

  // Total required fields
  const REQUIRED_FIELDS = 5;

  // Load user info
  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => {
      setUser(data.user);
    });
  }, []);

  /** Puts the saved draft into the form. Returns false when there is no usable draft. */
  function restoreDraft(): boolean {
    const draft = localStorage.getItem(DRAFT_KEY);
    if (!draft) return false;
    try {
      const parsed = JSON.parse(draft);
      form.resetFields();
      form.setFieldsValue({
        ...parsed,
        timeline: parsed.timeline
          ? [dayjs(parsed.timeline[0]), dayjs(parsed.timeline[1])]
          : null,
      });
      setShowDeliverables(!!parsed.deliverables);
      msgApi.info("Draft restored from last session");
      setLastSaved(new Date(parsed.savedAt));
      handleFieldsChange();
      return true;
    } catch {
      return false; // Invalid draft, ignore
    }
  }

  // Fill the form once: from the link that was clicked, then a brief sent by the browser
  // extension, otherwise from the saved draft.
  // The two are never mixed, so one client's brief cannot end up under another client's name.
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    const prefill = readGeneratePrefill(searchParams, PROJECT_TYPES) ?? takeExtensionBrief(PROJECT_TYPES);
    if (!prefill) { restoreDraft(); return; }
    prefilledRef.current = true;

    const duration = parseDuration(prefill.timeline);
    form.setFieldsValue({
      clientName: prefill.clientName,
      clientCompany: prefill.clientCompany,
      projectType: prefill.projectType,
      projectDescription: prefill.projectDescription,
      deliverables: prefill.deliverables,
      tone: prefill.tone,
      budget: prefill.totalBudget,
      ...(prefill.depositPercent ? { depositPercent: prefill.depositPercent } : {}),
      ...(duration ? { timeline: [dayjs(), dayjs().add(duration.amount, duration.unit)] } : {}),
    } as Partial<SimpleFormData>);
    setShowDeliverables(!!prefill.deliverables);
    setDraftWaiting(!!localStorage.getItem(DRAFT_KEY));
    handleFieldsChange();
    msgApi.info(duration
      ? "We filled this in for you, with dates starting today. Check it, then generate."
      : "We filled this in for you. Check it, then generate.");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Brief typed into the public generator preview before sign-up. Fills only
  // empty fields, so a restored draft or anything already typed is never overwritten.
  useEffect(() => {
    // Details from the clicked link or the extension win; the brief stays saved for the next plain visit.
    if (prefilledRef.current) return;
    const handoff = loadHandoff();
    if (!handoff) return;
    const patch: Partial<SimpleFormData> = {};
    if (!form.getFieldValue("projectDescription")) patch.projectDescription = handoff.brief;
    if (handoff.clientName && !form.getFieldValue("clientName")) patch.clientName = handoff.clientName;
    if (handoff.clientCompany && !form.getFieldValue("clientCompany")) patch.clientCompany = handoff.clientCompany;
    if (!form.getFieldValue("projectType")) {
      const type = matchProjectType(`${handoff.slug} ${handoff.projectType}`, PROJECT_TYPES);
      if (type) patch.projectType = type;
    }
    if (Object.keys(patch).length > 0) {
      form.setFieldsValue(patch);
      handleFieldsChange();
      msgApi.info(handoff.slug === FORM_RESPONSE_SLUG
        ? "We filled this in from the form response. Check it, then generate."
        : "We brought over the brief you wrote on the website. Check it, then generate.");
    }
    clearHandoff();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, msgApi]);

  // Auto-save to localStorage
  useEffect(() => {
    if (draftWaiting) return;
    const interval = setInterval(() => {
      // "true" includes values without a visible field, such as the client's company.
      const values = form.getFieldsValue(true) as SimpleFormData;
      if (values.clientName || values.projectDescription) {
        setAutoSaving(true);
        const draft = {
          ...values,
          timeline: values.timeline
            ? [values.timeline[0]?.toISOString(), values.timeline[1]?.toISOString()]
            : null,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        setLastSaved(new Date());
        setTimeout(() => setAutoSaving(false), 500);
      }
    }, 10000); // Auto-save every 10 seconds

    return () => clearInterval(interval);
  }, [form, draftWaiting]);

  // Track field completion
  const handleFieldsChange = () => {
    const values = form.getFieldsValue();
    let completed = 0;
    if (values.clientName) completed++;
    if (values.projectType) completed++;
    if (values.projectDescription && values.projectDescription.length >= 50) completed++;
    if (values.budget && values.budget >= 100) completed++;
    if (values.timeline && values.timeline[0] && values.timeline[1]) completed++;
    setCompletedFields(completed);
  };

  const handleClientSelect = (client: ClientOption | null) => {
    if (client) {
      form.setFieldsValue({
        clientName: client.name,
        clientCompany: client.company ?? undefined,
        clientId: client.id,
      });
      handleFieldsChange();
    }
  };

  const handleSubmit = async (visible: SimpleFormData) => {
    // Company and tone have no visible field, so the form does not pass them to onFinish.
    const values: SimpleFormData = { ...form.getFieldsValue(true), ...visible };

    // Clear the draft, unless it is an older one the user has not decided about
    if (!draftWaiting) localStorage.removeItem(DRAFT_KEY);

    // Calculate deposit
    const depositAmount = Math.round(values.budget * values.depositPercent / 100);

    // Prepare data for generation
    const proposalData = {
      freelancerName: user?.user_metadata?.full_name || "",
      freelancerEmail: user?.email || "",
      freelancerTitle: "Professional", // Can be enhanced later
      clientName: values.clientName,
      clientCompany: values.clientCompany,
      projectType: values.projectType,
      projectDescription: values.projectDescription,
      deliverables: values.deliverables ?? "", // Extracted by AI when empty
      timeline: values.timeline
        ? `${values.timeline[0].format("MMM D, YYYY")} → ${values.timeline[1].format("MMM D, YYYY")}`
        : "",
      totalBudget: values.budget,
      currency: values.currency,
      depositPercent: values.depositPercent,
      depositAmount,
      tone: values.tone ?? "professional",
      sections: [], // Use defaults
    };

    onGenerate(proposalData);
  };

  const progressPercent = (completedFields / REQUIRED_FIELDS) * 100;

  return (
    <div style={{ maxWidth: 680, margin: "0 auto" }}>
      {ctx}

      {draftWaiting && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16, borderRadius: 12 }}
          message="You have an older unfinished draft"
          description="This form shows the details from the link you clicked. Auto-save is paused until you choose."
          action={
            <Space direction="vertical" size={6}>
              <Button size="small" type="primary" onClick={() => {
                if (!restoreDraft()) msgApi.error("The old draft could not be opened.");
                setDraftWaiting(false);
              }}>Open old draft</Button>
              <Button size="small" onClick={() => { localStorage.removeItem(DRAFT_KEY); setDraftWaiting(false); }}>Delete old draft</Button>
            </Space>
          }
        />
      )}

      {/* Progress Indicator */}
      <Card
        size="small"
        style={{
          marginBottom: 24,
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          background: "linear-gradient(135deg, #eff6ff 0%, #fff 100%)",
        }}
      >
        <Space direction="vertical" style={{ width: "100%" }} size={8}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Space>
              <Text strong style={{ fontSize: 13 }}>
                {completedFields === REQUIRED_FIELDS ? "✅ Ready to generate!" : `📝 ${completedFields} of ${REQUIRED_FIELDS} required fields`}
              </Text>
              {autoSaving && <Tag color="blue" style={{ fontSize: 11 }}>Saving...</Tag>}
              {!autoSaving && lastSaved && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  Saved {dayjs(lastSaved).fromNow()}
                </Text>
              )}
            </Space>
            {completedFields === REQUIRED_FIELDS && (
              <CheckCircleOutlined style={{ color: "#10b981", fontSize: 18 }} />
            )}
          </div>
          <Progress
            percent={progressPercent}
            showInfo={false}
            strokeColor={{
              "0%": "#0ea5e9",
              "100%": "#10b981",
            }}
            trailColor="#e2e8f0"
            strokeWidth={8}
            style={{ marginBottom: 0 }}
          />
        </Space>
      </Card>

      {/* Main Form */}
      <Form
        form={form}
        layout="vertical"
        size="large"
        onFinish={handleSubmit}
        onFieldsChange={handleFieldsChange}
        initialValues={{
          currency: "USD",
          depositPercent: 50,
        }}
      >
        <Card
          style={{ borderRadius: 16, border: "1px solid #e2e8f0", marginBottom: 20 }}
          styles={{ body: { padding: 32 } }}
        >
          <Space direction="vertical" size={20} style={{ width: "100%" }}>
            {/* Client Selection */}
            <div>
              <Form.Item
                label={
                  <Space>
                    <UserOutlined style={{ color: "#7c3aed" }} />
                    <Text strong style={{ fontSize: 14 }}>Client</Text>
                    <Text type="danger">*</Text>
                  </Space>
                }
                name="clientName"
                rules={[{ required: true, message: "Please select or enter a client name" }]}
                extra={
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Choose from your existing clients or create a new one
                  </Text>
                }
                style={{ marginBottom: 0 }}
              >
                <ClientSelect
                  onSelect={handleClientSelect}
                  placeholder="Select a client or type to create new..."
                  size="large"
                />
              </Form.Item>
            </div>

            {/* Project Type */}
            <div>
              <Form.Item
                label={
                  <Space>
                    <FileTextOutlined style={{ color: "#10b981" }} />
                    <Text strong style={{ fontSize: 14 }}>Project Type</Text>
                    <Text type="danger">*</Text>
                  </Space>
                }
                name="projectType"
                rules={[{ required: true, message: "Please select a project type" }]}
                style={{ marginBottom: 0 }}
              >
                <Select
                  placeholder="What type of project is this?"
                  showSearch
                  optionFilterProp="children"
                >
                  {PROJECT_TYPES.map((type) => (
                    <Option key={type} value={type}>
                      {type}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </div>

            {/* Project Description */}
            <div>
              <Form.Item
                label={
                  <Space>
                    <FileTextOutlined style={{ color: "#3b82f6" }} />
                    <Text strong style={{ fontSize: 14 }}>What does the client need?</Text>
                    <Text type="danger">*</Text>
                  </Space>
                }
                name="projectDescription"
                rules={[
                  { required: true, message: "Please describe the project" },
                  { min: 50, message: "Please provide at least 50 characters for better AI generation" },
                ]}
                extra={
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    The more detail you provide, the better the AI-generated proposal will be
                  </Text>
                }
                style={{ marginBottom: 0 }}
              >
                <TextArea
                  rows={4}
                  placeholder="Example: Redesign e-commerce website with modern UI, integrate payment gateway, add product search and filtering, mobile-responsive design..."
                  showCount
                  maxLength={2000}
                />
              </Form.Item>
            </div>

            {/* Deliverables: shown when the link or draft brought some, so nothing is sent unseen */}
            {showDeliverables && (
              <Form.Item
                label={<Text strong style={{ fontSize: 14 }}>Deliverables</Text>}
                name="deliverables"
                style={{ marginBottom: 0 }}
              >
                <TextArea autoSize={{ minRows: 4, maxRows: 12 }} />
              </Form.Item>
            )}

            <Divider style={{ margin: "8px 0" }} />

            {/* Budget & Currency */}
            <Row gutter={16}>
              <Col xs={24} sm={16}>
                <Form.Item
                  label={
                    <Space>
                      <DollarOutlined style={{ color: "#f59e0b" }} />
                      <Text strong style={{ fontSize: 14 }}>Total Budget</Text>
                      <Text type="danger">*</Text>
                    </Space>
                  }
                  name="budget"
                  rules={[
                    { required: true, message: "Please enter a budget" },
                    { type: "number", min: 100, message: "Budget must be at least 100" },
                  ]}
                  style={{ marginBottom: 0 }}
                >
                  <InputNumber
                    style={{ width: "100%" }}
                    placeholder="5000"
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                    parser={(value) => value!.replace(/\$\s?|(,*)/g, "") as unknown as number}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label={
                    <Text strong style={{ fontSize: 14 }}>Currency</Text>
                  }
                  name="currency"
                  style={{ marginBottom: 0 }}
                >
                  <Select>
                    {CURRENCIES.map((curr) => (
                      <Option key={curr} value={curr}>
                        {curr}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            {/* Deposit Percentage */}
            <Form.Item noStyle shouldUpdate>
              {({ getFieldValue }) => {
                const budget = getFieldValue("budget") || 0;
                const currency = getFieldValue("currency") || "USD";
                const depositPercent = getFieldValue("depositPercent") || 50;
                const depositAmount = Math.round(budget * depositPercent / 100);
                const balanceAmount = budget - depositAmount;

                return (
                  <div>
                    <Form.Item
                      label={<Text strong style={{ fontSize: 14 }}>Deposit Percentage</Text>}
                      name="depositPercent"
                      style={{ marginBottom: 12 }}
                    >
                      <Select>
                        {[25, 30, 40, 50, 60, 100].map((percent) => (
                          <Option key={percent} value={percent}>
                            {percent}%
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>

                    {budget > 0 && (
                      <div
                        style={{
                          background: "#eff6ff",
                          borderRadius: 10,
                          padding: "12px 16px",
                          border: "1px solid #bfdbfe",
                        }}
                      >
                        <Row gutter={16}>
                          <Col span={12}>
                            <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                              Deposit ({depositPercent}%)
                            </Text>
                            <Text strong style={{ fontSize: 16, color: "#1d4ed8" }}>
                              {currency} {depositAmount.toLocaleString()}
                            </Text>
                          </Col>
                          <Col span={12}>
                            <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                              Balance on completion
                            </Text>
                            <Text strong style={{ fontSize: 16, color: "#3b82f6" }}>
                              {currency} {balanceAmount.toLocaleString()}
                            </Text>
                          </Col>
                        </Row>
                      </div>
                    )}
                  </div>
                );
              }}
            </Form.Item>

            {/* Timeline */}
            <div>
              <Form.Item
                label={
                  <Space>
                    <CalendarOutlined style={{ color: "#0ea5e9" }} />
                    <Text strong style={{ fontSize: 14 }}>Project Timeline</Text>
                    <Text type="danger">*</Text>
                  </Space>
                }
                name="timeline"
                rules={[{ required: true, message: "Please select start and end dates" }]}
                extra={
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    When will the project start and when should it be completed?
                  </Text>
                }
                style={{ marginBottom: 0 }}
              >
                <DatePicker.RangePicker
                  style={{ width: "100%" }}
                  format="MMM D, YYYY"
                  placeholder={["Start date", "End date"]}
                  separator="→"
                  disabledDate={(date) => date && date < dayjs().startOf("day")}
                />
              </Form.Item>
            </div>
          </Space>
        </Card>

        {/* Optional Advanced Options (Collapsed by default) */}
        <Collapse
          ghost
          bordered={false}
          expandIcon={({ isActive }) => (
            <PlusOutlined
              rotate={isActive ? 45 : 0}
              style={{ fontSize: 16, color: "#64748b" }}
            />
          )}
          onChange={(keys) => setShowAdvanced(keys.length > 0)}
          style={{ marginBottom: 20 }}
        >
          <Panel
            header={
              <Card
                size="small"
                style={{
                  borderRadius: 12,
                  border: "1.5px dashed #e2e8f0",
                  background: "#fafafa",
                  cursor: "pointer",
                }}
                styles={{ body: { padding: "14px 16px" } }}
              >
                <Space>
                  <InfoCircleOutlined style={{ color: "#0ea5e9", fontSize: 18 }} />
                  <div>
                    <Text strong style={{ display: "block", fontSize: 14 }}>
                      ✨ Optional Enhancements
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Add pricing tiers, payment milestones, Stripe link, etc. (You can also add these after generation)
                    </Text>
                  </div>
                </Space>
              </Card>
            }
            key="advanced"
            showArrow={false}
          >
            <Card
              style={{
                borderRadius: 12,
                border: "1px solid #e2e8f0",
                marginTop: 12,
              }}
              styles={{ body: { padding: 24 } }}
            >
              <Alert
                type="info"
                showIcon
                message="Coming Soon"
                description="Advanced options like pricing tiers, milestones, and custom sections will be available here. For now, you can add these after generating your proposal."
                style={{ borderRadius: 10 }}
              />
            </Card>
          </Panel>
        </Collapse>

        {/* Generate Button */}
        <Button
          type="primary"
          htmlType="submit"
          size="large"
          block
          loading={loading}
          disabled={completedFields < REQUIRED_FIELDS}
          icon={<ThunderboltOutlined />}
          style={{
            height: 56,
            borderRadius: 12,
            fontSize: 16,
            fontWeight: 700,
            boxShadow: completedFields === REQUIRED_FIELDS ? "0 4px 12px rgba(14, 165, 233, 0.3)" : "none",
          }}
        >
          {loading ? "Generating Your Proposal..." : "Generate Proposal with AI"}
        </Button>

        <div style={{ textAlign: "center", marginTop: 12 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            ⚡ Takes ~30 seconds • ✏️ You can edit after generation • 💾 Auto-saves every 10s
          </Text>
        </div>
      </Form>
    </div>
  );
}
