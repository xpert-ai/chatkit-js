import { render, type RenderOptions } from '@testing-library/react';
import { ProjectActionsContext } from '../ProjectActions';

/** Give isolated component tests a member session, including on rerender. */
export function renderWithProjectActions(
  ui: React.ReactElement,
  { wrapper: Wrapper, ...options }: RenderOptions = {},
) {
  return render(ui, {
    ...options,
    wrapper: ({ children }) => (
      <ProjectActionsContext.Provider value={() => true}>
        {Wrapper ? <Wrapper>{children}</Wrapper> : children}
      </ProjectActionsContext.Provider>
    ),
  });
}
