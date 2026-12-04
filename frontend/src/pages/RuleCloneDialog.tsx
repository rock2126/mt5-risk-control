import { Button, Form, Input, Modal, Select, Space } from "antd";
import { useState } from "react";
import { messageOf, useResource, write } from "../api/client";
import type { Rule, Source } from "../api/types";
import { Failure } from "../components/Results";
import { t } from "../i18n/locale";

interface Props {
  rule?: Rule;
  sources: Source[];
  close: () => void;
  saved: () => void;
}

export default function RuleCloneDialog({
  rule,
  sources,
  close,
  saved,
}: Props) {
  const all = useResource<Rule[]>(rule ? null : "/rules");
  const [source, setSource] = useState(rule?.dataSourceId);
  const [target, setTarget] = useState(rule?.dataSourceId);
  const [selected, setSelected] = useState<number[]>(rule?.id ? [rule.id] : []);
  const [name, setName] = useState(rule ? rule.name + t(" 副本") : "");
  const [preview, setPreview] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const platform = sources.find((s) => s.id === source)?.platform;
  const candidates = (rule ? [rule] : all.data || []).filter(
    (r) => r.dataSourceId === source,
  );
  const chosen = candidates.filter((r) => r.id && selected.includes(r.id));
  const options = (items: Source[]) =>
    items.map((s) => ({ label: s.name, value: s.id }));
  const ready = target && chosen.length && (!rule || name.trim());
  async function submit() {
    if (!ready) return;
    if (!preview) {
      setRequestId(crypto.randomUUID());
      setPreview(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await write("/rules/clones", "POST", {
        requestId,
        source,
        target,
        revisions: Object.fromEntries(chosen.map((r) => [r.id, r.revision])),
        name: rule ? name.trim() : undefined,
      });
      saved();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      title={rule ? t("复制规则") : t("批量复制规则")}
      maskClosable={!busy}
      closable={!busy}
      onCancel={busy ? undefined : close}
      footer={
        <Space>
          <Button
            disabled={busy}
            onClick={
              preview
                ? () => {
                    setPreview(false);
                    setError("");
                  }
                : close
            }
          >
            {preview ? t("返回") : t("取消")}
          </Button>
          <Button
            type="primary"
            loading={busy}
            disabled={!ready}
            onClick={submit}
          >
            {preview ? t("确认复制") : t("预览")}
          </Button>
        </Space>
      }
    >
      <Failure error={error || all.error} />
      <Form layout="vertical">
        <Form.Item label={t("来源数据源")}>
          <Select
            disabled={!!rule || preview}
            value={source}
            options={options(sources)}
            onChange={(id) => {
              setSource(id);
              setTarget(undefined);
              setSelected([]);
            }}
          />
        </Form.Item>
        <Form.Item label={t("目标数据源")}>
          <Select
            disabled={preview || !source}
            value={target}
            onChange={setTarget}
            options={options(sources.filter((s) => s.platform === platform))}
          />
        </Form.Item>
        {rule ? (
          <Form.Item label={t("规则名称")}>
            <Input
              maxLength={200}
              disabled={preview}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Form.Item>
        ) : (
          <Form.Item label={t("规则")}>
            <Select
              mode="multiple"
              optionFilterProp="label"
              disabled={preview || !source}
              value={selected}
              onChange={setSelected}
              options={candidates.map((r) => ({ value: r.id, label: r.name }))}
            />
          </Form.Item>
        )}
        {preview && <p>{t("新规则默认停用")}</p>}
      </Form>
    </Modal>
  );
}
