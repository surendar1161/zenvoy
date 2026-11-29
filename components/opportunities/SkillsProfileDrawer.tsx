"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Drawer, Form, Input, InputNumber, Select, Space, Typography, message } from "antd";
import { PLATFORM_IDS, PLATFORM_PROFILES, MAX_SKILLS } from "@/lib/job-fit";
import type { SaveResult, SkillProfile } from "@/lib/use-skill-profile";

const { Text } = Typography;

/**
 * Edit the skills profile that job postings are scored against. Private to the
 * owner. Agencies can also give each team member skills on the Capacity page.
 */
export default function SkillsProfileDrawer({
  open, onClose, profile, onSave, notice,
}: {
  open: boolean;
  onClose: () => void;
  profile: SkillProfile;
  onSave: (p: SkillProfile) => Promise<SaveResult>;
  /** Optional line shown at the top, e.g. when scoring needs skills first. */
  notice?: string;
}) {
  const [form] = Form.useForm<SkillProfile>();
  const [msgApi, ctx] = message.useMessage();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) form.setFieldsValue(profile);
  }, [open, profile, form]);

  async function submit() {
    const values = await form.validateFields();
    setSaving(true);
    const res = await onSave({ ...profile, ...values });
    setSaving(false);
    if (!res.ok) { msgApi.error(res.error); return; }
    msgApi.success("Skills profile saved");
    onClose();
  }

  return (
    <Drawer open={open} onClose={onClose} width={520} title="Your skills profile" destroyOnHidden={false}
      footer={<Space style={{ justifyContent: "flex-end", width: "100%" }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="primary" loading={saving} onClick={submit} data-testid="save-skills-profile">Save profile</Button>
      </Space>}>
      {ctx}
      {notice && <Alert type="info" showIcon message={notice} style={{ marginBottom: 16 }} />}
      <Text type="secondary" style={{ fontSize: 13, display: "block", marginBottom: 16 }}>
        DealPilot compares job postings with this profile. It is private to you and is never shown to clients.
      </Text>
      <Form form={form} layout="vertical" initialValues={profile}>
        <Form.Item name="headline" label="Headline" extra="One line about what you do, for example: Product designer for SaaS startups.">
          <Input maxLength={160} placeholder="What you do, in one line" />
        </Form.Item>
        <Form.Item name="skills" label="Skills and tools" extra={`Press Enter after each one. Up to ${MAX_SKILLS}.`}>
          <Select mode="tags" tokenSeparators={[","]} open={false} placeholder="e.g. React, Figma, SEO, Copywriting" data-testid="skills-input" />
        </Form.Item>
        <Form.Item name="services" label="Services you sell" extra="For example: Web design, Brand identity, Monthly SEO retainer.">
          <Select mode="tags" tokenSeparators={[","]} open={false} placeholder="e.g. Web design" />
        </Form.Item>
        <Space.Compact style={{ width: "100%" }}>
          <Form.Item name="currency" label="Currency" style={{ width: 110 }}>
            <Input maxLength={3} placeholder="USD" />
          </Form.Item>
          <Form.Item name="rate_min" label="Hourly rate from" style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: "100%" }} placeholder="40" />
          </Form.Item>
          <Form.Item name="rate_max" label="to" style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: "100%" }} placeholder="90" />
          </Form.Item>
        </Space.Compact>
        <Form.Item name="min_budget" label="Smallest project budget worth bidding on" extra="Jobs that state a lower budget score lower.">
          <InputNumber min={0} style={{ width: "100%" }} placeholder="500" />
        </Form.Item>
        <Form.Item name="preferred_platforms" label="Platforms you prefer" extra="Jobs from these places score slightly higher. Leave empty for no preference.">
          <Select mode="multiple" placeholder="Choose platforms"
            options={PLATFORM_IDS.map(id => ({ value: id, label: PLATFORM_PROFILES[id].label }))} />
        </Form.Item>
        <Form.Item name="avoid_keywords" label="Words to avoid" extra="If a post contains one of these, it is flagged and scores lower. For example: unpaid, equity only.">
          <Select mode="tags" tokenSeparators={[","]} open={false} placeholder="e.g. unpaid, test project" />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
