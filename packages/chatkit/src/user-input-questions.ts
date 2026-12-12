import type { RequestUserInputQuestion } from './interrupt.js';

/** Ordinary clarification; answers supply information, never action approval. */
export interface RequestUserInputQuestions {
  schemaVersion: 1;
  mode: 'blocking';
  purpose: 'clarification';
  questions: RequestUserInputQuestion[];
  fields?: never;
}

export const USER_INPUT_QUESTIONS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['schemaVersion', 'mode', 'purpose', 'questions'],
  properties: {
    schemaVersion: { type: 'integer', const: 1 },
    mode: { type: 'string', const: 'blocking' },
    purpose: { type: 'string', const: 'clarification' },
    questions: {
      type: 'array',
      minItems: 1,
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'header', 'question', 'options'],
        properties: {
          id: { type: 'string', pattern: '^[a-zA-Z][a-zA-Z0-9_]{0,63}$' },
          header: { type: 'string', minLength: 1, maxLength: 160 },
          question: {
            type: 'string',
            minLength: 1,
            maxLength: 20000,
            description: 'Question body in Markdown.',
          },
          options: {
            type: 'array',
            minItems: 2,
            maxItems: 3,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['label', 'description'],
              properties: {
                label: { type: 'string', minLength: 1, maxLength: 300 },
                description: { type: 'string', maxLength: 2000 },
              },
            },
          },
        },
      },
    },
  },
};

function boundedText(value: unknown, max: number): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= max;
}

function isQuestion(value: unknown): value is RequestUserInputQuestion {
  if (
    !value ||
    typeof value !== 'object' ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(value.id) ||
    !('header' in value) ||
    !boundedText(value.header, 160) ||
    !('question' in value) ||
    !boundedText(value.question, 20000) ||
    !('options' in value) ||
    !Array.isArray(value.options) ||
    value.options.length < 2 ||
    value.options.length > 3 ||
    !Object.keys(value).every((key) =>
      ['id', 'header', 'question', 'options'].includes(key),
    )
  )
    return false;
  const options: unknown[] = value.options;
  return (
    options.every(
      (option) =>
        !!option &&
        typeof option === 'object' &&
        'label' in option &&
        boundedText(option.label, 300) &&
        'description' in option &&
        typeof option.description === 'string' &&
        option.description.length <= 2000 &&
        Object.keys(option).every(
          (key) => key === 'label' || key === 'description',
        ),
    ) &&
    new Set(value.options.map((option) => option.label)).size ===
      value.options.length
  );
}

export function isRequestUserInputQuestions(
  value: unknown,
): value is RequestUserInputQuestions {
  return (
    !!value &&
    typeof value === 'object' &&
    'schemaVersion' in value &&
    value.schemaVersion === 1 &&
    'mode' in value &&
    value.mode === 'blocking' &&
    'purpose' in value &&
    value.purpose === 'clarification' &&
    'questions' in value &&
    Array.isArray(value.questions) &&
    value.questions.length >= 1 &&
    value.questions.length <= 3 &&
    value.questions.every(isQuestion) &&
    new Set(value.questions.map((question) => question.id)).size ===
      value.questions.length &&
    Object.keys(value).every((key) =>
      Object.hasOwn(USER_INPUT_QUESTIONS_SCHEMA.properties, key),
    )
  );
}
