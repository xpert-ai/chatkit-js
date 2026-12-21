import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ProjectSetupField } from '@xpert-ai/xpert-sdk';
import { afterEach, assert, expect, it, vi } from 'vitest';
import { setLanguage } from '../../i18n';
import { ProjectSetupAdvanced } from './ProjectSetupFields';

const fields: ProjectSetupField[] = [
  {
    type: 'choice',
    key: 'output_key',
    label: { en_US: 'Format', zh_Hans: '格式', zh_Hant: '格式' },
    options: [
      {
        value: 'machine_format',
        label: { en_US: 'Document', zh_Hans: '文档', zh_Hant: '文件' },
      },
    ],
  },
  {
    type: 'multi_choice',
    key: 'include_key',
    minItems: 0,
    label: { en_US: 'Include', zh_Hans: '包含', zh_Hant: '包含' },
    description: {
      en_US: 'Pick any extras',
      zh_Hans: '选择附加项',
      zh_Hant: '選擇附加項',
    },
    options: [
      {
        value: 'item_a',
        label: { en_US: 'Notes', zh_Hans: '笔记', zh_Hant: '筆記' },
      },
      {
        value: 'item_b',
        label: { en_US: 'Tables', zh_Hans: '表格', zh_Hant: '表格' },
      },
    ],
  },
];
const value = {
  parameters: {
    internal_key: 'private_value',
    include_key: ['item_a', 'item_b'],
    output_key: 'machine_format',
  },
};
afterEach(() => {
  act(() => {
    setLanguage('en-US');
  });
});

it('uses the form order and localized labels in both views, preserving stored choices across locales', () => {
  setLanguage('zh-CN');
  const edit = vi.fn();
  const { container } = render(
    <ProjectSetupAdvanced
      form={{ parameters: fields }}
      value={value}
      disabled={false}
      edit={edit}
    />,
  );
  const summary = container.querySelector('summary');
  assert.isNotNull(summary);
  expect(summary).toHaveTextContent('流水线高级设置格式文档包含笔记、表格');
  expect(container.textContent).not.toMatch(
    /_key|machine_format|item_[ab]|private_value/,
  );
  fireEvent.click(summary);
  expect(screen.getByRole('combobox', { name: '格式' })).toHaveTextContent(
    '文档',
  );
  act(() => {
    setLanguage('zh-Hant');
  });
  expect(summary).toHaveTextContent('流水線進階設定格式文件包含筆記、表格');
  expect(screen.getByText('選擇附加項')).toBeVisible();
  act(() => {
    setLanguage('en-US');
  });
  expect(summary).toHaveTextContent(
    'Advanced pipeline settingsFormatDocumentIncludeNotes, Tables',
  );
  expect(edit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Notes' }));
  expect(edit).toHaveBeenCalledWith({
    parameters: { ...value.parameters, include_key: ['item_b'] },
  });
});

it('hides internal values when a choice is missing, a label is blank or no items are selected', () => {
  setLanguage('zh-CN');
  const { container } = render(
    <ProjectSetupAdvanced
      form={{ parameters: [{ ...fields[0], label: {} }, fields[1]] }}
      value={{ parameters: { output_key: 'retired_enum', include_key: [] } }}
      disabled={false}
      edit={vi.fn()}
    />,
  );
  const summary = container.querySelector('summary');
  assert.isNotNull(summary);
  expect(summary).toHaveTextContent('未命名设置不可用选项包含未选择');
  fireEvent.click(summary);
  expect(container.textContent).not.toMatch(/output_key|retired_enum/);
  expect(screen.getByRole('combobox')).toHaveTextContent('不可用选项');
});

it('summarizes scalar settings without echoing user text and omits empty sections', () => {
  setLanguage('en-US');
  const parameters: ProjectSetupField[] = [
    { key: 'flag', type: 'boolean', label: { en_US: 'Enabled' } },
    {
      key: 'limit',
      type: 'number',
      label: { en_US: 'Limit' },
      integer: true,
      min: 0,
      max: 10000,
    },
    {
      key: 'note',
      type: 'text',
      label: { en_US: 'Note' },
      minLength: 0,
      maxLength: 64,
    },
  ];
  const props = {
    value: { parameters: { flag: false, limit: 1000, note: 'hidden text' } },
    disabled: true,
    edit: vi.fn(),
  };
  const { container, rerender } = render(
    <ProjectSetupAdvanced form={{ parameters }} {...props} />,
  );
  const summary = container.querySelector('summary');
  assert.isNotNull(summary);
  expect(summary).toHaveTextContent('EnabledOffLimit1,000NoteConfigured');
  expect(summary.textContent).not.toContain('hidden text');
  rerender(<ProjectSetupAdvanced form={{ parameters: [] }} {...props} />);
  expect(container).toBeEmptyDOMElement();
});
