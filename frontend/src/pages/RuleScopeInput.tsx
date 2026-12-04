import RuleScopeTree from "./RuleScopeTree";
import { Button, Checkbox, Input, Select, Space } from "antd";
import { useState } from "react";
import { t } from "../i18n/locale";

export interface ScopeDirectory {
  groups: { name: string; currency: string | null }[];
  symbols: string[];
  symbolCategories: Record<string, string>;
  currencies: string[];
}

interface Props {
  id?: string;
  value?: string[];
  onChange?: (items: string[]) => void;
  choices: string[];
  categories?: Record<string, string>;
}

export default function RuleScopeInput({
  id,
  value = [],
  onChange,
  choices,
  categories,
}: Props) {
  const [exclude, setExclude] = useState(false);
  const [search, setSearch] = useState("");
  const matches = choices.filter((item) =>
    (item + " " + (categories?.[item] ?? ""))
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );
  function entry(raw: string) {
    const item = raw.trim();
    return exclude && item && !item.startsWith("!") ? "!" + item : item;
  }
  function update(items: string[]) {
    // Changing inclusion mode only applies to newly added items.
    onChange?.([
      ...new Set(
        items
          .map((s) => (value.includes(s) ? s : entry(s)))
          .filter((s) => s && s !== "!"),
      ),
    ]);
  }
  function toggle(items: string[], checked: boolean) {
    if (checked) return update([...value, ...items.map(entry)]);
    const removed = new Set(items);
    update(value.filter((item) => !removed.has(item.replace(/^!/, ""))));
  }
  return (
    <div className="rule-scope-input">
      <Select
        id={id}
        mode="tags"
        value={value}
        onChange={update}
        allowClear
        tokenSeparators={[",", "，"]}
        placeholder={t("全部（不限制）")}
        options={matches.map((s) => ({ value: entry(s) }))}
      />
      {choices.length > 0 && (
        <Input
          size="small"
          allowClear
          aria-label={t("搜索分类和名称")}
          placeholder={t("搜索分类和名称")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      <Space size="small" wrap>
        <Checkbox
          checked={exclude}
          onChange={(e) => setExclude(e.target.checked)}
        >
          {t("作为排除条件添加")}
        </Checkbox>
        {choices.length > 0 && (
          <Button
            type="link"
            size="small"
            disabled={!matches.length}
            onClick={() => {
              toggle(matches, true);
            }}
          >
            {t("选择搜索结果")} ({matches.length})
          </Button>
        )}
        {choices.length > 0 && (
          <Button
            type="link"
            size="small"
            onClick={() => toggle(matches, false)}
          >
            {t("清空搜索结果")}
          </Button>
        )}
      </Space>
      {categories && choices.length > 0 && (
        <details>
          <summary>{t("按分类选择")}</summary>
          <RuleScopeTree
            choices={matches}
            categories={categories}
            selected={value}
            toggle={toggle}
          />
        </details>
      )}
    </div>
  );
}
