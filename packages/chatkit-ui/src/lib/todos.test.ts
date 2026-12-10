import { describe, expect, it, vi } from 'vitest';

import {
  countCompletedTodos,
  createTodoListSnapshot,
  isWriteTodosMessageComponent,
  isWriteTodosMessageComponentData,
  isWriteTodosMessageComponentUpdate,
  isWriteTodosMessageComponentUpdateData,
  isWriteTodosParams,
  mergeTodoListSnapshot,
  resolveTodoListSnapshotFromMessageComponent,
} from './todos';

function createWriteTodosComponent() {
  return {
    id: 'tool-03f21fa4e7054e9eb484c560c15fb3f5',
    type: 'component' as const,
    agentKey: 'Agent_xSd1VKEicG',
    data: {
      input: {
        todos: [
          {
            content: 'Query ontology structure',
            status: 'in_progress' as const,
          },
          {
            content: 'Build the RDF query',
            status: 'pending' as const,
          },
        ],
      },
      category: 'Tool' as const,
      toolset: 'todoListMiddleware',
      tool: 'write_todos' as const,
      title: 'write_todos',
      created_date: '2026-04-24T12:24:52.898Z',
      status: 'running' as const,
    },
  };
}

describe('isWriteTodosParams', () => {
  it('accepts the explicit write_todos params shape', () => {
    expect(
      isWriteTodosParams({
        todos: [
          {
            content: 'Inspect ontology schema',
            status: 'in_progress',
          },
          {
            content: 'Build the RDF query',
            status: 'pending',
          },
        ],
      }),
    ).toBe(true);
  });

  it('rejects invalid todo entries', () => {
    expect(
      isWriteTodosParams({
        todos: [
          {
            content: 'Missing known status',
            status: 'doing',
          },
        ],
      }),
    ).toBe(false);
  });
});

describe('write_todos message components', () => {
  it('accepts the explicit tool component payload', () => {
    expect(
      isWriteTodosMessageComponentData(createWriteTodosComponent().data),
    ).toBe(true);
    expect(isWriteTodosMessageComponent(createWriteTodosComponent())).toBe(
      true,
    );
  });

  it('accepts partial update payloads keyed by the same component id', () => {
    expect(
      isWriteTodosMessageComponentUpdateData({
        status: 'success',
        end_date: '2026-04-24T12:24:54.398Z',
        output: 'Updated todo list',
      }),
    ).toBe(true);

    expect(
      isWriteTodosMessageComponentUpdate({
        id: 'tool-03f21fa4e7054e9eb484c560c15fb3f5',
        type: 'component',
        data: {
          status: 'success',
          end_date: '2026-04-24T12:24:54.398Z',
          output: 'Updated todo list',
        },
      }),
    ).toBe(true);
  });
});

describe('todo snapshots', () => {
  it('maps the initial component payload to UI snapshot state', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-24T08:00:00.000Z'));

    const snapshot = createTodoListSnapshot(createWriteTodosComponent());

    expect(snapshot).toEqual({
      componentId: 'tool-03f21fa4e7054e9eb484c560c15fb3f5',
      title: 'write_todos',
      tool: 'write_todos',
      category: 'Tool',
      toolset: 'todoListMiddleware',
      status: 'running',
      createdDate: '2026-04-24T12:24:52.898Z',
      items: [
        {
          id: 'todo-1',
          content: 'Query ontology structure',
          status: 'in_progress',
        },
        {
          id: 'todo-2',
          content: 'Build the RDF query',
          status: 'pending',
        },
      ],
      receivedAt: new Date('2026-04-24T08:00:00.000Z').valueOf(),
    });
    expect(countCompletedTodos(snapshot.items)).toBe(0);

    vi.useRealTimers();
  });

  it('merges later updates without dropping original tool metadata', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-24T08:00:00.000Z'));

    const snapshot = createTodoListSnapshot(createWriteTodosComponent());

    vi.setSystemTime(new Date('2026-04-24T08:00:01.000Z'));
    const merged = mergeTodoListSnapshot(snapshot, {
      id: 'tool-03f21fa4e7054e9eb484c560c15fb3f5',
      type: 'component',
      data: {
        status: 'success',
        end_date: '2026-04-24T12:24:54.398Z',
        output: 'Updated todo list',
      },
    });

    expect(merged).toEqual({
      ...snapshot,
      status: 'success',
      endDate: '2026-04-24T12:24:54.398Z',
      output: 'Updated todo list',
      receivedAt: new Date('2026-04-24T08:00:01.000Z').valueOf(),
    });

    vi.useRealTimers();
  });

  it('resolves both the initial component and later partial updates', () => {
    const initial = resolveTodoListSnapshotFromMessageComponent(
      createWriteTodosComponent(),
      null,
    );

    expect(initial.matched).toBe(true);
    expect(initial.snapshot).toEqual(
      expect.objectContaining({
        componentId: 'tool-03f21fa4e7054e9eb484c560c15fb3f5',
      }),
    );

    const updated = resolveTodoListSnapshotFromMessageComponent(
      {
        id: 'tool-03f21fa4e7054e9eb484c560c15fb3f5',
        type: 'component',
        data: {
          status: 'success',
          end_date: '2026-04-24T12:24:54.399Z',
        },
      },
      initial.snapshot,
    );

    expect(updated.matched).toBe(true);
    expect(updated.snapshot).toEqual(
      expect.objectContaining({
        status: 'success',
        endDate: '2026-04-24T12:24:54.399Z',
        title: 'write_todos',
        tool: 'write_todos',
      }),
    );
  });

  it('reads canonical taskSummary.todos when input preview items are truncated or omitted', () => {
    const truncated = {
      id: 'call_truncated',
      type: 'component' as const,
      data: {
        category: 'Tool' as const,
        toolset: 'todoListMiddleware',
        tool: 'write_todos' as const,
        title: 'write_todos',
        created_date: '2026-12-10T01:14:58.020Z',
        status: 'running' as const,
        toolPresentation: 'redacted',
        input: { todos: [{}, {}] },
        taskSummary: {
          version: 1 as const,
          todos: {
            componentId: 'call_truncated',
            title: 'write_todos',
            items: [
              {
                id: ' step-a ',
                content: ' Inspect queue ',
                status: 'in_progress' as const,
              },
              {
                id: 'step-b',
                content: 'Collect resumes',
                status: 'pending' as const,
              },
            ],
            updatedAt: '2026-12-10T01:14:58.020Z',
          },
        },
      },
    };

    expect(isWriteTodosMessageComponent(truncated)).toBe(true);
    expect(createTodoListSnapshot(truncated).items).toEqual([
      { id: 'step-a', content: 'Inspect queue', status: 'in_progress' },
      { id: 'step-b', content: 'Collect resumes', status: 'pending' },
    ]);

    const withoutInput = { ...truncated.data };
    Reflect.deleteProperty(withoutInput, 'input');
    expect(isWriteTodosMessageComponentData(withoutInput)).toBe(true);
  });

  it('reads _meta taskSummary contributions and falls through non-todo direct taskSummary', () => {
    const component = {
      id: 'call_meta',
      type: 'component' as const,
      data: {
        category: 'Tool' as const,
        toolset: 'todoListMiddleware',
        tool: 'write_todos' as const,
        title: 'write_todos',
        created_date: '2026-12-10T01:14:58.020Z',
        status: 'running' as const,
        input: { todos: [{}] },
        taskSummary: { version: 1 as const, fileChanges: [] },
        _meta: {
          'xpertai/taskSummary': {
            version: 1 as const,
            todos: {
              componentId: 'call_meta',
              items: [
                {
                  id: 'todo-1',
                  content: 'Meta step',
                  status: 'completed' as const,
                },
              ],
            },
          },
        },
      },
    };

    expect(isWriteTodosMessageComponent(component)).toBe(true);
    expect(createTodoListSnapshot(component).items).toEqual([
      { id: 'todo-1', content: 'Meta step', status: 'completed' },
    ]);
  });

  it('prefers canonical taskSummary.todos over legacy input.todos and supports explicit clears', () => {
    const base = createWriteTodosComponent();
    const withBoth = {
      ...base,
      data: {
        ...base.data,
        taskSummary: {
          version: 1 as const,
          todos: {
            componentId: base.id,
            items: [
              {
                id: 'canonical-1',
                content: 'Canonical step',
                status: 'completed' as const,
              },
            ],
          },
        },
      },
    };
    expect(createTodoListSnapshot(withBoth).items).toEqual([
      { id: 'canonical-1', content: 'Canonical step', status: 'completed' },
    ]);

    const cleared = {
      id: 'call_clear',
      type: 'component' as const,
      data: {
        category: 'Tool' as const,
        toolset: 'todoListMiddleware',
        tool: 'write_todos' as const,
        title: 'write_todos',
        created_date: '2026-12-10T01:16:00.000Z',
        status: 'running' as const,
        input: { todos: [{}] },
        taskSummary: {
          version: 1 as const,
          todos: {
            componentId: 'call_clear',
            items: [],
          },
        },
      },
    };
    expect(resolveTodoListSnapshotFromMessageComponent(cleared, null)).toEqual({
      matched: true,
      snapshot: expect.objectContaining({
        componentId: 'call_clear',
        items: [],
      }),
    });
  });

  it('rejects malformed taskSummary.todos payloads when input preview is truncated', () => {
    const baseData = {
      category: 'Tool',
      toolset: 'todoListMiddleware',
      tool: 'write_todos',
      title: 'write_todos',
      created_date: '2026-12-10T01:14:58.020Z',
      status: 'running',
      input: { todos: [{}] },
    };

    for (const taskSummary of [
      undefined,
      { version: 2, todos: { componentId: 'c1', items: [] } },
      { version: 1, todos: { componentId: '   ', items: [] } },
      {
        version: 1,
        todos: {
          componentId: 'c1',
          items: [{ id: 'todo-1', content: 'Bad status', status: 'doing' }],
        },
      },
      {
        version: 1,
        todos: {
          componentId: 'c1',
          items: [{ id: ' ', content: 'Blank id', status: 'pending' }],
        },
      },
      {
        version: 1,
        todos: {
          componentId: 'c1',
          items: [{ id: 'todo-1', content: '   ', status: 'pending' }],
        },
      },
    ]) {
      expect(
        isWriteTodosMessageComponentData({ ...baseData, taskSummary }),
      ).toBe(false);
    }
  });
});
